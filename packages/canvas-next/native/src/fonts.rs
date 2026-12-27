//! The fonts of a canvas: exactly those it was given, never one that happens to be installed.

use std::{rc::Rc, sync::Arc};

use napi::{Result, bindgen_prelude::Uint8Array};
use napi_derive::napi;
use takumi_core::{
    Fonts as Registry,
    context::RenderContext,
    resources::{
        font::{FontOverride, FontResource},
        unicode_range::{UnicodeRange, UnicodeRangeSet},
    },
    style::{FontFamily, FontStyle, FontWeight, FromCssStr, SizingContext},
    viewport::Viewport,
};

use crate::{
    error,
    skia::Point,
    text::{Line, Lines, TextStyle},
};

/// A font file, with the descriptors of an `@font-face` rule.
#[napi(object)]
pub struct FontFace {
    pub family: String,
    pub data: Uint8Array,
    /// A weight, or two for a range. Its file's own when left out, as are the others.
    pub weight: Option<String>,
    pub style: Option<String>,
    pub unicode_range: Option<String>,
}

#[napi]
#[derive(Clone, Default)]
pub struct Fonts {
    registry: Registry,
    /// Each once, in the order they were given.
    families: Vec<Arc<str>>,
    lines: Rc<Lines>,
}

#[napi]
impl Fonts {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self::default()
    }

    #[napi]
    pub fn add(&mut self, face: FontFace) -> Result<()> {
        let family: Arc<str> = face.family.into();
        let wrong = |what: &str, value: &str| {
            error(format!("The font {family:?} has a {what} that can't be read: {value:?}"))
        };
        let weight = (face.weight.as_deref())
            .map(|weight| weights(weight).ok_or_else(|| wrong("weight", weight)))
            .transpose()?;
        let style = (face.style.as_deref())
            .map(|style| FontStyle::from_css_str(style).map_err(|_| wrong("style", style)))
            .transpose()?;
        let range = (face.unicode_range.as_deref())
            .map(|range| unicode_ranges(range).ok_or_else(|| wrong("unicodeRange", range)))
            .transpose()?;

        let font = FontResource::new(face.data.to_vec())
            .override_info(FontOverride {
                family_name: Some(family.clone()),
                weight,
                style,
                ..FontOverride::default()
            })
            .unicode_range(range.unwrap_or_default());
        self.registry.register(font).map_err(|cause| {
            error(format!("Can't read the file of the font {family:?}: {cause}"))
        })?;

        self.lines = Rc::default();
        if !self.families.contains(&family) {
            self.families.push(family);
        }
        Ok(())
    }

    #[napi(getter)]
    pub fn families(&self) -> Vec<&str> {
        self.families.iter().map(|family| &**family).collect()
    }
}

impl Fonts {
    pub fn registry(&self) -> &Registry {
        &self.registry
    }

    /// `text` on one line. An empty text has the height of the font too.
    pub fn line(&self, text: &str, style: &TextStyle) -> Result<Rc<Line>> {
        self.lines.get(text, style, self)
    }

    /// What something is drawn in that isn't in a document, in a space of `size`.
    pub fn context(&self, size: Point) -> RenderContext {
        let viewport = Viewport::new((size.x.ceil() as u32, size.y.ceil() as u32));
        RenderContext::builder()
            .fonts(self.registry.snapshot_with_fallbacks(self.default_family().as_ref()))
            .sizing(SizingContext::builder().viewport(viewport).build())
            .build()
    }

    /// The font of what names none, and where a character is looked for that the named ones lack:
    /// every family, in order.
    pub fn default_family(&self) -> Option<FontFamily> {
        (!self.families.is_empty())
            .then(|| FontFamily::from_names(self.families.iter().map(ToString::to_string)))
    }
}

/// `400`, `bold` or `100 700`.
fn weights(value: &str) -> Option<(f32, f32)> {
    let mut weights = value.split_ascii_whitespace().map(|weight| {
        let weight = FontWeight::from_css_str(weight).ok()?;
        Some(weight.value())
    });
    let from = weights.next()??;
    let to = weights.next().unwrap_or(Some(from))?;

    weights.next().is_none().then_some((from.min(to), from.max(to)))
}

/// `U+0-2F, U+3??`.
fn unicode_ranges(value: &str) -> Option<UnicodeRangeSet> {
    value.split(',').map(|range| unicode_range(range.trim())).collect()
}

fn unicode_range(value: &str) -> Option<UnicodeRange> {
    let digits = value.strip_prefix("U+").or_else(|| value.strip_prefix("u+"))?;
    let (from, to) = match digits.split_once('-') {
        Some((from, to)) => (from.to_owned(), to.to_owned()),
        // A question mark stands for any digit.
        None => (digits.replace('?', "0"), digits.replace('?', "F")),
    };
    let (from, to) = (u32::from_str_radix(&from, 16).ok()?, u32::from_str_radix(&to, 16).ok()?);

    (from <= to).then(|| UnicodeRange::new(from, to))
}
