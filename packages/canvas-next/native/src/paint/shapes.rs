//! Takumi's geometry and colours as Skia's.

use takumi_core::{
    geometry::{PathCommand, Point as TakumiPoint, Rect as TakumiRect},
    paint_tree::{CornerRadii, FillRuleName, PaintPoint, PaintRect, Rgba, Shape, TextRun},
    style::{Affine, BlendMode as CssBlendMode, CompositeOperator, FromCssStr},
};

use crate::skia::{BlendMode, Color, FillRule, Matrix, Path, Point, Rect};

pub fn matrix(transform: &[f32; 6]) -> Matrix {
    Matrix::affine(*transform)
}

/// How a run of text is scaled to fit its line, about the start of its baseline.
pub fn run_matrix(run: &TextRun) -> Matrix {
    let scale = run.transform.as_ref().map_or(Matrix::IDENTITY, matrix);
    let start = run_start(run);
    Matrix::translation(start.x, start.y) * scale * Matrix::translation(-start.x, -start.y)
}

/// Where the baseline of a run starts, once that is on a whole pixel.
pub fn run_start(run: &TextRun) -> Point {
    Point::new(run.x, run.y + run.snap)
}

/// How much larger `text-fit` makes a run.
pub fn run_scale(run: &TextRun) -> f32 {
    run.transform.map_or(1.0, |[scale, ..]| scale)
}

impl From<Affine> for Matrix {
    fn from(affine: Affine) -> Self {
        Self::affine(affine.to_cols_array())
    }
}

impl From<PaintPoint> for Point {
    fn from(point: PaintPoint) -> Self {
        Self::new(point.x, point.y)
    }
}

impl From<TakumiPoint<f32>> for Point {
    fn from(point: TakumiPoint<f32>) -> Self {
        Self::new(point.x, point.y)
    }
}

impl From<PaintRect> for Rect {
    fn from(rect: PaintRect) -> Self {
        Self::sized(rect.x, rect.y, rect.width, rect.height)
    }
}

impl From<TakumiRect<f32>> for Rect {
    fn from(rect: TakumiRect<f32>) -> Self {
        let TakumiRect { left, top, right, bottom } = rect;
        Self { left, top, right, bottom }
    }
}

impl From<&Shape> for Path {
    fn from(shape: &Shape) -> Self {
        match shape {
            Shape::Rect { rect } => Self::rect(&(*rect).into()),
            Shape::RoundedRect { rect, radii } => {
                let CornerRadii { top_left, top_right, bottom_right, bottom_left } = *radii;
                let radii = [top_left, top_right, bottom_right, bottom_left].map(Point::from);
                Self::rounded_rect(&(*rect).into(), &radii)
            }
            Shape::Path { d, fill_rule } => {
                let path = Self::from_svg(d).unwrap_or_default();
                path.with_fill_rule(match fill_rule {
                    FillRuleName::Nonzero => FillRule::NonZero,
                    FillRuleName::Evenodd => FillRule::EvenOdd,
                })
            }
        }
    }
}

/// The path that `commands` draw, moved by `offset`.
pub fn path(commands: &[PathCommand], offset: Point) -> Path {
    let at = |point: &TakumiPoint<f32>| Point::new(point.x + offset.x, point.y + offset.y);
    let mut path = Path::new();

    for command in commands {
        match command {
            PathCommand::MoveTo(to) => path.move_to(at(to)),
            PathCommand::LineTo(to) => path.line_to(at(to)),
            PathCommand::QuadTo(control, to) => path.quad_to(at(control), at(to)),
            PathCommand::CubicTo(first, second, to) => {
                path.cubic_to(at(first), at(second), at(to));
            }
            PathCommand::Close => path.close(),
        }
    }
    path
}

/// `rgba` with its alpha times `opacity`.
pub fn color(rgba: Rgba, opacity: f32) -> Color {
    Color::from(rgba).faded(opacity)
}

impl From<CssBlendMode> for BlendMode {
    fn from(mode: CssBlendMode) -> Self {
        match mode {
            CssBlendMode::Normal => Self::SrcOver,
            CssBlendMode::Multiply => Self::Multiply,
            CssBlendMode::Screen => Self::Screen,
            CssBlendMode::Overlay => Self::Overlay,
            CssBlendMode::Darken => Self::Darken,
            CssBlendMode::Lighten => Self::Lighten,
            CssBlendMode::ColorDodge => Self::ColorDodge,
            CssBlendMode::ColorBurn => Self::ColorBurn,
            CssBlendMode::HardLight => Self::HardLight,
            CssBlendMode::SoftLight => Self::SoftLight,
            CssBlendMode::Difference => Self::Difference,
            CssBlendMode::Exclusion => Self::Exclusion,
            CssBlendMode::Hue => Self::Hue,
            CssBlendMode::Saturation => Self::Saturation,
            CssBlendMode::Color => Self::Color,
            CssBlendMode::Luminosity => Self::Luminosity,
            CssBlendMode::PlusLighter => Self::Plus,
            // `plus-darker`, which Chrome doesn't know either.
            _ => Self::SrcOver,
        }
    }
}

impl From<CompositeOperator> for BlendMode {
    fn from(operator: CompositeOperator) -> Self {
        match operator {
            CompositeOperator::SourceOver => Self::SrcOver,
            CompositeOperator::SourceOut => Self::SrcOut,
            CompositeOperator::SourceIn => Self::SrcIn,
            CompositeOperator::Xor => Self::Xor,
            CompositeOperator::Clear => Self::Clear,
            CompositeOperator::Copy => Self::Src,
            CompositeOperator::SourceAtop => Self::SrcATop,
            CompositeOperator::DestinationOver => Self::DstOver,
            CompositeOperator::DestinationIn => Self::DstIn,
            CompositeOperator::DestinationOut => Self::DstOut,
            CompositeOperator::DestinationAtop => Self::DstATop,
            CompositeOperator::PlusLighter => Self::Plus,
            _ => Self::SrcOver,
        }
    }
}

/// The mode that a paint tree gives the CSS name of: a blend mode, or how a mask is composed.
pub fn blend_mode(name: &str) -> BlendMode {
    match CssBlendMode::from_css_str(name) {
        Ok(mode) => mode.into(),
        Err(_) => CompositeOperator::from_css_str(name).unwrap_or_default().into(),
    }
}
