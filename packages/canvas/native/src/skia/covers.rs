//! What hides everything that was drawn before it, so that this needn't be drawn.

use cxx::SharedPtr;

use super::{
    BlendMode, Image, Layer, Matrix, Paint, Point, Rect, bridge::ffi::Outline, matrix::NEAREST,
};

/// What is opaque in a recording, and where.
#[derive(Default)]
pub struct Covers {
    covers: Vec<Cover>,
    /// Each with the one before it that is in force too.
    clips: Vec<(Shape, Option<usize>)>,
    scope: Scope,
    /// What [`Self::close`] goes back to.
    scopes: Vec<Scope>,
    /// Whether a filter has read what is on the canvas. What is hidden after that, it still needs.
    is_done: bool,
}

/// What holds for what is drawn now.
#[derive(Clone, Copy, Default)]
struct Scope {
    clip: Option<usize>,
    /// Whether it is on a layer, which can get transparent later, or under a clip that isn't a
    /// rectangle.
    is_lost: bool,
}

struct Cover {
    step: usize,
    /// `None` when it has no end.
    shape: Option<Shape>,
    clip: Option<usize>,
    texture: Option<Texture>,
}

/// A picture that isn't opaque everywhere.
struct Texture {
    image: SharedPtr<Image>,
    /// Where the part that is drawn starts, in the picture and on the canvas.
    from: [f64; 2],
    to: [f64; 2],
    /// How many pixels of the picture go in one unit of the canvas.
    scale: [f64; 2],
    /// How far from a point Skia can read to draw that point.
    reach: f64,
}

/// The pixels that a rectangle covers all of, its smooth edges left out.
struct Shape {
    /// The rectangle before the matrix: left, top, right and bottom.
    rect: [f64; 4],
    /// And after it, when it is still a rectangle then.
    upright: Option<Rect>,
    /// What undoes the matrix, column by column.
    inverse: [f64; 9],
}

impl Covers {
    pub fn open(&mut self, layer: Option<&Layer>) {
        self.scopes.push(self.scope);
        self.scope.is_lost |= layer.is_some();
        self.is_done |= layer.is_some_and(|layer| !layer.backdrop.is_null());
    }

    pub fn close(&mut self) {
        self.scope = self.scopes.pop().unwrap_or_default();
    }

    /// Clips to a path, or to something that isn't one.
    pub fn clip(&mut self, path: Option<(&Outline, &Matrix)>) {
        match path.and_then(|(path, matrix)| Shape::of(&rectangle(path)?, matrix)) {
            Some(shape) => {
                self.clips.push((shape, self.scope.clip));
                self.scope.clip = Some(self.clips.len() - 1);
            }
            None => self.scope.is_lost = true,
        }
    }

    pub fn fill(&mut self, step: usize) {
        self.add(step, None, None);
    }

    pub fn path(&mut self, step: usize, path: &Outline, matrix: &Matrix) {
        if !self.scope.is_lost
            && let Some(shape) = rectangle(path).and_then(|rect| Shape::of(&rect, matrix))
        {
            self.add(step, Some(shape), None);
        }
    }

    pub fn picture(
        &mut self,
        step: usize,
        image: &SharedPtr<Image>,
        [from, to]: [&Rect; 2],
        matrix: &Matrix,
    ) {
        // To look through one takes time, which is lost when it is only drawn once.
        if self.scope.is_lost || image.is_fresh() {
            return;
        }
        if let Some(shape) = Shape::of(to, matrix)
            && let Some(texture) = Texture::of(image, [from, to], matrix)
        {
            self.add(step, Some(shape), Some(texture));
        }
    }

    fn add(&mut self, step: usize, shape: Option<Shape>, texture: Option<Texture>) {
        let Scope { clip, is_lost } = self.scope;
        if !is_lost && !self.is_done {
            self.covers.push(Cover { step, shape, clip, texture });
        }
    }

