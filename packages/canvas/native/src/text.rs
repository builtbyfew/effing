//! One line of text for the 2D context, shaped by the same code that lays out JSX, so that both
//! look the same.

use std::{cell::RefCell, collections::HashMap, rc::Rc, sync::Arc};

use harfrust::unicode;
use napi::Result;
use serde::{
    Deserialize,
    de::value::{Error, MapDeserializer},
};
use takumi_core::{
    layout::{node::Node, tree::RenderNode},
    paint_tree::{Drawable, NodeKind, Paint, PaintTree, paint_render_tree},
    resources::glyph::empty_box,
    style::{FontSize, Length, SizingContext, Style, StyleDeclaration, ToCss},
    viewport::Viewport,
};

use crate::{
    context::{Direction, FontKerning, Keyword},
    error,
    fonts::Fonts,
    image::{Picture, Pictures},
    paint::{Glyph, color, run_start},
    skia::{Color, Path, Point, Rect},
    styled::Supplies,
};

/// The properties of a context that say how its text is shaped, each as CSS.
#[derive(Clone, PartialEq, Eq, Hash)]
pub struct TextStyle {
    pub font: String,
    pub letter_spacing: String,
    pub word_spacing: String,
    pub kerning: FontKerning,
    pub stretch: String,
    pub caps: String,
    pub direction: Direction,
}

impl Default for TextStyle {
    fn default() -> Self {
        Self {
            font: "10px sans-serif".into(),
            letter_spacing: "0px".into(),
            word_spacing: "0px".into(),
            kerning: FontKerning::Auto,
            stretch: "normal".into(),
            caps: "normal".into(),
            direction: Direction::LeftToRight,
        }
    }
}

impl TextStyle {
    /// `font` sets the stretch and the caps as well.
    pub fn set_font(&mut self, value: String) -> Result<()> {
        for declaration in check("font", &value)?.declarations.iter() {
            match declaration {
                StyleDeclaration::FontStretch(stretch) => self.stretch = stretch.to_css_string(),
                StyleDeclaration::FontVariantCaps(caps) => self.caps = caps.to_css_string(),
                _ => {}
            }
        }
        self.font = value;
        Ok(())
    }

    /// How large `font` is, in pixels.
    pub fn font_size(&self, sizing: &SizingContext) -> f32 {
        let font = css([("font", &*self.font)]).unwrap_or_default();
        let size = font.declarations.iter().find_map(|declaration| match declaration {
            StyleDeclaration::FontSize(size) => Some(size.to_px(sizing, sizing.font_size)),
            _ => None,
        });
        size.unwrap_or(sizing.font_size)
    }

    /// The style of an element that is as wide as its text and starts at its left edge.
    fn css(&self) -> Result<Style> {
        css([
            ("position", "absolute"),
            ("left", "0"),
            ("top", "0"),
            ("whiteSpace", "pre"),
            ("font", &self.font),
            ("fontStretch", &self.stretch),
            ("fontVariantCaps", &self.caps),
            ("letterSpacing", &self.letter_spacing),
            ("wordSpacing", &self.word_spacing),
            ("fontKerning", self.kerning.write()),
            ("direction", self.direction.write()),
        ])
    }
}

/// Reads a CSS property, by its name in JavaScript. Fails unless its value says by itself what it
/// comes to: a context is in no document, that has variables, a size or something to inherit.
pub fn check(property: &str, value: &str) -> Result<Style> {
    let style = css([(property, value)])?;
    let block = &style.declarations;
    let stands_alone = |declaration: &StyleDeclaration| match declaration {
        StyleDeclaration::CssWideKeyword(..)
        | StyleDeclaration::Deferred(..)
        | StyleDeclaration::VarRef(..) => false,
        StyleDeclaration::FontSize(size) => match size {
            FontSize::Length(size) => is_absolute(size) || matches!(size, Length::Rem(_)),
            FontSize::Larger | FontSize::Smaller => false,
            _ => true,
        },
        StyleDeclaration::LetterSpacing(space) | StyleDeclaration::WordSpacing(space) => {
            is_absolute(space) || matches!(space, Length::Em(_))
        }
        _ => true,
    };

    if block.ignored.is_empty() && block.importance.is_empty() && block.iter().all(stands_alone) {
        return Ok(style);
    }
    Err(error(format!("This can't be the {property} of a context: {value:?}")))
}

fn is_absolute(length: &Length) -> bool {
    use Length::*;
    matches!(length, Px(_) | Pt(_) | Pc(_) | In(_) | Cm(_) | Mm(_) | Q(_))
}

fn css<'a>(properties: impl IntoIterator<Item = (&'a str, &'a str)>) -> Result<Style> {
    Style::deserialize(MapDeserializer::<_, Error>::new(properties.into_iter())).map_err(error)
}

/// `text` with every letter and its accent as one character where Unicode has that, for one font to
/// draw both. Text from a Mac often has them apart.
pub fn compose(text: &str) -> String {
    let mut composed = String::with_capacity(text.len());
    for character in text.chars() {
        let last = composed.chars().next_back();
        let both = last
            .and_then(|last| unicode::compose(last.into(), character.into()))
            .and_then(char::from_u32);
        if both.is_some() {
            composed.pop();
        }
        composed.push(both.unwrap_or(character));
    }
    composed
}

