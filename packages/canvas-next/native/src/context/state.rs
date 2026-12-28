//! What `save()` keeps, but for the matrix and the clip, which Skia keeps.

use cxx::SharedPtr;
use napi::{Env, Result, bindgen_prelude::Either3};
use napi_derive::napi;

use super::{
    Context,
    keywords::{Keyword, SmoothingQuality, TextAlign, TextBaseline},
    path::finite,
    styles::{CanvasGradient, CanvasPattern, Style, StyleValue, read_color, write_color},
};
use crate::{
    error,
    paint::css_filter,
    skia::{BlendMode, Filter, LineCap, LineJoin, Paint, Point, Sampling, Stroke, filter},
    text::TextStyle,
};

#[derive(Clone)]
pub struct State {
    pub fill: Style,
    pub stroke: Style,
    pub alpha: f32,
    pub blend: BlendMode,
    pub line: Stroke,
    pub shadow: Shadow,
    /// As CSS, and as Skia has it.
    pub filter: (String, SharedPtr<Filter>),
    pub text: TextStyle,
    pub align: TextAlign,
    pub baseline: TextBaseline,
    /// Whether pictures get smooth at another size, and how well.
    pub smoothing: bool,
    pub quality: SmoothingQuality,
}

impl Default for State {
    fn default() -> Self {
        Self {
            fill: Style::Color([0, 0, 0, 255]),
            stroke: Style::Color([0, 0, 0, 255]),
            alpha: 1.0,
            blend: BlendMode::SrcOver,
            line: Stroke { width: 1.0, miter_limit: 10.0, ..Stroke::default() },
            shadow: Shadow::default(),
            filter: ("none".into(), SharedPtr::null()),
            text: TextStyle::default(),
            align: TextAlign::Start,
            baseline: TextBaseline::Alphabetic,
            smoothing: true,
            quality: SmoothingQuality::Low,
        }
    }
}

impl State {
    pub fn fill_paint(&self) -> Paint {
        self.fill.paint(self.sampling())
    }

    pub fn stroke_paint(&self) -> Paint {
        Paint { stroke: self.line.clone(), ..self.stroke.paint(self.sampling()) }
    }

    pub fn sampling(&self) -> Sampling {
        match self.quality {
            _ if !self.smoothing => Sampling::Nearest,
            SmoothingQuality::High => Sampling::Cubic,
            _ => Sampling::Smooth,
        }
    }
}

#[derive(Clone, Copy, Default)]
pub struct Shadow {
    pub color: [u8; 4],
    pub offset: Point,
    /// Twice the standard deviation.
    pub blur: f32,
}

impl Shadow {
    pub fn is_visible(&self) -> bool {
        self.color[3] > 0 && (self.blur > 0.0 || self.offset != Point::default())
    }

    pub fn deviation(&self) -> f32 {
        self.blur / 2.0
    }

    /// The shadow of what comes out of `input`, in its place.
    pub fn alone(&self, input: &SharedPtr<Filter>) -> SharedPtr<Filter> {
        let blur = Point::new(self.deviation(), self.deviation());
        filter::drop_shadow(self.offset, blur, self.color.into(), true, input)
    }
}

/// The properties. As in a browser, a number that makes no sense is ignored; unlike there, a
/// string that makes none is an error.
#[napi]
impl Context {
    #[napi(getter)]
    pub fn fill_style(&self, env: Env) -> Result<Either3<String, CanvasGradient, CanvasPattern>> {
        style_result(env, &self.state().fill)
    }