    /// Finds out what they hide on a canvas of `size`, when each is within the bounds of its step.
    pub fn hide(&self, size: Point, bounds: impl Fn(usize) -> Rect) -> Hidden {
        let [columns, rows] = [size.x, size.y].map(|side| (side / SQUARE).ceil() as usize);
        let mut hidden = Hidden { size, columns, squares: Vec::new() };
        if self.covers.is_empty() {
            return hidden;
        }
        hidden.squares.resize(columns * rows, 0);
        for cover in self.covers.iter().rev() {
            for i in hidden.squares_in(&bounds(cover.step)) {
                if hidden.squares[i] == 0 && self.holds(cover, &hidden.square(i)) {
                    hidden.squares[i] = cover.step;
                }
            }
        }
        hidden
    }

    /// Whether nothing of what is under a cover shows through in `area`.
    fn holds(&self, cover: &Cover, area: &Rect) -> bool {
        let Some(shape) = &cover.shape else { return self.is_inside(cover.clip, area) };
        shape.holds(area)
            && self.is_inside(cover.clip, area)
            && cover.texture.as_ref().is_none_or(|texture| texture.is_opaque(shape, area))
    }

    /// Whether a clip takes nothing off `area`.
    fn is_inside(&self, mut clip: Option<usize>, area: &Rect) -> bool {
        while let Some(i) = clip {
            let (shape, outer) = &self.clips[i];
            if !shape.holds(area) {
                return false;
            }
            clip = *outer;
        }
        true
    }
}

/// How wide and high the squares are that are hidden or not.
const SQUARE: f32 = 32.0;

/// What is hidden of a canvas, square by square.
pub struct Hidden {
    size: Point,
    columns: usize,
    /// For each the last step that covers it, 0 when none does. Empty when nothing is hidden.
    squares: Vec<usize>,
}

/// What can be seen of something.
#[derive(Debug, PartialEq)]
pub enum Seen {
    Nothing,
    Part(Vec<Rect>),
    All,
}

impl Hidden {
    /// Which squares have some of `bounds` in them, row by row.
    fn squares_in(&self, bounds: &Rect) -> impl Iterator<Item = usize> + use<> {
        let Self { size, columns, .. } = *self;
        let first = |side: f32| (side.max(0.0) / SQUARE) as usize;
        let end = |side: f32, most: f32| (side.min(most).max(0.0) / SQUARE).ceil() as usize;
        let across = first(bounds.left)..end(bounds.right, size.x);
        let down = first(bounds.top)..end(bounds.bottom, size.y);
        down.flat_map(move |y| across.clone().map(move |x| y * columns + x))
    }

    fn square(&self, i: usize) -> Rect {
        let [x, y] = [i % self.columns, i / self.columns].map(|i| i as f32 * SQUARE);
        Rect::sized(x, y, SQUARE, SQUARE).intersection(Rect::sized(
            0.0,
            0.0,
            self.size.x,
            self.size.y,
        ))
    }

    /// What can be seen of something in `bounds` that is all drawn before step `end`.
    pub fn leaves(&self, bounds: &Rect, end: usize) -> Seen {
        if bounds.is_empty() {
            return Seen::Nothing;
        }
        if self.squares.is_empty() {
            return Seen::All;
        }
        let mut areas: Vec<Rect> = Vec::new();
        let mut is_all = true;
        for i in self.squares_in(bounds) {
            if self.squares[i] >= end {
                is_all = false;
                continue;
            }
            let square = self.square(i);
            match areas.last_mut() {
                Some(last) if last.top == square.top && last.right == square.left => {
                    last.right = square.right;
                }
                _ => areas.push(square),
            }
        }
        match areas {
            _ if is_all => Seen::All,
            areas if areas.is_empty() => Seen::Nothing,
            areas => Seen::Part(areas),
        }
    }
}

/// Whether nothing shows through what a paint paints, leaving aside where it does.
pub fn is_opaque(paint: &Paint) -> bool {
    paint.color.a >= 1.0
        && paint.blend == BlendMode::SrcOver
        && paint.stroke.width == 0.0
        && paint.blur == 0.0
        && (paint.shader.as_ref()).is_none_or(|shader| shader.is_opaque())
}

fn rectangle(path: &Outline) -> Option<Rect> {
    let mut rect = Rect::NOTHING;
    path.is_rect(&mut rect).then_some(rect)
}

