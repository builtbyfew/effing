//! Text on a context, one line at a time.

use std::mem;

use napi::Result;
use napi_derive::napi;

use super::{
    Context,
    compose::Drawing,
    keywords::{Direction, FontKerning, Keyword, TextAlign, TextBaseline},
    path::finite,
    state::State,
};
use crate::{
    skia::{Matrix, Paint, Path, Point, Rect},
    text::{Line, Part, check},
};

/// How large a text would be, in distances from where it would be drawn.
#[napi(object)]
pub struct TextMetrics {
    pub width: f64,
    pub actual_bounding_box_left: f64,
    pub actual_bounding_box_right: f64,
    pub actual_bounding_box_ascent: f64,
    pub actual_bounding_box_descent: f64,
    pub font_bounding_box_ascent: f64,
    pub font_bounding_box_descent: f64,
    pub em_height_ascent: f64,
    pub em_height_descent: f64,
    pub alphabetic_baseline: f64,
    pub hanging_baseline: f64,
    pub ideographic_baseline: f64,
}

#[napi]
impl Context {
    #[napi]
    pub fn fill_text(
        &mut self,
        text: String,
        x: f64,
        y: f64,
        max_width: Option<f64>,
    ) -> Result<()> {
        let paint = self.state().fill_paint();
        self.draw_text(&text, [x, y], max_width, paint)
    }

    #[napi]
    pub fn stroke_text(
        &mut self,
        text: String,
        x: f64,
        y: f64,
        max_width: Option<f64>,
    ) -> Result<()> {
        let paint = self.state().stroke_paint();
        self.draw_text(&text, [x, y], max_width, paint)
    }

    /// An emoji that no font has counts as the picture that `renderReactElement` draws for it, and
    /// `fillText` draws a box as wide.
    #[napi]
    pub fn measure_text(&self, text: String) -> Result<TextMetrics> {
        let state = self.state();
        let line = self.fonts.line(&text, &state.text)?;
        let baseline = state.baseline_of(&line);
        let start = state.start_of(&line);

        // Upright, an empty text covers nothing at the point where it is drawn.
        let ink = Some(line.ink).filter(|ink| *ink != Rect::NOTHING).unwrap_or_default();

        Ok(TextMetrics {
            width: line.width.into(),
            actual_bounding_box_left: (-start - ink.left).into(),
            actual_bounding_box_right: (start + ink.right).into(),
            actual_bounding_box_ascent: (-ink.top - baseline).into(),
            actual_bounding_box_descent: (ink.bottom + baseline).into(),
            font_bounding_box_ascent: (line.font.ascent - baseline).into(),
            font_bounding_box_descent: (line.font.descent + baseline).into(),
            em_height_ascent: (line.font.em_ascent - baseline).into(),
            em_height_descent: (line.font.em_descent + baseline).into(),
            alphabetic_baseline: (-baseline).into(),
            hanging_baseline: (hanging(&line) - baseline).into(),
            ideographic_baseline: (-line.font.descent - baseline).into(),
        })
    }

    #[napi(getter)]
    pub fn font(&self) -> &str {
        &self.state().text.font
    }

    #[napi(setter)]
    pub fn set_font(&mut self, value: String) -> Result<()> {
        self.state_mut().text.set_font(value)
    }

    #[napi(getter)]
    pub fn letter_spacing(&self) -> &str {
        &self.state().text.letter_spacing
    }

    #[napi(setter)]
    pub fn set_letter_spacing(&mut self, value: String) -> Result<()> {
        check("letterSpacing", &value)?;
        self.state_mut().text.letter_spacing = value;
        Ok(())
    }

    #[napi(getter)]
    pub fn word_spacing(&self) -> &str {
        &self.state().text.word_spacing
    }

    #[napi(setter)]
    pub fn set_word_spacing(&mut self, value: String) -> Result<()> {
        check("wordSpacing", &value)?;
        self.state_mut().text.word_spacing = value;
        Ok(())
    }

    #[napi(getter, ts_return_type = "FontKerning")]
    pub fn font_kerning(&self) -> &str {
        self.state().text.kerning.write()
    }

