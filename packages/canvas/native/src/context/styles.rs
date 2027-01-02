//! What a context fills and strokes with: colours, gradients and patterns.

use std::{cell::RefCell, rc::Rc};

use cxx::SharedPtr;
use napi::{
    Env, Result,
    bindgen_prelude::{ClassInstance, Either3, ObjectFinalize},
};
use napi_derive::napi;
use takumi_core::style::{Color as CssColor, FromCssStr};

use super::{
    Context,
    path::finite,
    pixels::{Drawn, picture_of},
    transform::MatrixInit,
};
use crate::{
    error,
    skia::{Color, ColorStop, Gradient, Image, Matrix, Paint, Point, Sampling, Shader, Spread},
};

#[derive(Clone)]
pub enum Style {
    Color([u8; 4]),
    Gradient(CanvasGradient),
    Pattern(CanvasPattern),
}

/// The same from JavaScript, where a colour is CSS.
pub type StyleValue<'a> =
    Either3<String, ClassInstance<'a, CanvasGradient>, ClassInstance<'a, CanvasPattern>>;

impl Style {
    pub fn read(value: StyleValue) -> Result<Self> {
        Ok(match value {
            Either3::A(color) => Self::Color(read_color(&color)?),
            Either3::B(gradient) => Self::Gradient((*gradient).clone()),
            Either3::C(pattern) => Self::Pattern((*pattern).clone()),
        })
    }

    pub fn paint(&self, sampling: Sampling) -> Paint {
        let shader = match self {
            Self::Color(rgba) => return Color::from(*rgba).into(),
            Self::Gradient(gradient) => gradient.shader(),
            Self::Pattern(pattern) => pattern.shader(sampling),
        };

        shader.into()
    }
}

pub fn read_color(value: &str) -> Result<[u8; 4]> {
    let color = CssColor::from_css_str(value)
        .map_err(|_| error(format!("This isn't a CSS colour: {value:?}")))?;
    Ok(color.0)
}

/// A colour the way a context gives it back.
pub fn write_color([r, g, b, a]: [u8; 4]) -> String {
    if a == 255 {
        return format!("#{r:02x}{g:02x}{b:02x}");
    }
    let hundredths = (f32::from(a) / 2.55).round();
    // Two decimals when they are enough to get the same colour back.
    let alpha = if (hundredths * 2.55).round() == f32::from(a) {
        hundredths / 100.0
    } else {
        (f32::from(a) / 0.255).round() / 1000.0
    };
    format!("rgba({r}, {g}, {b}, {alpha})")
}

/// A gradient. Adding a colour also changes what is drawn later with styles set before.
#[napi]
#[derive(Clone)]
pub struct CanvasGradient {
    shape: GradientShape,
    stops: Rc<RefCell<Vec<ColorStop>>>,
}

#[derive(Clone, Copy)]
enum GradientShape {
    Linear { start: Point, end: Point },
    Radial { start: (Point, f32), end: (Point, f32) },
    Conic { center: Point, start: f32 },
}

#[napi]
impl CanvasGradient {
    #[napi]
    pub fn add_color_stop(&self, offset: f64, color: String) -> Result<()> {
        if !(0.0..=1.0).contains(&offset) {
            return Err(error(format!("The offset of a colour stop goes from 0 to 1: {offset}")));
        }
        let stop = ColorStop { offset: offset as f32, color: read_color(&color)?.into() };
        let mut stops = self.stops.borrow_mut();
        let after = stops.partition_point(|other| other.offset <= stop.offset);

        stops.insert(after, stop);
        Ok(())
    }
}

impl CanvasGradient {
    fn new(shape: GradientShape) -> Self {
        Self { shape, stops: Rc::default() }
    }

    /// `None` when there is nothing to draw.
    fn shader(&self) -> Option<SharedPtr<Shader>> {
        let stops = self.stops.borrow();
        let gradient = Gradient {
            stops: &stops,
            spread: Spread::Pad,
            premultiplied: false,
            matrix: Matrix::IDENTITY,
        };
        match self.shape {
            GradientShape::Linear { start, end } if start == end => None,
            GradientShape::Radial { start, end } if start == end => None,
            _ if stops.is_empty() => None,
            GradientShape::Linear { start, end } => gradient.linear(start, end),
            GradientShape::Radial { start, end } => gradient.radial(start, end),
            GradientShape::Conic { center, start } => {
                let turned = Matrix::translation(center.x, center.y) * Matrix::rotation(start);
                Gradient { matrix: turned, ..gradient }.conic(Point::default(), 0.0, 360.0)
            }
        }
    }
}

