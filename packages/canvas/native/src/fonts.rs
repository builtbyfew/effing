//! The fonts of a canvas: exactly those it was given, never one that happens to be installed.

use std::{cell::RefCell, fmt::Display, rc::Rc, sync::Arc};

use napi::{Result, bindgen_prelude::Uint8Array};
use napi_derive::napi;
use skrifa::{FontRef, raw::TableProvider};
use takumi_core::{
    Fonts as Registry,
    context::RenderContext,
    resources::{
        font::{FontOverride, FontResource, FontSource, LoadedFont, PendingFontFace},
        unicode_range::{UnicodeRange, UnicodeRangeSet},
    },
    style::{FontFamily, FontStyle, FromCssStr, SizingContext},
    viewport::Viewport,
};

use crate::{
    error,
    skia::Point,
    text::{Line, Lines, TextStyle, compose},
};

/// What an `@font-face` rule says of a font file.
#[napi(object)]
pub struct FontFace {
    pub family: String,
    /// The file, or nothing yet for one that is only loaded for a text that needs it.
    pub data: Option<Uint8Array>,
    /// A weight, or two for a range. When it is left out, the file's own or, without a file, `normal`.
    /// The same goes for the style.
    pub weight: Option<String>,
    pub style: Option<String>,
    pub unicode_range: Option<String>,
}

/// Every copy of it knows the files that are added later.
#[napi]
#[derive(Clone, Default)]
pub struct Fonts {
    /// In the order they were given.
    faces: Rc<RefCell<Vec<Face>>>,
    registry: Rc<RefCell<Registry>>,
    /// Each once, in the same order.
    families: Vec<Arc<str>>,
    lines: Rc<Lines>,
}

struct Face {
    family: Arc<str>,
    weight: Option<(f32, f32)>,
    style: Option<FontStyle>,
    range: UnicodeRangeSet,
    font: Option<LoadedFont>,
}

#[napi]
impl Fonts {
    #[napi(constructor)]
    pub fn new(faces: Vec<FontFace>) -> Result<Self> {
        let mut fonts = Self::default();
        for FontFace { family, data, weight, style, unicode_range } in faces {
            let mut face = Face::new(&family, weight, style, unicode_range)?;
            match data {
                Some(data) => face.load(&data, &mut fonts.registry.borrow_mut())?,
                None => {
                    face.weight.get_or_insert((400.0, 400.0));
                    face.style.get_or_insert_with(FontStyle::normal);
                }
            }
            if !fonts.families.iter().any(|it| it.to_lowercase() == face.family.to_lowercase()) {
                fonts.families.push(face.family.clone());
            }
            fonts.faces.borrow_mut().push(face);
        }
        fonts.register();
        Ok(fonts)
    }

    /// The names of the fonts, in the order they were given.
    #[napi(getter)]
    pub fn families(&self) -> Vec<&str> {
        self.families.iter().map(|family| &**family).collect()
    }
}

/// Which fonts without a file are for a character of `text`, by their place in the list. Also those
/// for its capitals and small letters, for `text-transform`, and for the space, which says how high a
/// line is.
#[napi]
pub fn fonts_needed_for(fonts: &Fonts, text: String) -> Vec<u32> {
    let text = compose(&text);
    let text = [&text, &text.to_uppercase(), &text.to_lowercase(), " "].concat();
    let needed =
        |face: &Face| face.font.is_none() && text.chars().any(|it| face.range.contains(it.into()));
    let faces = fonts.faces.borrow();
    (0..).zip(faces.iter()).filter(|(_, face)| needed(face)).map(|(i, _)| i).collect()
}

/// Adds the file of a font that had none, by its place in the list.
#[napi]
pub fn add_font_file(fonts: &Fonts, font: u32, data: Uint8Array) -> Result<()> {
    if let Some(face) = fonts.faces.borrow_mut().get_mut(font as usize) {
        face.load(&data, &mut fonts.registry.borrow_mut())?;
    }
    fonts.register();
    Ok(())
}

impl Face {
    fn new(
        family: &str,
        weight: Option<String>,
        style: Option<String>,
        range: Option<String>,
    ) -> Result<Self> {
        let family: Arc<str> = family.trim().into();
        if family.is_empty() {
            return Err(error("A font needs a family, which is the name to use it by"));
        }
        let wrong = |what: &str, value: &str| {
            error(format!("The font {family:?} has a {what} that can't be read: {value:?}"))
        };
        let weight = (weight.as_deref())
            .map(|weight| weights(weight).ok_or_else(|| wrong("weight", weight)))
            .transpose()?;
        let style = (style.as_deref())
            .map(|style| FontStyle::from_css_str(style).map_err(|_| wrong("style", style)))
            .transpose()?;
        let range = (range.as_deref())
            .map(|range| unicode_ranges(range).ok_or_else(|| wrong("unicodeRange", range)))
            .transpose()?
            .unwrap_or_default();

        Ok(Self { family, weight, style, range, font: None })
    }

    fn load(&mut self, file: &[u8], registry: &mut Registry) -> Result<()> {
        let Self { family, weight, style, range, .. } = self;
        let unreadable = |cause: &dyn Display| {
            error(format!("Can't read the file of the font {family:?}: {cause}"))
        };
        let (file, _) =
            FontSource::from(file.to_vec()).into_decoded().map_err(|it| unreadable(&it))?;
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
                weight: *weight,
                style: *style,
                ..FontOverride::default()
            })
            .unicode_range(range.clone());
        self.font = Some(registry.load(font).map_err(|it| unreadable(&it))?);
        Ok(())
    }

    /// What stands for it until it has a file, and says when a text needs that.
    fn pending(&self, id: usize) -> PendingFontFace {
        let mut face =
            PendingFontFace::new(id, self.family.clone()).unicode_range(self.range.clone());
        if let Some((from, to)) = self.weight {
            face = face.weight(from, to);
        }
        if let Some(style) = self.style {
            face = face.style(style);
        }
        face
    }
}

impl Fonts {
    /// Makes the registry anew, since the order in it counts: a text has to look the same whichever
    /// fonts others have loaded before it.
    fn register(&self) {
        let mut registry = Registry::default();
        for (id, face) in self.faces.borrow().iter().enumerate() {
            match &face.font {
                Some(font) => registry.add(font),
                None => registry.register_pending(face.pending(id)),
            }
        }
        *self.registry.borrow_mut() = registry;
        self.lines.clear();
    }

    pub fn registry(&self) -> Registry {
        self.registry.borrow().clone()
    }

    /// `text` on one line.
    pub fn line(&self, text: &str, style: &TextStyle) -> Result<Rc<Line>> {
        self.lines.get(text, style, self)
    }

    /// What something is drawn in that isn't in a document, in a space of `size`.
    pub fn context(&self, size: Point) -> RenderContext {
        RenderContext::builder()
            .fonts(self.registry.borrow().snapshot_with_fallbacks(self.default_family().as_ref()))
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
