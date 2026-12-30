//! What CSS fills a shape with: a colour, a gradient, or pictures and gradients in tiles.

use std::borrow::Cow;

use cxx::SharedPtr;
use takumi_core::{
    geometry::Size,
    paint_tree::{
        ColorStop as CssStop, ImageSource, Paint as CssPaint, Sampling as CssSampling,
        Spread as CssSpread,
    },
};

use super::{Painter, shapes::color, svg};
use crate::{
    image,
    skia::{
        ColorStop, Gradient, Image, Matrix, Paint, Path, Picture, Point, Rect, Sampling, Shader,
        Spread,
    },
};

impl<'a> Painter<'a, '_> {
    /// Fills a path, or the stroke or blur of it that `how` says, with a CSS paint.
    ///
    /// Wherever it can, this draws the path itself with a shader, rather than clip to the path: a
    /// smooth edge that is clipped and drawn gets too thin.
    pub(super) fn fill(&mut self, path: &Path, with: &CssPaint, how: &Paint) {
        match with {
            CssPaint::Image { image, sampling } => {
                let path = self.area_of(path, how);
                self.fill_with_picture(&path, image, &path.bounds(), *sampling);
            }
            CssPaint::Pattern { tile, x, y, tile_width, tile_height, area } => {
                let path = self.area_of(path, how);
                let size = Point::new(*tile_width, *tile_height);
                let tiles = Tiles { paint: tile, size, x, y, area: (*area).into() };
                self.fill_with_tiles(&path, &tiles);
            }
            _ => {
                let Paint { color, shader, .. } = flat(with);
                self.canvas.draw(path, &Paint { color, shader, ..how.clone() });
            }
        }
    }

    /// Fills a path with a picture that is stretched over `to`, and with nothing next to that.
    pub(super) fn fill_with_picture(
        &mut self,
        path: &Path,
        image: &ImageSource,
        to: &Rect,
        sampling: CssSampling,
    ) {
        // In perspective only `draw_picture` takes care of a picture that gets much smaller.
        let flat = self.canvas.matrix().is_affine();
        if flat
            && to.contains(&path.bounds())
            && let Some(shader) = self.shader(image, to, sampling, [Spread::Pad; 2])
        {
            self.canvas.draw(path, &Some(shader).into());
        } else {
            self.canvas.save();
            self.canvas.clip(path);
            self.draw_picture(image, to, sampling);
            self.canvas.restore();
        }
    }

    /// Stretches a picture over `to`. An SVG can reach out of that.
    pub(super) fn draw_picture(&mut self, image: &ImageSource, to: &Rect, sampling: CssSampling) {
        if let Some(svg) = &image.picture {
            let Size { width, height } = svg.viewport();

            self.canvas.save();
            self.canvas.concat(&stretched(Point::new(width, height), to));
            svg::draw(self.canvas, svg.ops());
            self.canvas.restore();
        } else if let Some(bitmap) = self.bitmap(image) {
            let from = Rect::sized(0.0, 0.0, bitmap.width() as f32, bitmap.height() as f32);
            self.canvas.draw_image(bitmap, &from, to, sampling.into(), &Paint::default());
        }
    }

    fn fill_with_tiles(&mut self, path: &Path, tiles: &Tiles) {
        let bounds = path.bounds();
        self.canvas.save();
        self.clip_to(&tiles.area, &bounds);

        if let Some(tile) = tiles.only().filter(|tile| tile.contains(&bounds)) {
            self.fill_with_tile(path, tiles.paint, &tile);
        } else if let Some((first, all)) = tiles.without_gaps() {
            self.clip_to(&all, &bounds);
            let shader = self.tile_shader(tiles.paint, &first, tiles.spread());
            self.canvas.draw(path, &shader.into());
        } else {
            self.canvas.clip(path);
            for tile in tiles.places() {
                self.fill_with_tile(&Path::rect(&tile), tiles.paint, &tile);
            }
        }
        self.canvas.restore();
    }

    /// Clips to `area`, unless that takes nothing off what is in `bounds`.
    fn clip_to(&mut self, area: &Rect, bounds: &Rect) {
        if !area.contains(bounds) {
            self.canvas.clip(&Path::rect(area));
        }
    }

    /// Fills a path with the paint of one tile, which is on `tile` and may be larger.
    fn fill_with_tile(&mut self, path: &Path, paint: &CssPaint, tile: &Rect) {
        if let CssPaint::Image { image, sampling } = paint {
            self.fill_with_picture(path, image, tile, *sampling);
            return;
        }
        // Its gradient starts at the corner of the tile.
        let mut path = path.clone();
        path.offset(Point::new(-tile.left, -tile.top));

        self.canvas.save();
        self.canvas.concat(&Matrix::translation(tile.left, tile.top));
        self.fill(&path, paint, &Paint::default());
        self.canvas.restore();
    }

    /// A paint that goes on from `tile` as `spread` says.
    fn tile_shader(
        &mut self,
        paint: &CssPaint,
        tile: &Rect,
        spread: [Spread; 2],
    ) -> Option<SharedPtr<Shader>> {
        if let CssPaint::Image { image, sampling } = paint
            && let Some(shader) = self.shader(image, tile, *sampling, spread)
        {
            return Some(shader);
        }
        let Self { tree, pictures, .. } = *self;
        let whole = Rect::sized(0.0, 0.0, tile.width(), tile.height());

        Picture::record(&whole, |canvas| {
            let mut painter = Painter {
                canvas,
                tree,
                pictures,
                origin: Matrix::IDENTITY,
                space: super::Space::default(),
                within: None,
            };
            painter.fill_with_tile(&Path::rect(&whole), paint, &whole);
        })
        .shader(&whole, &Matrix::translation(tile.left, tile.top))
    }

    /// A bitmap that is stretched over `to`.
    fn shader(
        &self,
        image: &ImageSource,
        to: &Rect,
        sampling: CssSampling,
        [across, down]: [Spread; 2],
    ) -> Option<SharedPtr<Shader>> {
        let bitmap = self.bitmap(image)?;
        let size = Point::new(bitmap.width() as f32, bitmap.height() as f32);
        bitmap.shader(across, down, sampling.into(), &stretched(size, to))
    }

    /// What `how` covers of a path: its inside or its stroke.
    fn area_of<'p>(&self, path: &'p Path, how: &Paint) -> Cow<'p, Path> {
        if how.stroke.width > 0.0 {
            Cow::Owned(path.stroked(&how.stroke, &self.canvas.matrix()))
        } else {
            Cow::Borrowed(path)
        }
    }

    fn bitmap(&self, image: &ImageSource) -> Option<&'a Image> {
        match self.pictures.get(image.src.as_str())? {
            image::Picture::Bitmap(bitmap) => Some(bitmap),
            image::Picture::Svg(_) => None,
        }
    }
}

