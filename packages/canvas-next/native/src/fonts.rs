//! The fonts of a canvas: exactly those it was given, never one that happens to be installed.

use std::{fmt::Display, rc::Rc, sync::Arc};

use napi::{Result, bindgen_prelude::Uint8Array};
use napi_derive::napi;
use skrifa::{FontRef, raw::TableProvider};
use takumi_core::{
    Fonts as Registry,
    context::RenderContext,
    resources::{
        font::{FontOverride, FontResource, FontSource},
        unicode_range::{UnicodeRange, UnicodeRangeSet},
    },
    style::{FontFamily, FontStyle, FromCssStr, SizingContext},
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
    pub fn new(faces: Vec<FontFace>) -> Result<Self> {
        let mut fonts = Self::default();
        for face in faces {
            fonts.add(face)?;
        }
        Ok(fonts)
    }

    /// The names of the fonts, in the order they were given.
    #[napi(getter)]
    pub fn families(&self) -> Vec<&str> {
        self.families.iter().map(|family| &**family).collect()
    }
}

impl Fonts {
    fn add(&mut self, face: FontFace) -> Result<()> {
        let family: Arc<str> = face.family.trim().into();
        if family.is_empty() {
            return Err(error("A font needs a family, which is the name to use it by"));
        }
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

        let unreadable = |cause: &dyn Display| {
            error(format!("Can't read the file of the font {family:?}: {cause}"))
        };
        let (file, _) =
            FontSource::from(face.data.to_vec()).into_decoded().map_err(|it| unreadable(&it))?;
        let parsed = parse(file.bytes()).ok_or_else(|| unreadable(&"it isn't all there"))?;
        if parsed.sbix().is_ok() || parsed.cbdt().is_ok() {
            return Err(error(format!(
                "The font {family:?} has pictures for its characters, which can't be drawn. For \
                 emoji, leave it out: what no font has is drawn in a picture of its own"
            )));
        }

        let font = FontResource::new(file)
            .override_info(FontOverride {
                family_name: Some(family.clone()),
                weight,
                style,
                ..FontOverride::default()
            })
            .unicode_range(range.unwrap_or_default());
        self.registry.register(font).map_err(|it| unreadable(&it))?;
        if !self.families.iter().any(|known| known.to_lowercase() == family.to_lowercase()) {
            self.families.push(family);
        }
        Ok(())
    }

    pub fn registry(&self) -> &Registry {
        &self.registry
    }

    /// `text` on one line.
    pub fn line(&self, text: &str, style: &TextStyle) -> Result<Rc<Line>> {
        self.lines.get(text, style, self)
    }

    /// What something is drawn in that isn't in a document, in a space of `size`.
    pub fn context(&self, size: Point) -> RenderContext {
        RenderContext::builder()
            .fonts(self.registry.snapshot_with_fallbacks(self.default_family().as_ref()))
            .sizing(SizingContext::builder().viewport(whole_pixels(size)).build())
            .build()
    }

    pub fn is_empty(&self) -> bool {
        self.families.is_empty()
    }

    /// The font of what names none, and where a character is looked for that the named ones lack:
    /// every family, in order.
    pub fn default_family(&self) -> Option<FontFamily> {
        (!self.families.is_empty())
            .then(|| FontFamily::from_names(self.families.iter().map(ToString::to_string)))
    }
}

/// The font in a file, the first one if it has several. `None` when a part of it is missing.
fn parse(file: &[u8]) -> Option<FontRef<'_>> {
    let font = FontRef::from_index(file, 0).ok()?;
    let whole = font.table_directory().table_records().iter().all(|table| {
        let end = u64::from(table.offset()) + u64::from(table.length());
        end <= file.len() as u64
    });

    (whole && font.head().is_ok() && font.cmap().is_ok()).then_some(font)
}

/// The viewport that a space of `size` fits in.
pub fn whole_pixels(size: Point) -> Viewport {
    Viewport::new((size.x.ceil() as u32, size.y.ceil() as u32))
}

/// `400`, `bold` or `100 700`.
fn weights(value: &str) -> Option<(f32, f32)> {
    let weights = value.split_ascii_whitespace().map(|weight| match weight {
        "normal" => Some(400.0),
        "bold" => Some(700.0),
        _ => weight.parse().ok().filter(|weight| (1.0..=1000.0).contains(weight)),
    });

    match weights.collect::<Option<Vec<f32>>>()?[..] {
        [weight] => Some((weight, weight)),
        [from, to] => Some((from.min(to), from.max(to))),
        _ => None,
    }
}

/// `U+0-2F, U+3??`.
fn unicode_ranges(value: &str) -> Option<UnicodeRangeSet> {
    value.split(',').map(|range| unicode_range(range.trim())).collect()
}

fn unicode_range(value: &str) -> Option<UnicodeRange> {
    let digits = value.strip_prefix(['U', 'u'])?.strip_prefix('+')?;
    let (from, to) = match digits.split_once('-') {
        Some((from, to)) => (code_point(from, "")?, code_point(to, "")?),
        None => {
            // A question mark at the end stands for any digit.
            let known = digits.trim_end_matches('?');
            let any = digits.len() - known.len();
            (code_point(known, &"0".repeat(any))?, code_point(known, &"F".repeat(any))?)
        }
    };

    (from <= to).then(|| UnicodeRange::new(from, to))
}

fn code_point(digits: &str, more: &str) -> Option<u32> {
    let digits = format!("{digits}{more}");
    let is_hex = digits.len() <= 6 && digits.bytes().all(|digit| digit.is_ascii_hexdigit());

    is_hex.then(|| u32::from_str_radix(&digits, 16).ok())?.filter(|point| *point <= 0x10_FFFF)
}
