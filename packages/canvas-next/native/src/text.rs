//! One line of text for the 2D context, shaped by the same code that lays out JSX, so that both
//! look the same.

use std::{cell::RefCell, collections::HashMap, rc::Rc};

use napi::Result;
use skrifa::{FontRef, raw::TableProvider};
use takumi_core::{
    layout::node::Node,
    paint_tree::{
        Drawable, NodeKind, Paint, PaintTree, PaintTreeOptions, TextRun, paint_render_tree,
    },
    style::{Style, StyleDeclarationBlock},
    viewport::Viewport,
};

use crate::{
    error,
    fonts::Fonts,
    jsx::Missing,
    paint::{color, path},
    skia::{Color, Path, Point, Rect},
};

/// The properties of a context that say how its text is shaped, each as CSS.
#[derive(Clone, PartialEq, Eq, Hash)]
pub struct TextStyle {
    pub font: String,
    pub letter_spacing: String,
    pub word_spacing: String,
    pub kerning: String,
    pub stretch: String,
    pub caps: String,
    pub direction: String,
}

impl Default for TextStyle {
    fn default() -> Self {
        Self {
            font: "10px sans-serif".into(),
            letter_spacing: "0px".into(),
            word_spacing: "0px".into(),
            kerning: "auto".into(),
            stretch: "normal".into(),
            caps: "normal".into(),
            direction: "ltr".into(),
        }
    }
}

impl TextStyle {
    /// The style of an element that is as wide as its text and starts at its left edge.
    fn css(&self) -> Style {
        let Self { font, letter_spacing, word_spacing, kerning, stretch, caps, direction } = self;
        let mut css = format!(
            "position:absolute;left:0;top:0;white-space:pre;font:{font};\
             letter-spacing:{letter_spacing};word-spacing:{word_spacing};\
             font-kerning:{kerning};direction:{direction};"
        );
        // Either can be part of `font` too.
        if stretch != "normal" {
            css += &format!("font-stretch:{stretch};");
        }
        if caps != "normal" {
            css += &format!("font-variant-caps:{caps};");
        }
        StyleDeclarationBlock::parse_loosy(&css).into()
    }
}

/// A shaped line, its baseline on y = 0 and its left edge on x = 0.
pub struct Line {
    pub glyphs: Vec<Path>,
    /// What the glyphs cover, each of them in whole pixels from where it starts.
    pub ink: Rect,
    /// What a colour font draws in colours of its own.
    pub colored: Vec<(Path, Color)>,
    pub width: f32,
    /// How far the font reaches above and below the baseline.
    pub ascent: f32,
    pub descent: f32,
    /// The same for the em box, which is as high as the font size.
    pub em_ascent: f32,
    pub em_descent: f32,
}

impl Line {
    fn shape(text: &str, style: &TextStyle, fonts: &Fonts) -> Result<Self> {
        let viewport = Viewport::new((u32::from(u16::MAX), u32::from(u16::MAX)));
        let styled = PaintTreeOptions::builder()
            .viewport(viewport)
            .fonts(fonts.registry())
            .font_families(fonts.default_family())
            .node(Node::text(text).with_style(style.css()))
            .build()
            .into_render_tree();

        if let Some(emoji) = Missing::from(styled.needs())?.emoji.first() {
            return Err(error(format!(
                "No font has the emoji {emoji}, and only JSX can do without"
            )));
        }
        Self::read(&paint_render_tree(styled, viewport).map_err(error)?)
            .ok_or_else(|| error("There is no font: give createCanvas one"))
    }

    fn read(tree: &PaintTree) -> Option<Self> {
        let (index, node, runs) =
            tree.document.nodes.iter().enumerate().find_map(|(i, node)| match &node.kind {
                NodeKind::Text { runs, .. } => Some((i, node, runs)),
                _ => None,
            })?;
        let left = runs.iter().map(|run| run.x).reduce(f32::min)?;
        let right = runs.iter().map(|run| run.x + run.width).reduce(f32::max)?;
        let first = runs.first()?;
        let (em_ascent, em_descent) = em_box(tree, first);

        let mut line = Self {
            glyphs: Vec::new(),
            ink: Rect::NOTHING,
            colored: Vec::new(),
            width: right - left,
            ascent: first.ascent.round(),
            descent: first.descent.round(),
            em_ascent,
            em_descent,
        };
        for drawable in &node.drawables {
            match drawable {
                Drawable::Glyphs { run: at, stroke, .. } => {
                    let run = &runs[*at];
                    let start = Point::new(run.x - left, run.y - first.y);
                    for (outline, at) in tree.glyphs(index, *at) {
                        let mut glyph = path(outline, Point::default());
                        // A bold that the font lacks is made with a stroke.
                        if let Some(stroke) = stroke {
                            glyph = glyph.emboldened(stroke.width);
                        }
                        line.push(glyph, Point::new(start.x + at.x, start.y + at.y));
                    }
                }
                Drawable::Fill { shape, paint: Paint::Color { color: rgba }, .. } => {
                    let mut layer = Path::from(shape);
                    layer.offset(Point::new(-left, -first.y));
                    line.ink = line.ink.union(layer.bounds().rounded_out());
                    line.colored.push((layer, color(*rgba, 1.0)));
                }
                _ => {}
            }
        }
        Some(line)
    }

    fn push(&mut self, mut glyph: Path, at: Point) {
        if glyph.is_empty() {
            return;
        }
        self.ink = self.ink.union(glyph.bounds().rounded_out().offset(at));
        glyph.offset(at);
        self.glyphs.push(glyph);
    }
}

/// How the font size is divided above and below the baseline, by the font's typographic metrics.
fn em_box(tree: &PaintTree, run: &TextRun) -> (f32, f32) {
    let face = tree.document.fonts[run.font].face_index;
    let (ascent, descent) = (tree.font_data(run.font))
        .and_then(|data| FontRef::from_index(data, face).ok()?.os2().ok())
        .map(|os2| (f32::from(os2.s_typo_ascender()), -f32::from(os2.s_typo_descender())))
        .filter(|(ascent, descent)| *ascent >= 0.0 && ascent + descent > 0.0)
        .unwrap_or((run.ascent, run.descent));
    // Chrome has it in 64ths of a pixel.
    let above = (run.font_size * ascent / (ascent + descent) * 64.0).round() / 64.0;

    (above, run.font_size - above)
}

/// The lines that were shaped last, as an animation asks for the same ones in every frame.
#[derive(Default)]
pub struct Lines(RefCell<HashMap<(String, TextStyle), Rc<Line>>>);

impl Lines {
    const MOST: usize = 512;

    pub fn get(&self, text: &str, style: &TextStyle, fonts: &Fonts) -> Result<Rc<Line>> {
        // Every white space is a space, line breaks too.
        let text = text.replace(|c: char| c.is_ascii_whitespace(), " ");
        let key = (text, style.clone());

        if let Some(line) = self.0.borrow().get(&key) {
            return Ok(line.clone());
        }
        let line = Rc::new(Line::shape(&key.0, style, fonts)?);
        let mut lines = self.0.borrow_mut();
        if lines.len() == Self::MOST {
            lines.clear();
        }
        lines.insert(key, line.clone());
        Ok(line)
    }
}