    #[napi(setter, ts_args_type = "value: string | CanvasGradient | CanvasPattern")]
    pub fn set_fill_style(&mut self, value: StyleValue) -> Result<()> {
        self.state_mut().fill = Style::read(value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn stroke_style(&self, env: Env) -> Result<Either3<String, CanvasGradient, CanvasPattern>> {
        style_result(env, &self.state().stroke)
    }

    #[napi(setter, ts_args_type = "value: string | CanvasGradient | CanvasPattern")]
    pub fn set_stroke_style(&mut self, value: StyleValue) -> Result<()> {
        self.state_mut().stroke = Style::read(value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn global_alpha(&self) -> f64 {
        self.state().alpha.into()
    }

    #[napi(setter)]
    pub fn set_global_alpha(&mut self, alpha: f64) {
        if (0.0..=1.0).contains(&alpha) {
            self.state_mut().alpha = alpha as f32;
        }
    }

    #[napi(getter, ts_return_type = "CompositeOperation")]
    pub fn global_composite_operation(&self) -> &'static str {
        self.state().blend.write()
    }

    #[napi(setter, ts_args_type = "value: CompositeOperation")]
    pub fn set_global_composite_operation(&mut self, value: String) -> Result<()> {
        self.state_mut().blend = BlendMode::read(&value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn line_width(&self) -> f64 {
        self.state().line.width.into()
    }

    #[napi(setter)]
    pub fn set_line_width(&mut self, width: f64) {
        if let Some(width) = positive(width) {
            self.state_mut().line.width = width;
        }
    }

    #[napi(getter, ts_return_type = "LineCap")]
    pub fn line_cap(&self) -> &'static str {
        self.state().line.cap.write()
    }

    #[napi(setter, ts_args_type = "value: LineCap")]
    pub fn set_line_cap(&mut self, value: String) -> Result<()> {
        self.state_mut().line.cap = LineCap::read(&value)?;
        Ok(())
    }

    #[napi(getter, ts_return_type = "LineJoin")]
    pub fn line_join(&self) -> &'static str {
        self.state().line.join.write()
    }

    #[napi(setter, ts_args_type = "value: LineJoin")]
    pub fn set_line_join(&mut self, value: String) -> Result<()> {
        self.state_mut().line.join = LineJoin::read(&value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn miter_limit(&self) -> f64 {
        self.state().line.miter_limit.into()
    }

    #[napi(setter)]
    pub fn set_miter_limit(&mut self, limit: f64) {
        if let Some(limit) = positive(limit) {
            self.state_mut().line.miter_limit = limit;
        }
    }

    #[napi(getter)]
    pub fn line_dash_offset(&self) -> f64 {
        self.state().line.dash_offset.into()
    }

    #[napi(setter)]
    pub fn set_line_dash_offset(&mut self, offset: f64) {
        if let Some([offset]) = finite([offset]) {
            self.state_mut().line.dash_offset = offset;
        }
    }

    #[napi]
    pub fn get_line_dash(&self) -> Vec<f64> {
        self.state().line.dash.iter().map(|length| f64::from(*length)).collect()
    }

    #[napi]
    pub fn set_line_dash(&mut self, lengths: Vec<f64>) {
        if lengths.iter().all(|length| length.is_finite() && *length >= 0.0) {
            // Dashes and gaps come in pairs, so an odd number of them goes round twice.
            let rounds = 1 + lengths.len() % 2;
            let lengths = lengths.iter().map(|length| *length as f32);
            self.state_mut().line.dash =
                lengths.clone().cycle().take(rounds * lengths.len()).collect();
        }
    }

    #[napi(getter)]
    pub fn shadow_color(&self) -> String {
        write_color(self.state().shadow.color)
    }

    #[napi(setter)]
    pub fn set_shadow_color(&mut self, value: String) -> Result<()> {
        self.state_mut().shadow.color = read_color(&value)?;
        Ok(())
    }

    #[napi(getter)]
    pub fn shadow_offset_x(&self) -> f64 {
        self.state().shadow.offset.x.into()
    }

    #[napi(setter)]
    pub fn set_shadow_offset_x(&mut self, offset: f64) {
        if let Some([offset]) = finite([offset]) {
            self.state_mut().shadow.offset.x = offset;
        }
    }

    #[napi(getter)]
    pub fn shadow_offset_y(&self) -> f64 {
        self.state().shadow.offset.y.into()
    }

    #[napi(setter)]
    pub fn set_shadow_offset_y(&mut self, offset: f64) {
        if let Some([offset]) = finite([offset]) {
            self.state_mut().shadow.offset.y = offset;
        }
    }

    #[napi(getter)]
    pub fn shadow_blur(&self) -> f64 {
        self.state().shadow.blur.into()
    }

    #[napi(setter)]
    pub fn set_shadow_blur(&mut self, blur: f64) {
        if let Some([blur]) = finite([blur]).filter(|[blur]| *blur >= 0.0) {
            self.state_mut().shadow.blur = blur;
        }
    }

    #[napi(getter)]
    pub fn filter(&self) -> &str {
        &self.state().filter.0
    }

    #[napi(setter)]
    pub fn set_filter(&mut self, value: String) -> Result<()> {
        let filter = css_filter(&value, &self.state().text, &self.fonts)
            .ok_or_else(|| error(format!("This isn't a CSS filter: {value:?}")))?;
        self.state_mut().filter = (value, filter);
        Ok(())
    }

    #[napi(getter)]
    pub fn image_smoothing_enabled(&self) -> bool {
        self.state().smoothing
    }

    #[napi(setter)]
    pub fn set_image_smoothing_enabled(&mut self, enabled: bool) {
        self.state_mut().smoothing = enabled;
    }

    #[napi(getter, ts_return_type = "SmoothingQuality")]
    pub fn image_smoothing_quality(&self) -> &'static str {
        self.state().quality.write()
    }

    #[napi(setter, ts_args_type = "value: SmoothingQuality")]
    pub fn set_image_smoothing_quality(&mut self, value: String) -> Result<()> {
        self.state_mut().quality = SmoothingQuality::read(&value)?;
        Ok(())
    }

    #[napi(getter, ts_return_type = "TextAlign")]
    pub fn text_align(&self) -> &'static str {
        self.state().align.write()
    }

    #[napi(setter, ts_args_type = "value: TextAlign")]
    pub fn set_text_align(&mut self, value: String) -> Result<()> {
        self.state_mut().align = TextAlign::read(&value)?;
        Ok(())
    }

    #[napi(getter, ts_return_type = "TextBaseline")]
    pub fn text_baseline(&self) -> &'static str {
        self.state().baseline.write()
    }

    #[napi(setter, ts_args_type = "value: TextBaseline")]
    pub fn set_text_baseline(&mut self, value: String) -> Result<()> {
        self.state_mut().baseline = TextBaseline::read(&value)?;
        Ok(())
    }
}

fn style_result(env: Env, style: &Style) -> Result<Either3<String, CanvasGradient, CanvasPattern>> {
    Ok(match style {
        Style::Color(rgba) => Either3::A(write_color(*rgba)),
        Style::Gradient(gradient) => Either3::B(gradient.clone()),
        Style::Pattern(pattern) => Either3::C(pattern.clone().for_javascript(env)?),
    })
}

fn positive(number: f64) -> Option<f32> {
    finite([number]).map(|[number]| number).filter(|number| *number > 0.0)
}