/// A shaped line, its baseline on y = 0 and its left edge on x = 0.
pub struct Line {
    pub parts: Vec<Part>,
    /// What the glyphs cover, each of them in whole pixels from where it starts.
    pub ink: Rect,
    pub width: f32,
    pub font: FontHeights,
    /// The characters that no font has.
    pub missing: Vec<String>,
    /// Those whose font isn't loaded.
    pub unloaded: Vec<String>,
}

/// As much of a line as is drawn in one way. The fonts of a text take turns, and what a font has in
/// colours of its own comes after what else it draws in its turn.
pub enum Part {
    Plain(Vec<Glyph>),
    /// The layers of glyphs that have colours of their own.
    Colored(Vec<(Path, Color)>),
}

/// How far the first font of a style reaches above and below the baseline, whichever fonts the
/// characters of a text come from.
#[derive(Clone, Copy, Default)]
pub struct FontHeights {
    pub ascent: f32,
    pub descent: f32,
    /// The same for the em box, which is as high as the font size.
    pub em_ascent: f32,
    pub em_descent: f32,
}

impl Line {
    fn shape(text: &str, style: &TextStyle, fonts: &Fonts) -> Result<Self> {
        let viewport = Viewport::new((u32::from(u16::MAX), u32::from(u16::MAX)));
        let node = Node::text(compose(text)).with_style(style.css()?);
        let supplies = Supplies { fonts, pictures: &Pictures::new(), emoji: &[] };
        let (mut styled, needed) = supplies.style(node.clone(), viewport)?;

        // An emoji takes the space of the picture that JSX has for it.
        let emoji: Vec<Arc<str>> = needed.missing_emoji().map(|emoji| (&**emoji).into()).collect();
        if !emoji.is_empty() {
            let blank = Picture::blank()?;
            let pictures = emoji.iter().map(|emoji| (emoji.clone(), blank.clone())).collect();
            let supplies = Supplies { fonts, pictures: &pictures, emoji: &emoji };
            (styled, _) = supplies.style(node, viewport)?;
        }

        let font = FontHeights::of(&styled);
        let tree = paint_render_tree(styled, viewport).map_err(error)?;
        let mut line = Self::read(&tree, font);
        line.missing = needed.missing();
        line.unloaded = needed.unloaded();
        Ok(line)
    }

    /// Reads the one text of a document. There is none when it is empty, or its font size is 0.
    fn read(tree: &PaintTree, font: FontHeights) -> Self {
        let mut line = Self {
            parts: Vec::new(),
            ink: Rect::NOTHING,
            width: 0.0,
            font,
            missing: Vec::new(),
            unloaded: Vec::new(),
        };
        let nodes = tree.document.nodes.iter().enumerate();
        let text = nodes.into_iter().find_map(|(i, node)| match &node.kind {
            NodeKind::Text { runs, .. } => Some((i, node, runs, runs.first()?)),
            _ => None,
        });
        let Some((index, node, runs, first)) = text else { return line };

        let left = runs.iter().map(|run| run.x).fold(f32::INFINITY, f32::min);
        let right = runs.iter().map(|run| run.x + run.width).fold(f32::NEG_INFINITY, f32::max);
        line.width = right - left;

        for drawable in &node.drawables {
            match drawable {
                Drawable::Glyphs { run: at, .. } => {
                    let run = &runs[*at];
                    let start = Point::new(run.x - left, run.y - first.y);
                    for (outline, at) in tree.glyphs(index, *at) {
                        let at = Point::new(start.x + at.x, start.y + at.y);
                        line.push_glyph(Glyph::new(run, outline, Point::default()), at);
                    }
                }
                Drawable::Fill { shape, paint: Paint::Color { color: rgba }, .. } => {
                    let mut layer = Path::from(shape);
                    // Unlike the runs, it is already on a whole pixel.
                    layer.offset(Point::new(-left, -run_start(first).y));
                    line.push_layer(layer, color(*rgba, 1.0));
                }
                Drawable::Image { rect, .. } => {
                    let picture = Rect::from(*rect).offset(Point::new(-left, -run_start(first).y));
                    line.ink = line.ink.union(picture.rounded_out());
                    let outline = empty_box(rect.width, rect.height);
                    let at = Point::new(picture.left, 0.0);
                    line.push_glyph(Glyph::new(first, &outline, Point::default()), at);
                }
                _ => {}
            }
        }
        line
    }

    fn push_glyph(&mut self, mut glyph: Glyph, at: Point) {
        if glyph.is_empty() {
            return;
        }
        self.ink = self.ink.union(glyph.filled().bounds().rounded_out().offset(at));
        glyph.offset(at);
        match self.parts.last_mut() {
            Some(Part::Plain(glyphs)) => glyphs.push(glyph),
            _ => self.parts.push(Part::Plain(vec![glyph])),
        }
    }

    fn push_layer(&mut self, outline: Path, color: Color) {
        self.ink = self.ink.union(outline.bounds().rounded_out());
        match self.parts.last_mut() {
            Some(Part::Colored(layers)) => layers.push((outline, color)),
            _ => self.parts.push(Part::Colored(vec![(outline, color)])),
        }
    }
}

impl FontHeights {
    fn of(styled: &RenderNode) -> Self {
        let Some(font) = styled.primary_font_metrics() else { return Self::default() };
        // Chrome has it in 64ths of a pixel.
        let em_descent = (font.em_descent * 64.0).round() / 64.0;

        Self {
            ascent: font.ascent,
            descent: font.descent,
            em_ascent: styled.context.sizing.font_size - em_descent,
            em_descent,
        }
    }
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

    pub fn clear(&self) {
        self.0.borrow_mut().clear();
    }
}
