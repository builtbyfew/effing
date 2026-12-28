//! The `<filter>`s of an SVG. Each is a list of primitives that take what came out of earlier
//! ones, which is just how Skia's filters are made.

use cxx::SharedPtr;
use takumi_core::svg_filter::{
    ColorSpace, CompositeOperator, ConvolveMatrix, DisplacementMap, DropShadow, EdgeMode, Input,
    Kind, LightSource, MorphologyOperator, Primitive, SvgFilter,
};

use super::{shapes::color, svg};
use crate::skia::{
    BlendMode, Color, Filter, Kernel, LightKind, Lighting, Matrix, Picture, Point, Shader, Spread,
    filter,
};

type Colors = takumi_core::style::Color;

/// `svg_filter` applied to what comes out of `source`.
pub fn build(svg_filter: &SvgFilter, source: &SharedPtr<Filter>) -> SharedPtr<Filter> {
    let mut graph = Graph { filter: svg_filter, source, results: Vec::new() };

    for primitive in &svg_filter.primitives {
        let result = graph.apply(primitive);
        graph.results.push(result);
    }
    match graph.results.pop() {
        Some(last) => last.to(ColorSpace::Srgb),
        // A filter that does nothing leaves nothing.
        None => filter::crop(&Default::default(), Spread::Decal, source),
    }
}

struct Graph<'a> {
    filter: &'a SvgFilter,
    source: &'a SharedPtr<Filter>,
    /// What came out of the primitives so far.
    results: Vec<Colored>,
}

/// A picture, and the space that its colours are in.
#[derive(Clone)]
struct Colored {
    filter: SharedPtr<Filter>,
    space: ColorSpace,
}

impl Colored {
    fn to(self, space: ColorSpace) -> SharedPtr<Filter> {
        match (self.space, space) {
            (ColorSpace::Srgb, ColorSpace::LinearRgb) => filter::to_linear(&self.filter),
            (ColorSpace::LinearRgb, ColorSpace::Srgb) => filter::from_linear(&self.filter),
            _ => self.filter,
        }
    }
}

impl Graph<'_> {
    fn apply(&self, primitive: &Primitive) -> Colored {
        let mut space = primitive.color_space;
        let crop = self.filter.crop(primitive).into();
        let input = |input: &Input| self.input(input).to(space);
        let in_space = |flat: Colors, opacity: f32| match space {
            ColorSpace::Srgb => color(flat.0, opacity),
            ColorSpace::LinearRgb => color(flat.0, opacity).linear(),
        };

        let result = match &primitive.kind {
            Kind::Blend { input1, input2, mode } => {
                filter::blend((*mode).into(), &input(input2), &input(input1))
            }
            Kind::ColorMatrix { input: of, chain } => (chain.0.iter())
                .fold(input(of), |result, matrix| {
                    filter::color_matrix(&matrix.fe_color_matrix_values(), &result)
                }),
            Kind::ComponentTransfer { input: of, tables } => {
                let same = std::array::from_fn(|value| value as u8);
                let [red, green, blue, alpha] =
                    tables.each_ref().map(|table| table.unwrap_or(same));
                filter::color_tables(&[alpha, red, green, blue], &input(of))
            }
            Kind::Composite { input1, input2, operator } => {
                let (above, below) = (input(input1), input(input2));
                match *operator {
                    CompositeOperator::Over => filter::blend(BlendMode::SrcOver, &below, &above),
                    CompositeOperator::In => filter::blend(BlendMode::SrcIn, &below, &above),
                    CompositeOperator::Out => filter::blend(BlendMode::SrcOut, &below, &above),
                    CompositeOperator::Atop => filter::blend(BlendMode::SrcATop, &below, &above),
                    CompositeOperator::Xor => filter::blend(BlendMode::Xor, &below, &above),
                    CompositeOperator::Arithmetic { k1, k2, k3, k4 } => {
                        filter::arithmetic(&[k1, k2, k3, k4], &below, &above)
                    }
                }
            }
            Kind::ConvolveMatrix(matrix) => {
                filter::convolve(&matrix.into(), &crop, &input(&matrix.input))
            }
            Kind::DisplacementMap(DisplacementMap {
                input1,
                input2,
                scale,
                x_channel,
                y_channel,
            }) => {
                let channels = [*x_channel as i32, *y_channel as i32];
                filter::displace(channels, *scale, &input(input2), &input(input1))
            }
            Kind::DropShadow(DropShadow {
                input: of,
                dx,
                dy,
                std_dev_x,
                std_dev_y,
                color,
                opacity,
            }) => {
                let (offset, blur) = (Point::new(*dx, *dy), Point::new(*std_dev_x, *std_dev_y));
                filter::drop_shadow(offset, blur, in_space(*color, *opacity), false, &input(of))
            }
            Kind::Flood { color: flat, opacity } => {
                space = ColorSpace::Srgb;
                flood(color(flat.0, *opacity))
            }
            Kind::GaussianBlur { input: of, std_dev_x, std_dev_y } => {
                filter::blur(*std_dev_x, *std_dev_y, Spread::Decal, &input(of))
            }
            Kind::Image(ops) => {
                space = ColorSpace::Srgb;
                let start = primitive.subregion;
                let picture = Picture::record(&crop, |canvas| {
                    canvas.concat(&Matrix::translation(start.left, start.top));
                    svg::draw(canvas, ops);
                });
                filter::picture(&picture)
            }
            Kind::Merge { inputs } => (inputs.iter().map(input))
                .reduce(|below, above| filter::blend(BlendMode::SrcOver, &below, &above))
                .unwrap_or_else(|| flood(Color::TRANSPARENT)),
            Kind::Morphology { input: of, operator, radius_x, radius_y } => match operator {
                MorphologyOperator::Dilate => filter::dilate(*radius_x, *radius_y, &input(of)),
                MorphologyOperator::Erode => filter::erode(*radius_x, *radius_y, &input(of)),
            },
            Kind::Offset { input: of, dx, dy } => filter::shift(Point::new(*dx, *dy), &input(of)),
            Kind::DiffuseLighting(surface) => {
                let color = in_space(surface.lighting_color, 1.0);
                let lighting = Lighting {
                    height: surface.surface_scale,
                    reflectance: surface.diffuse_constant,
                    ..lit_by(&surface.light_source, color)
                };
                filter::light(&lighting, &input(&surface.input))
            }
            Kind::SpecularLighting(surface) => {
                let color = in_space(surface.lighting_color, 1.0);
                let lighting = Lighting {
                    height: surface.surface_scale,
                    reflectance: surface.specular_constant,
                    shininess: surface.specular_exponent,
                    ..lit_by(&surface.light_source, color)
                };
                filter::light(&lighting, &input(&surface.input))
            }
            Kind::Tile { input: of } => filter::tile(&self.region(of).into(), &crop, &input(of)),
            Kind::Turbulence(noise) => {
                let area = primitive.subregion;
                let tile = Point::new(area.right - area.left, area.bottom - area.top);
                let noise = Shader::noise(
                    noise.fractal_noise,
                    Point::new(noise.base_frequency_x, noise.base_frequency_y),
                    noise.num_octaves as i32,
                    noise.seed as f32,
                    if noise.stitch_tiles { tile } else { Point::default() },
                );
                noise.map_or_else(SharedPtr::null, |noise| filter::shader(&noise))
            }
        };

        Colored { filter: filter::crop(&crop, Spread::Decal, &result), space }
    }

    fn input(&self, input: &Input) -> Colored {
        let source = |filter| Colored { filter, space: ColorSpace::Srgb };
        match input {
            Input::SourceGraphic => source(self.source.clone()),
            Input::SourceAlpha => {
                let mut only_alpha = [0.0; 20];
                only_alpha[18] = 1.0;
                source(filter::color_matrix(&only_alpha, self.source))
            }
            Input::Reference(name) => match self.find(name) {
                Some(earlier) => self.results[earlier].clone(),
                None => source(self.source.clone()),
            },
        }
    }

    /// What an input covers.
    fn region(&self, input: &Input) -> takumi_core::geometry::Rect<f32> {
        let earlier = match input {
            Input::Reference(name) => self.find(name),
            _ => None,
        };
        earlier.map_or(self.filter.region, |at| self.filter.primitives[at].subregion)
    }

    fn find(&self, name: &str) -> Option<usize> {
        let earlier = &self.filter.primitives[..self.results.len()];
        earlier.iter().rposition(|primitive| primitive.result == name)
    }
}

