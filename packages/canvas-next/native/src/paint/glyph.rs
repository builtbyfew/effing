use takumi_core::{geometry::PathCommand, paint_tree::TextRun};

use super::shapes::path;
use crate::skia::{Matrix, Path, Point, Stroke};

/// A glyph of a font, and how much wider than its outline it is, for a bold that the font lacks.
/// Skia has it that a stroke gets as much wider, rather than that it goes around what is bold.
pub struct Glyph {
    outline: Path,
    extra: f32,
}

impl Glyph {
    pub fn new(run: &TextRun, outline: &[PathCommand], at: Point) -> Self {
        Self { outline: path(outline, at), extra: run.embolden.unwrap_or_default() }
    }

    pub fn is_empty(&self) -> bool {
        self.outline.is_empty()
    }

    pub fn offset(&mut self, by: Point) {
        self.outline.offset(by);
    }

    /// What a fill covers.
    pub fn filled(&self) -> Path {
        match self.extra {
            0.0 => self.outline.clone(),
            extra => self.outline.emboldened(extra),
        }
    }

    /// What `stroke` covers, as precise as it takes to draw it with `matrix`: Skia only comes near
    /// to the shape of a thin stroke, and that shows in text.
    pub fn stroked(&self, stroke: &Stroke, matrix: &Matrix) -> Path {
        let wider = Stroke { width: stroke.width + self.extra, ..stroke.clone() };
        self.outline.stroked(&wider, matrix)
    }
}