/// A picture repeated across, down, both or neither.
#[napi(custom_finalize)]
#[derive(Clone)]
pub struct CanvasPattern {
    bitmap: SharedPtr<Image>,
    across: Spread,
    down: Spread,
    matrix: Rc<RefCell<Matrix>>,
}

#[napi]
impl CanvasPattern {
    /// Places the picture; without a matrix it is back at the origin.
    #[napi]
    pub fn set_transform(&self, matrix: Option<MatrixInit>) {
        let matrix = matrix.map_or(Some(Matrix::IDENTITY), |matrix| matrix.read());
        if let Some(matrix) = matrix {
            *self.matrix.borrow_mut() = matrix;
        }
    }
}

impl CanvasPattern {
    /// Tells how much memory it holds on to: it can be all that is left of a large canvas.
    pub fn for_javascript(self, env: Env) -> Result<Self> {
        env.adjust_external_memory(self.bitmap.bytes())?;
        Ok(self)
    }

    fn shader(&self, sampling: Sampling) -> Option<SharedPtr<Shader>> {
        // It isn't known here how large it gets, and a cubic filter is only for what gets larger.
        let sampling = if sampling == Sampling::Cubic { Sampling::Smooth } else { sampling };
        self.bitmap.shader(self.across, self.down, sampling, &self.matrix.borrow())
    }
}

impl ObjectFinalize for CanvasPattern {
    fn finalize(self, env: Env) -> Result<()> {
        env.adjust_external_memory(-self.bitmap.bytes()).map(drop)
    }
}

#[napi]
impl Context {
    #[napi]
    pub fn create_linear_gradient(
        &self,
        x0: f64,
        y0: f64,
        x1: f64,
        y1: f64,
    ) -> Result<CanvasGradient> {
        let [x0, y0, x1, y1] = all_finite([x0, y0, x1, y1])?;
        let (start, end) = (Point::new(x0, y0), Point::new(x1, y1));
        Ok(CanvasGradient::new(GradientShape::Linear { start, end }))
    }

    #[napi]
    pub fn create_radial_gradient(
        &self,
        x0: f64,
        y0: f64,
        r0: f64,
        x1: f64,
        y1: f64,
        r1: f64,
    ) -> Result<CanvasGradient> {
        let [x0, y0, r0, x1, y1, r1] = all_finite([x0, y0, r0, x1, y1, r1])?;
        if r0 < 0.0 || r1 < 0.0 {
            return Err(error("The radii of a gradient can't be negative"));
        }
        let (start, end) = ((Point::new(x0, y0), r0), (Point::new(x1, y1), r1));
        Ok(CanvasGradient::new(GradientShape::Radial { start, end }))
    }

    #[napi]
    pub fn create_conic_gradient(&self, start: f64, x: f64, y: f64) -> Result<CanvasGradient> {
        let [start, x, y] = all_finite([start, x, y])?;
        Ok(CanvasGradient::new(GradientShape::Conic { center: Point::new(x, y), start }))
    }
}

#[napi]
pub fn create_pattern(
    env: Env,
    context: &mut Context,
    #[napi(ts_arg_type = "Image | Context | undefined")] mut image: Drawn,
    #[napi(ts_arg_type = "Repetition | null")] repetition: Option<String>,
) -> Result<CanvasPattern> {
    let (across, down) = match repetition.as_deref().unwrap_or_default() {
        "" | "repeat" => (Spread::Repeat, Spread::Repeat),
        "repeat-x" => (Spread::Repeat, Spread::Decal),
        "repeat-y" => (Spread::Decal, Spread::Repeat),
        "no-repeat" => (Spread::Decal, Spread::Decal),
        other => return Err(error(format!("A pattern can't repeat like {other:?}"))),
    };
    let bitmap = picture_of(&mut image, context)?.bitmap(&context.fonts)?;

    CanvasPattern { bitmap, across, down, matrix: Rc::new(RefCell::new(Matrix::IDENTITY)) }
        .for_javascript(env)
}

fn all_finite<const N: usize>(numbers: [f64; N]) -> Result<[f32; N]> {
    finite(numbers).ok_or_else(|| error("The numbers of a gradient have to be finite"))
}