fn flood(color: Color) -> SharedPtr<Filter> {
    let Color { r, g, b, a } = color;
    let mut matrix = [0.0; 20];
    for (row, value) in [r, g, b, a].into_iter().enumerate() {
        matrix[row * 5 + 4] = value;
    }
    filter::color_matrix(&matrix, &SharedPtr::null())
}

impl From<&ConvolveMatrix> for Kernel {
    fn from(matrix: &ConvolveMatrix) -> Self {
        let kernel = &matrix.kernel;
        Self {
            columns: kernel.columns() as i32,
            rows: kernel.rows() as i32,
            // SVG has them the other way round.
            weights: kernel.data().iter().rev().copied().collect(),
            target_column: kernel.target_x() as i32,
            target_row: kernel.target_y() as i32,
            gain: 1.0 / matrix.divisor,
            bias: matrix.bias * 255.0,
            edge: match matrix.edge_mode {
                EdgeMode::None => Spread::Decal,
                EdgeMode::Duplicate => Spread::Pad,
                EdgeMode::Wrap => Spread::Repeat,
            },
            alpha_too: !matrix.preserve_alpha,
        }
    }
}

/// The light on a surface that is still flat.
fn lit_by(source: &LightSource, color: Color) -> Lighting {
    let dark = Lighting {
        kind: LightKind::Point,
        color,
        from: [0.0; 3],
        to: [0.0; 3],
        focus: 1.0,
        cone: 90.0,
        height: 0.0,
        reflectance: 0.0,
        shininess: 0.0,
    };

    match source {
        LightSource::Distant { azimuth, elevation } => {
            let (azimuth, elevation) = (azimuth.to_radians(), elevation.to_radians());
            let from =
                [azimuth.cos() * elevation.cos(), azimuth.sin() * elevation.cos(), elevation.sin()];
            Lighting { kind: LightKind::Distant, from, ..dark }
        }
        LightSource::Point { x, y, z } => Lighting { from: [*x, *y, *z], ..dark },
        LightSource::Spot(spot) => Lighting {
            kind: LightKind::Spot,
            from: [spot.x, spot.y, spot.z],
            to: [spot.points_at_x, spot.points_at_y, spot.points_at_z],
            focus: spot.specular_exponent,
            cone: spot.limiting_cone_angle.unwrap_or(dark.cone),
            ..dark
        },
    }
}
