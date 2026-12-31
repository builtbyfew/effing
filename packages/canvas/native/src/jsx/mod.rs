//! JSX, from the elements that JavaScript sends to a document that is ready to paint.

mod check;
mod elements;

pub use self::check::CheckedText;

use std::sync::Arc;

use napi::Result;
use napi_derive::napi;
use takumi_core::{
    layout::{node::Node, tree::RenderNode},
    paint_tree::{NodeKind, PaintNode, PaintTree, TextRun, paint_render_tree},
    viewport::Viewport,
};

use crate::{
    error,
    fonts::{Fonts, whole_pixels},
    image::{Image, Pictures},
    paint::{Places, run_matrix, run_start, unknown_filter},
    skia::{Point, Rect},
    styled::{Needed, Supplies},
};

/// Elements in a box of a given size. First it says which pictures it needs, and once it has been
/// given those it can be laid out and drawn.
#[napi]
pub struct Scene {
    node: Node,
    viewport: Viewport,
    fonts: Fonts,
    pictures: Pictures,
    /// The emoji to draw as the pictures that `pictures` has for them, or as a box if it has none.
    emoji: Vec<Arc<str>>,
    needed: Needed,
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
    /// Fails when something in the elements can't be drawn: a style that doesn't exist, say.
    #[napi(constructor)]
    pub fn new(elements: String, width: f64, height: f64, fonts: &Fonts) -> Result<Self> {
        let mut scene = Self {
            node: elements::read(&elements)?,
            viewport: whole_pixels(Point::new(width as f32, height as f32)),
            fonts: fonts.clone(),
            pictures: Pictures::new(),
            emoji: Vec::new(),
            needed: Needed::default(),
            styled: None,
            laid_out: None,
        };
        scene.restyle()?;
        Ok(scene)
    }

    /// The URLs of the pictures it needs, `data:` URLs included.
    #[napi(getter)]
    pub fn needed_pictures(&self) -> Vec<&str> {
        self.needed.pictures.iter().map(String::as_str).collect()
    }

    /// The fonts that have to be loaded first, by their place in the list. Ask again once they are: one
    /// that turns out to lack a character leaves it to the next. Also after a picture is added, as
    /// there can be text behind an emoji and in an SVG.
    #[napi]
    pub fn needed_fonts(&mut self) -> Result<Vec<u32>> {
        if self.styled.is_none() || !self.needed.fonts.is_empty() {
            self.restyle()?;
        }
        Ok(self.needed.fonts.iter().map(|font| *font as u32).collect())
    }

    /// The characters that no font has, for `effing render` to say so, once it is laid out.
    #[napi(getter)]
    pub fn missing_characters(&self) -> Vec<String> {
        let boxed = self.emoji.iter().filter(|emoji| !self.pictures.contains_key(*emoji));
        boxed.map(ToString::to_string).chain(self.needed.missing()).collect()
    }

    /// Those whose font isn't loaded.
    #[napi(getter)]
    pub fn unloaded_characters(&self) -> Vec<String> {
        self.needed.unloaded()
    }

    /// The emoji that no font has as one, which are drawn as pictures too.
    #[napi(getter)]
    pub fn needed_emoji(&self) -> Vec<&str> {
        self.needed.emoji.iter().map(String::as_str).collect()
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
        self.box_missing_emoji();
        if self.styled.is_none() {
            self.restyle()?;
        }
        let styled = self.styled.take().ok_or_else(|| error("There are no elements"))?;
        let tree = paint_render_tree(styled, self.viewport).map_err(error)?;

        if let Some(filter) = unknown_filter(&tree) {
            return Err(error(format!("There is no filter {filter}")));
        }
        self.laid_out = Some(tree);
        Ok(())
    }

    /// Every box and piece of text, in the order they are drawn in. One that is behind the viewer is
    /// empty.
    #[napi]
    pub fn boxes(&self) -> Result<Vec<LaidOutBox>> {
        let document = &self.document()?.0.document;
        let places = Places::new(document);
        Ok(document.nodes.iter().flat_map(|node| LaidOutBox::of(node, &places)).collect())
    }
}

impl Scene {
    fn style(&self) -> Result<(RenderNode, Needed)> {
        let Self { fonts, pictures, emoji, .. } = self;
        Supplies { fonts, pictures, emoji }.style(self.node.clone(), self.viewport)
    }

    /// Has the emoji that there turned out to be no picture of drawn as a box in the space of one, as
    /// nothing that measures a text knows which emoji those are.
    fn box_missing_emoji(&mut self) {
        let before = self.emoji.len();

        self.emoji.extend(self.needed.missing_emoji().map(|emoji| emoji.as_str().into()));
        if self.emoji.len() > before {
            self.styled = None;
        }
    }

    fn restyle(&mut self) -> Result<()> {
        let (styled, needed) = self.style()?;

        self.needed = needed;
        self.styled = Some(styled);
        Ok(())
    }

    /// What to paint, once it is laid out.
    pub fn document(&self) -> Result<(&PaintTree, &Pictures)> {
        let tree = self.laid_out.as_ref().ok_or_else(|| error("The scene isn't laid out yet"))?;
        Ok((tree, &self.pictures))
    }
}

impl LaidOutBox {
    /// The box of an element, or the lines of a text.
    fn of(node: &PaintNode, places: &Places) -> Vec<Self> {
        let place = places.on_page(node.id);
        let at = |bounds: Rect, text: Option<String>| {
            let mut bounds = place.map_rect(&bounds);
            if bounds == Rect::NOTHING {
                bounds = Rect::default();
            }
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
                    at(bounds, Some(written(line)))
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

/// The text of the runs on a line in the order to read it in, where they are in the order they are
/// placed in: the first word of a line in Arabic is the last of them.
fn written(line: &[TextRun]) -> String {
    let mut runs: Vec<_> = line.iter().collect();
    runs.sort_by_key(|run| run.start);
    runs.into_iter().map(|run| run.text.as_str()).collect()
}

/// From the ascent to the descent of its font, which Chrome has in whole pixels, where it is laid
/// out rather than drawn.
fn bounds(run: &TextRun) -> Rect {
    bounds_of(run, run.ascent, run.descent)
}

/// The same with a font that reaches this far.
fn bounds_of(run: &TextRun, ascent: f32, descent: f32) -> Rect {
    let (ascent, descent) = (ascent.round(), descent.round());
    let start = run_start(run);
    let drawn = Rect::sized(start.x, start.y - ascent, run.width, ascent + descent);
    run_matrix(run).map_rect(&drawn).offset(Point::new(0.0, -run.snap))
}