impl From<CssSampling> for Sampling {
    fn from(sampling: CssSampling) -> Self {
        match sampling {
            CssSampling::Smooth => Self::Smooth,
            CssSampling::Pixelated => Self::Nearest,
        }
    }
}

/// A paint in tiles of one size, at every `x` on every `y`, and only in `area`.
struct Tiles<'a> {
    paint: &'a CssPaint,
    size: Point,
    x: &'a [f32],
    y: &'a [f32],
    area: Rect,
}

impl Tiles<'_> {
    fn at(&self, x: f32, y: f32) -> Rect {
        Rect::sized(x, y, self.size.x, self.size.y)
    }

    fn places(&self) -> impl Iterator<Item = Rect> {
        self.y.iter().flat_map(|y| self.x.iter().map(|x| self.at(*x, *y)))
    }

    /// The tile, when it isn't repeated.
    fn only(&self) -> Option<Rect> {
        match (self.x, self.y) {
            ([x], [y]) => Some(self.at(*x, *y)),
            _ => None,
        }
    }

    /// How the tile goes on across and down. Where there is only one, its edges don't mix with the
    /// ones opposite when it is stretched.
    fn spread(&self) -> [Spread; 2] {
        [self.x, self.y].map(|starts| match starts {
            [_] => Spread::Pad,
            _ => Spread::Repeat,
        })
    }

    /// The first tile and the area of all, when each tile starts where the one before it ends.
    fn without_gaps(&self) -> Option<(Rect, Rect)> {
        let touch = |starts: &[f32], size: f32| {
            starts.windows(2).all(|two| (two[1] - two[0] - size).abs() < 1e-3)
        };
        let first = self.at(*self.x.first()?, *self.y.first()?);
        let last = self.at(*self.x.last()?, *self.y.last()?);

        (touch(self.x, self.size.x) && touch(self.y, self.size.y))
            .then(|| (first, first.union(last)))
    }
}

/// Puts something of `size` on `to`.
pub fn stretched(size: Point, to: &Rect) -> Matrix {
    Matrix::translation(to.left, to.top) * Matrix::scale(to.width() / size.x, to.height() / size.y)
}

/// The colour or the gradient that a paint is.
fn flat(paint: &CssPaint) -> Paint {
    match paint {
        CssPaint::Color { color: rgba } => color(*rgba, 1.0).into(),
        CssPaint::LinearGradient { start, end, stops, spread } => {
            let stops = color_stops(stops);
            gradient(&stops, *spread, Matrix::IDENTITY)
                .linear((*start).into(), (*end).into())
                .into()
        }
        CssPaint::RadialGradient { center, radius_x, radius_y, start, stops, spread } => {
            // A circle of radius 1, stretched to the ellipse.
            let ellipse =
                Matrix::translation(center.x, center.y) * Matrix::scale(*radius_x, *radius_y);
            let stops = color_stops(stops);
            let center = Point::default();
            gradient(&stops, *spread, ellipse).radial((center, *start), (center, 1.0)).into()
        }
        CssPaint::ConicGradient { center, start_angle, end_angle, stops, spread } => {
            // Skia's angles have to lie within one turn from 0.
            let turned = Matrix::translation(center.x, center.y) * Matrix::rotation(*start_angle);
            let sweep = (end_angle - start_angle).to_degrees();
            let stops = color_stops(stops);
            gradient(&stops, *spread, turned).conic(Point::default(), 0.0, sweep).into()
        }
        CssPaint::Image { .. } | CssPaint::Pattern { .. } => Paint::default(),
    }
}

fn gradient(stops: &[ColorStop], spread: CssSpread, matrix: Matrix) -> Gradient<'_> {
    let spread = match spread {
        CssSpread::Pad => Spread::Pad,
        CssSpread::Repeat => Spread::Repeat,
    };
    Gradient { stops, spread, premultiplied: true, matrix }
}

fn color_stops(stops: &[CssStop]) -> Vec<ColorStop> {
    stops
        .iter()
        .map(|stop| ColorStop { offset: stop.offset, color: color(stop.color, 1.0) })
        .collect()
}
