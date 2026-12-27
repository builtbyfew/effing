//! JSX, from the elements that JavaScript sends to a document that is ready to paint.

mod elements;

use std::{collections::HashMap, sync::Arc};

use napi::Result;
use napi_derive::napi;
use takumi_core::{
    layout::{
        needs::{Fallback, RenderNeeds},
        node::Node,
        tree::RenderNode,
    },
    paint_tree::{NodeKind, PaintNode, PaintTree, PaintTreeOptions, TextRun, paint_render_tree},
    style::IgnoredReason,
    viewport::Viewport,
};

use crate::{
    error,
    fonts::Fonts,
    image::{Image, Picture},
    paint::{matrix, unknown_filter},
    skia::Rect,
};

/// The pictures of a document, by the URL or the emoji they are for.
pub type Pictures = HashMap<Arc<str>, Picture>;

/// Elements in a box of a given size. First it says which pictures it lacks, and once it has been
/// given those it can be laid out and drawn.
#[napi]
pub struct Scene {
    node: Node,
    viewport: Viewport,
    fonts: Fonts,
    pictures: Pictures,
    /// The emoji among the keys of `pictures`.
    emoji: Vec<Arc<str>>,
    missing: Missing,
    /// The elements with their styles, until a picture is added that could change them.
    styled: Option<RenderNode>,
    laid_out: Option<PaintTree>,
}

/// Where layout put something, in pixels from the top left of the scene.
#[napi(object)]
pub struct LaidOutBox {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    /// Of a line of text, or of the part of it that is in one element.
    pub text: Option<String>,
}

#[napi]
impl Scene {
    /// Fails when something in the elements can't be drawn: a style or a character that no font
    /// has, say.
    #[napi(constructor)]
    pub fn new(elements: String, width: f64, height: f64, fonts: &Fonts) -> Result<Self> {
        let mut scene = Self {
            node: elements::read(&elements)?,
            viewport: Viewport::new((width.ceil() as u32, height.ceil() as u32)),
            fonts: fonts.clone(),
            pictures: Pictures::new(),
            emoji: Vec::new(),
            missing: Missing::default(),
            styled: None,
            laid_out: None,
        };
        let styled = scene.style();

        scene.missing = Missing::from(styled.needs())?;
        scene.styled = Some(styled);
        Ok(scene)
    }

    /// The URLs of the pictures it needs, `data:` URLs included.
    #[napi(getter)]
    pub fn missing_pictures(&self) -> Vec<&str> {
        self.missing.pictures.iter().map(String::as_str).collect()
    }

    /// The emoji that no font has, which are drawn as pictures too.
    #[napi(getter)]
    pub fn missing_emoji(&self) -> Vec<&str> {
        self.missing.emoji.iter().map(String::as_str).collect()
    }

    #[napi]
    pub fn add_picture(&mut self, url: String, image: &Image) {
        self.pictures.insert(url.into(), image.picture.clone());
        self.styled = None;
    }

    #[napi]
    pub fn add_emoji(&mut self, emoji: String, image: &Image) {
        let emoji: Arc<str> = emoji.into();
        self.pictures.insert(emoji.clone(), image.picture.clone());
        self.emoji.push(emoji);
        self.styled = None;
    }

    #[napi]
    pub fn lay_out(&mut self) -> Result<()> {
        let styled = self.styled.take().unwrap_or_else(|| self.style());
        let tree = paint_render_tree(styled, self.viewport).map_err(error)?;

        if let Some(filter) = unknown_filter(&tree) {
            return Err(error(format!("There is no filter {filter}")));
        }
        self.laid_out = Some(tree);
        Ok(())
    }

    /// Every box and piece of text, in the order they are drawn in.
    #[napi]
    pub fn boxes(&self) -> Result<Vec<LaidOutBox>> {
        Ok(self.document()?.0.document.nodes.iter().flat_map(LaidOutBox::of).collect())
    }
}

impl Scene {
    fn style(&self) -> RenderNode {
        let sources = self.pictures.iter().map(|(name, picture)| (name.clone(), picture.source()));
        let emoji = self.emoji.iter().map(|emoji| (emoji.clone(), emoji.clone()));

        PaintTreeOptions::builder()
            .viewport(self.viewport)
            .fonts(self.fonts.registry())
            .font_families(self.fonts.default_family())
            .node(self.node.clone())
            .images(sources.collect())
            .grapheme_images(emoji.collect())
            .build()
            .into_render_tree()
    }

    /// What to paint, once it is laid out.
    pub fn document(&self) -> Result<(&PaintTree, &Pictures)> {
        let tree = self.laid_out.as_ref().ok_or_else(|| error("The scene isn't laid out yet"))?;
        Ok((tree, &self.pictures))
    }
}

/// The pictures that a scene can't do without.
#[derive(Default)]
pub struct Missing {
    pub pictures: Vec<String>,
    pub emoji: Vec<String>,
}

impl Missing {
    /// Fails for what can't be added any more, all of it at once.
    pub fn from(needs: RenderNeeds) -> Result<Self> {
        let emoji: Vec<_> = (needs.fallbacks.into_iter())
            .filter_map(|fallback| match fallback {
                Fallback::Emoji { grapheme } => Some(grapheme),
                Fallback::Text { .. } => None,
            })
            .collect();

        let styles = needs.ignored_declarations.iter().map(|style| match style.reason {
            IgnoredReason::InvalidValue => {
                format!("Can't read the value of the style {}: {:?}", style.property, style.value)
            }
            _ => format!("There is no style {}", style.property),
        });
        let families = needs
            .unresolved_families
            .iter()
            .map(|family| format!("There is no font {family:?}: give it to createCanvas"));
        let characters = (needs.missing_characters.iter())
            .filter(|character| !emoji.iter().any(|emoji| emoji.contains(**character)))
            .map(|character| {
                format!("No font has the character {character:?} (U+{:04X})", *character as u32)
            });
        let problems: Vec<_> = styles.chain(families).chain(characters).collect();

        if !problems.is_empty() {
            return Err(error(problems.join("\n")));
        }
        Ok(Self { pictures: needs.images.into_iter().collect(), emoji })
    }
}

impl LaidOutBox {
    /// The box of an element, or the lines of a text.
    fn of(node: &PaintNode) -> Vec<Self> {
        let at = |bounds: Rect, text: Option<String>| {
            let bounds = matrix(&node.transform).map_rect(&bounds);
            Self {
                x: bounds.left.into(),
                y: bounds.top.into(),
                width: bounds.width().into(),
                height: bounds.height().into(),
                text,
            }
        };

        match &node.kind {
            NodeKind::Text { runs, .. } => runs
                .chunk_by(goes_on)
                .map(|line| {
                    let bounds = line.iter().map(bounds).fold(Rect::NOTHING, Rect::union);
                    at(bounds, Some(line.iter().map(|run| run.text.as_str()).collect()))
                })
                .collect(),
            _ => vec![at(Rect::sized(0.0, 0.0, node.width, node.height), None)],
        }
    }
}

/// Whether a run is only another one because its font is, or the direction it is read in.
fn goes_on(run: &TextRun, next: &TextRun) -> bool {
    let touch = |left: &TextRun, right: &TextRun| (left.x + left.width - right.x).abs() < 0.1;
    run.line == next.line && run.element == next.element && (touch(run, next) || touch(next, run))
}

/// From the ascent to the descent of its font, which Chrome has in whole pixels.
fn bounds(run: &TextRun) -> Rect {
    let (ascent, descent) = (run.ascent.round(), run.descent.round());
    Rect::sized(run.x, run.y - ascent, run.width, ascent + descent)
}