impl Shape {
    fn of(rect: &Rect, matrix: &Matrix) -> Option<Self> {
        let [a, b, _, g, c, d, _, h, _, _, _, _, e, f, _, i] = matrix.0.map(f64::from);
        let inverse = [
            d * i - f * h,
            f * g - b * i,
            b * h - d * g,
            e * h - c * i,
            a * i - e * g,
            c * g - a * h,
            c * f - e * d,
            e * b - a * f,
            a * d - c * b,
        ];
        let determinant = a * inverse[0] + c * inverse[1] + e * inverse[2];
        let Rect { left, top, right, bottom } = *rect;
        determinant.is_normal().then(|| Self {
            rect: [left.min(right), top.min(bottom), left.max(right), top.max(bottom)]
                .map(f64::from),
            upright: matrix.is_upright().then(|| matrix.map_rect(rect)),
            inverse: inverse.map(|number| number / determinant),
        })
    }

    /// Whether all of `area` is well within it.
    fn holds(&self, area: &Rect) -> bool {
        if let Some(rect) = self.upright {
            return rect.contains(area);
        }
        let [left, top, right, bottom] = self.rect;
        self.undo(area).is_some_and(|corners| {
            (corners.iter()).all(|[x, y]| left <= *x && *x <= right && top <= *y && *y <= bottom)
        })
    }

    /// Where the corners of `area` come from, with a pixel around it as Skia rounds. `None` when
    /// some of it isn't in front of the viewer.
    fn undo(&self, area: &Rect) -> Option<[[f64; 2]; 4]> {
        let Rect { left, top, right, bottom } = area.outset(1.0);
        let [a, b, g, c, d, h, e, f, i] = self.inverse;
        let mut corners = [[left, top], [right, top], [right, bottom], [left, bottom]]
            .map(|corner| corner.map(f64::from));
        for [x, y] in &mut corners {
            // One divided by how far away it is.
            let nearness = g * *x + h * *y + i;
            if !(nearness > 0.0 && nearness * f64::from(2.0 * NEAREST) < 1.0) {
                return None;
            }
            (*x, *y) = ((a * *x + c * *y + e) / nearness, (b * *x + d * *y + f) / nearness);
        }
        Some(corners)
    }
}

impl Texture {
    fn of(image: &SharedPtr<Image>, [from, to]: [&Rect; 2], matrix: &Matrix) -> Option<Self> {
        let [across, down] =
            [from.width() / to.width(), from.height() / to.height()].map(f64::from);

        // How a step of one pixel in the middle of the picture comes out.
        let middle = to.center();
        let [here, right, below] = [[0.0, 0.0], [to.width(), 0.0], [0.0, to.height()]]
            .map(|[x, y]| matrix.map(Point::new(middle.x + x / 1024.0, middle.y + y / 1024.0)));
        let step = |there: Point, pixels: f32| {
            [there.x - here.x, there.y - here.y].map(|it| f64::from(it * 1024.0 / pixels))
        };
        let [a, b] = step(right, from.width());
        let [c, d] = step(below, from.height());
        // A smaller version of it has at most this many pixels for each of its own.
        let times = 1.5 * (a * a + b * b + c * c + d * d).sqrt() / (a * d - b * c).abs();

        times.is_finite().then(|| Self {
            image: image.clone(),
            from: [from.left, from.top].map(f64::from),
            to: [to.left, to.top].map(f64::from),
            scale: [across, down],
            reach: 2.0 + 4.0 * times.max(1.0),
        })
    }

    /// Whether all is opaque that is read to draw `area`, when the picture is drawn on `shape`.
    fn is_opaque(&self, shape: &Shape, area: &Rect) -> bool {
        let Some(corners) = shape.undo(area) else { return false };
        let around = corners.into_iter().fold(Rect::NOTHING, |around, corner| {
            let [x, y] =
                [0, 1].map(|i| (self.from[i] + (corner[i] - self.to[i]) * self.scale[i]) as f32);
            around.with(Point::new(x, y))
        });
        self.image.is_opaque(&around.outset(self.reach as f32))
    }
}
