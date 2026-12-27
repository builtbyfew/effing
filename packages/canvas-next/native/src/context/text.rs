//! Text on a context, one line at a time.

use std::str::FromStr;

use napi::Result;
use napi_derive::napi;
use takumi_core::style::Style;

use super::{
    Context,
    compose::Drawing,
    keywords::{TextAlign, TextBaseline},
    path::finite,
    state::State,
};
use crate::{
    error,
    skia::{Matrix, Paint, Path, Rect},
    text::{Line, TextStyle},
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
            font_bounding_box_ascent: (line.ascent - baseline).into(),
            font_bounding_box_descent: (line.descent + baseline).into(),
            em_height_ascent: (line.em_ascent - baseline).into(),
            em_height_descent: (line.em_descent + baseline).into(),
            alphabetic_baseline: (-baseline).into(),
            hanging_baseline: (hanging(&line) - baseline).into(),
            ideographic_baseline: (-line.descent - baseline).into(),
        })
    }

    #[napi(getter)]
    pub fn font(&self) -> &str {
        &self.state().text.font
    }

    #[napi(setter)]
    pub fn set_font(&mut self, value: String) -> Result<()> {
        // `font` sets these too.
        let TextStyle { stretch, caps, .. } = TextStyle::default();
        check("font", &value)?;

        let text = &mut self.state_mut().text;
        *text = TextStyle { font: value, stretch, caps, ..text.clone() };
        Ok(())
    }

    #[napi(getter)]
    pub fn letter_spacing(&self) -> &str {
        &self.state().text.letter_spacing
    }

    #[napi(setter)]
    pub fn set_letter_spacing(&mut self, value: String) -> Result<()> {
        check("letter-spacing", &value)?;
        self.state_mut().text.letter_spacing = value;
        Ok(())
    }

    #[napi(getter)]
    pub fn word_spacing(&self) -> &str {
        &self.state().text.word_spacing
    }

    #[napi(setter)]
    pub fn set_word_spacing(&mut self, value: String) -> Result<()> {
        check("word-spacing", &value)?;
        self.state_mut().text.word_spacing = value;
        Ok(())
    }

    #[napi(getter, ts_return_type = "FontKerning")]
    pub fn font_kerning(&self) -> &str {
        &self.state().text.kerning
    }

    #[napi(setter, ts_args_type = "value: FontKerning")]
    pub fn set_font_kerning(&mut self, value: String) -> Result<()> {
        check("font-kerning", &value)?;
        self.state_mut().text.kerning = value;
        Ok(())
    }

    #[napi(getter)]
    pub fn font_stretch(&self) -> &str {
        &self.state().text.stretch
    }

    #[napi(setter)]
    pub fn set_font_stretch(&mut self, value: String) -> Result<()> {
        check("font-stretch", &value)?;
        self.state_mut().text.stretch = value;
        Ok(())
    }

    #[napi(getter)]
    pub fn font_variant_caps(&self) -> &str {
        &self.state().text.caps
    }

    #[napi(setter)]
    pub fn set_font_variant_caps(&mut self, value: String) -> Result<()> {
        check("font-variant-caps", &value)?;
        self.state_mut().text.caps = value;
        Ok(())
    }

    #[napi(getter, ts_return_type = "Direction")]
    pub fn direction(&self) -> &str {
        &self.state().text.direction
    }

    #[napi(setter, ts_args_type = "value: Direction")]
    pub fn set_direction(&mut self, value: String) -> Result<()> {
        check("direction", &value)?;
        self.state_mut().text.direction = value;
        Ok(())
    }
}

impl Context {
    fn draw_text(
        &mut self,
        text: &str,
        at: [f64; 2],
        max_width: Option<f64>,
        paint: Paint,
    ) -> Result<()> {
        let line = self.fonts.line(text, &self.state().text)?;
        let Some([x, y]) = finite(at) else { return Ok(()) };
        let squeeze = match max_width {
            Some(width) if width.is_nan() || width <= 0.0 => return Ok(()),
            Some(width) => (width as f32 / line.width).min(1.0),
            None => 1.0,
        };

        let state = self.state();
        let place = Matrix::translation(x, y)
            * Matrix::scale(squeeze, 1.0)
            * Matrix::translation(state.start_of(&line), state.baseline_of(&line));
        let placed = |outline: &Path| {
            let mut outline = outline.clone();
            outline.transform(&place);
            outline
        };

        let glyphs: Vec<_> = line.glyphs.iter().map(placed).collect();
        self.compose(&Drawing::Paths(&glyphs, paint));
        for (layer, color) in &line.colored {
            self.compose(&Drawing::Paths(&[placed(layer)], (*color).into()));
        }
        Ok(())
    }
}

impl State {
    /// How far right of the point it is drawn at a line starts.
    fn start_of(&self, line: &Line) -> f32 {
        let from_right = self.text.direction == "rtl";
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
            TextBaseline::Top => line.em_ascent,
            TextBaseline::Hanging => hanging(line),
            TextBaseline::Middle => (line.em_ascent - line.em_descent) / 2.0,
            TextBaseline::Ideographic => -line.descent,
            TextBaseline::Bottom => -line.em_descent,
        }
    }
}

/// How far above the alphabetic baseline letters hang. Chrome doesn't look it up in the font.
fn hanging(line: &Line) -> f32 {
    0.8 * line.ascent
}

fn check(property: &str, value: &str) -> Result<()> {
    match Style::from_str(&format!("{property}:{value}")) {
        Ok(_) => Ok(()),
        Err(_) => Err(error(format!("This isn't a CSS {property}: {value:?}"))),
    }
}
