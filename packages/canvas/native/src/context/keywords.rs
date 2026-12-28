//! The properties of a context that are one of a few words.

use napi::Result;

use crate::{
    error,
    skia::{BlendMode, LineCap, LineJoin},
};

pub trait Keyword: Copy + PartialEq + 'static {
    /// Every word, with what it stands for.
    const ALL: &'static [(&'static str, Self)];

    fn read(word: &str) -> Result<Self> {
        let known = Self::ALL.iter().find(|(known, _)| *known == word);
        known.map(|(_, value)| *value).ok_or_else(|| {
            let known: Vec<_> = Self::ALL.iter().map(|(known, _)| *known).collect();
            error(format!("{word:?} isn't one of {}", known.join(", ")))
        })
    }

    fn write(self) -> &'static str {
        let word = Self::ALL.iter().find(|(_, value)| *value == self);
        word.expect("every value has a word").0
    }
}

#[derive(Clone, Copy, PartialEq)]
pub enum TextAlign {
    Start,
    End,
    Left,
    Right,
    Center,
}

impl Keyword for TextAlign {
    const ALL: &[(&str, Self)] = &[
        ("start", Self::Start),
        ("end", Self::End),
        ("left", Self::Left),
        ("right", Self::Right),
        ("center", Self::Center),
    ];
}

#[derive(Clone, Copy, PartialEq)]
pub enum TextBaseline {
    Alphabetic,
    Top,
    Hanging,
    Middle,
    Ideographic,
    Bottom,
}

impl Keyword for TextBaseline {
    const ALL: &[(&str, Self)] = &[
        ("alphabetic", Self::Alphabetic),
        ("top", Self::Top),
        ("hanging", Self::Hanging),
        ("middle", Self::Middle),
        ("ideographic", Self::Ideographic),
        ("bottom", Self::Bottom),
    ];
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub enum Direction {
    LeftToRight,
    RightToLeft,
}

impl Keyword for Direction {
    const ALL: &[(&str, Self)] = &[("ltr", Self::LeftToRight), ("rtl", Self::RightToLeft)];
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub enum FontKerning {
    Auto,
    Normal,
    None,
}

impl Keyword for FontKerning {
    const ALL: &[(&str, Self)] =
        &[("auto", Self::Auto), ("normal", Self::Normal), ("none", Self::None)];
}

impl Keyword for LineCap {
    const ALL: &[(&str, Self)] =
        &[("butt", Self::Butt), ("round", Self::Round), ("square", Self::Square)];
}

impl Keyword for LineJoin {
    const ALL: &[(&str, Self)] =
        &[("miter", Self::Miter), ("round", Self::Round), ("bevel", Self::Bevel)];
}

/// `imageSmoothingQuality`.
#[derive(Clone, Copy, PartialEq)]
pub enum SmoothingQuality {
    Low,
    Medium,
    High,
}

impl Keyword for SmoothingQuality {
    const ALL: &[(&str, Self)] =
        &[("low", Self::Low), ("medium", Self::Medium), ("high", Self::High)];
}

/// `globalCompositeOperation`.
impl Keyword for BlendMode {
    const ALL: &[(&str, Self)] = &[
        ("source-over", Self::SrcOver),
        ("source-in", Self::SrcIn),
        ("source-out", Self::SrcOut),
        ("source-atop", Self::SrcATop),
        ("destination-over", Self::DstOver),
        ("destination-in", Self::DstIn),
        ("destination-out", Self::DstOut),
        ("destination-atop", Self::DstATop),
        ("lighter", Self::Plus),
        ("copy", Self::Src),
        ("xor", Self::Xor),
        ("multiply", Self::Multiply),
        ("screen", Self::Screen),
        ("overlay", Self::Overlay),
        ("darken", Self::Darken),
        ("lighten", Self::Lighten),
        ("color-dodge", Self::ColorDodge),
        ("color-burn", Self::ColorBurn),
        ("hard-light", Self::HardLight),
        ("soft-light", Self::SoftLight),
        ("difference", Self::Difference),
        ("exclusion", Self::Exclusion),
        ("hue", Self::Hue),
        ("saturation", Self::Saturation),
        ("color", Self::Color),
        ("luminosity", Self::Luminosity),
    ];
}