    #[napi(setter, ts_args_type = "value: FontKerning")]
    pub fn set_font_kerning(&mut self, value: String) -> Result<()> {
        self.state_mut().text.kerning = FontKerning::read(&value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn font_stretch(&self) -> &str {
        &self.state().text.stretch
    }

    #[napi(setter)]
    pub fn set_font_stretch(&mut self, value: String) -> Result<()> {
        check("fontStretch", &value)?;
        self.state_mut().text.stretch = value;
        Ok(())
    }

    #[napi(getter)]
    pub fn font_variant_caps(&self) -> &str {
        &self.state().text.caps
    }

    #[napi(setter)]
    pub fn set_font_variant_caps(&mut self, value: String) -> Result<()> {
        check("fontVariantCaps", &value)?;
        self.state_mut().text.caps = value;
        Ok(())
    }

    #[napi(getter, ts_return_type = "Direction")]
    pub fn direction(&self) -> &str {
        self.state().text.direction.write()
    }

    #[napi(setter, ts_args_type = "value: Direction")]
    pub fn set_direction(&mut self, value: String) -> Result<()> {
        self.state_mut().text.direction = Direction::read(&value)?;
        Ok(())
    }
}

/// The characters of a text that no font has, for `effing render` to say so.
#[napi]
pub fn missing_in_text(context: &Context, text: String) -> Result<Vec<String>> {
    Ok(context.fonts.line(&text, &context.state().text)?.missing.clone())
}

/// The characters of a text whose font isn't loaded.
#[napi]
pub fn unloaded_in_text(context: &Context, text: String) -> Result<Vec<String>> {
    Ok(context.fonts.line(&text, &context.state().text)?.unloaded.clone())
}

impl Context {
    fn draw_text(
        &mut self,
        text: &str,
        at: [f64; 2],
        max_width: Option<f64>,
        mut paint: Paint,
    ) -> Result<()> {
        let line = self.fonts.line(text, &self.state().text)?;
        let Some([x, y]) = finite(at) else { return Ok(()) };
        let squeeze = match max_width {
            Some(width) if !width.is_finite() || width <= 0.0 => return Ok(()),
            Some(width) => (width as f32 / line.width).min(1.0),
            None => 1.0,
        };

        // This squeezes all of it, as a browser does: also the stroke, and a gradient or pattern.
        self.surface.canvas().save();
        self.surface.canvas().concat(&Matrix::scale(squeeze, 1.0));
        let matrix = self.surface.canvas().matrix();

        let state = self.state();
        let start = Point::new(x / squeeze + state.start_of(&line), y + state.baseline_of(&line));
        let placed = |mut outline: Path| {
            outline.offset(start);
            outline
        };

        let stroke = mem::take(&mut paint.stroke);
        let parts = line.parts.iter().map(|part| match part {
            Part::Plain(glyphs) => {
                let outlines = glyphs.iter().map(|glyph| match stroke.width {
                    0.0 => placed(glyph.filled()),
                    _ => placed(glyph.stroked(&stroke, &matrix)),
                });
                Drawing::Paths(outlines.collect(), paint.clone())
            }
            Part::Colored(layers) => {
                let layers = layers.iter().map(|(outline, color)| {
                    Drawing::Paths(vec![placed(outline.clone())], (*color).into())
                });
                Drawing::Group(layers.collect(), paint.color.a)
            }
        });
        self.compose(&Drawing::Parts(parts.collect()));
        self.surface.canvas().restore();
        Ok(())
    }
}

impl State {
    /// How far right of the point it is drawn at a line starts.
    fn start_of(&self, line: &Line) -> f32 {
        let from_right = self.text.direction == Direction::RightToLeft;
        match self.align {
            TextAlign::Center => -line.width / 2.0,
            TextAlign::Right => -line.width,
            TextAlign::Start if from_right => -line.width,
            TextAlign::End if !from_right => -line.width,
            _ => 0.0,
        }
    }

    /// How far below the point it is drawn at a line has its alphabetic baseline.
    fn baseline_of(&self, line: &Line) -> f32 {
        match self.baseline {
            TextBaseline::Alphabetic => 0.0,
            TextBaseline::Top => line.font.em_ascent,
            TextBaseline::Hanging => hanging(line),
            TextBaseline::Middle => (line.font.em_ascent - line.font.em_descent) / 2.0,
            TextBaseline::Ideographic => -line.font.descent,
            TextBaseline::Bottom => -line.font.em_descent,
        }
    }
}

/// How far above the alphabetic baseline letters hang. Chrome doesn't look it up in the font.
fn hanging(line: &Line) -> f32 {
    0.8 * line.font.ascent
}
