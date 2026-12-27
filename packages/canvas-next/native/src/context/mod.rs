//! The 2D context of a canvas, which also holds its pixels.
//!
//! This file has the drawing methods. What there is to draw with is in `state` and `styles`, paths
//! are in `path`, `text` and `pixels` draw what they are named for, and everything goes through
//! `compose` to the canvas.

mod compose;
mod geometry;
mod keywords;
mod path;
mod pixels;
mod state;
mod styles;
mod text;

use napi::{
    Env, Result,
    bindgen_prelude::{Buffer, ObjectFinalize, PromiseRaw},
};
use napi_derive::napi;

use self::{
    compose::Drawing,
    geometry::{Corners, DomMatrix, corners},
    path::{CanvasPath, Path2D, canvas_path, fill_rule, finite, rect},
    state::State,
};
use crate::{
    encode::{Encode, Format},
    error,
    fonts::Fonts,
    image::{Image, Picture},
    jsx::Scene,
    skia::{BlendMode, Canvas, Matrix, Paint, Path, Point, Surface},
};

#[napi(custom_finalize)]
pub struct Context {
    surface: Surface,
    /// The size of the surface.
    size: [u32; 2],
    fonts: Fonts,
    /// Those that `save()` put away, and the current one.
    states: Vec<State>,
    /// The current path, in the space that the matrix makes now.
    path: CanvasPath,
}

canvas_path!(Context);

#[napi]
impl Context {
    #[napi(constructor)]
    pub fn new(env: Env, width: u32, height: u32, fonts: &Fonts) -> Result<Self> {
        let surface = (width > 0 && height > 0 && width.max(height) <= i32::MAX as u32)
            .then(|| Surface::new(width as i32, height as i32))
            .flatten()
            .ok_or_else(|| error(format!("Can't make a canvas of {width} by {height} pixels")))?;

        let context = Self {
            surface,
            size: [width, height],
            fonts: fonts.clone(),
            states: vec![State::default()],
            path: CanvasPath::default(),
        };
        // Else JavaScript sees small objects, and is in no hurry to clean them up.
        env.adjust_external_memory(context.bytes())?;
        Ok(context)
    }

    #[napi]
    pub fn save(&mut self) {
        self.states.push(self.state().clone());
        self.surface.canvas().save();
    }

    #[napi]
    pub fn restore(&mut self) {
        if self.states.len() > 1 {
            self.states.pop();
            self.change_matrix(|canvas| canvas.restore());
        }
    }

    /// Makes the canvas as it was when it was new.
    #[napi]
    pub fn reset(&mut self) {
        let mut canvas = self.surface.canvas();
        for _ in 1..self.states.len() {
            canvas.restore();
        }
        self.states = vec![State::default()];
        self.path = CanvasPath::default();
        self.surface.clear();
    }

    #[napi]
    pub fn translate(&mut self, x: f64, y: f64) {
        if let Some([x, y]) = finite([x, y]) {
            self.concat_matrix(Matrix::translation(x, y));
        }
    }

    #[napi]
    pub fn scale(&mut self, x: f64, y: f64) {
        if let Some([x, y]) = finite([x, y]) {
            self.concat_matrix(Matrix::scale(x, y));
        }
    }

    #[napi]
    pub fn rotate(&mut self, angle: f64) {
        if let Some([angle]) = finite([angle]) {
            self.concat_matrix(Matrix::rotation(angle));
        }
    }

    #[napi]
    pub fn matrix(&mut self) -> DomMatrix {
        self.surface.canvas().matrix().into()
    }

    #[napi]
    pub fn set_matrix(&mut self, matrix: DomMatrix) {
        if let Some(matrix) = matrix.read() {
            self.change_matrix(|canvas| canvas.set_matrix(&matrix));
        }
    }

    #[napi]
    pub fn multiply_matrix(&mut self, matrix: DomMatrix) {
        if let Some(matrix) = matrix.read() {
            self.concat_matrix(matrix);
        }
    }

    #[napi]
    pub fn begin_path(&mut self) {
        self.path = CanvasPath::default();
    }

    /// Without a path these are about the current one.
    #[napi]
    pub fn fill(&mut self, path: Option<&Path2D>, rule: Option<String>) -> Result<()> {
        let path = self.outline(path, rule.as_deref())?;
        self.fill_path(path);
        Ok(())
    }

    #[napi]
    pub fn stroke(&mut self, path: Option<&Path2D>) -> Result<()> {
        let path = self.outline(path, None)?;
        self.stroke_path(path);
        Ok(())
    }

    #[napi]
    pub fn clip(&mut self, path: Option<&Path2D>, rule: Option<String>) -> Result<()> {
        let path = self.outline(path, rule.as_deref())?;
        self.surface.canvas().clip(&path);
        Ok(())
    }

    #[napi]
    pub fn is_point_in_path(
        &mut self,
        path: Option<&Path2D>,
        x: f64,
        y: f64,
        rule: Option<String>,
    ) -> Result<bool> {
        let path = self.outline(path, rule.as_deref())?;
        Ok(self.point(x, y).is_some_and(|point| path.contains(point)))
    }

    #[napi]
    pub fn is_point_in_stroke(&mut self, path: Option<&Path2D>, x: f64, y: f64) -> Result<bool> {
        let stroke = self.outline(path, None)?.stroked(&self.state().line);
        Ok(self.point(x, y).is_some_and(|point| stroke.contains(point)))
    }

    #[napi]
    pub fn fill_rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
        if let Some(numbers) = finite([x, y, width, height]) {
            self.fill_path(Path::rect(&rect(numbers)));
        }
    }

    #[napi]
    pub fn stroke_rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
        if let Some(numbers) = finite([x, y, width, height]) {
            self.stroke_path(Path::rect(&rect(numbers)));
        }
    }

    #[napi]
    pub fn clear_rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
        if let Some(numbers) = finite([x, y, width, height]) {
            let clear = Paint { blend: BlendMode::Clear, ..Paint::default() };
            self.surface.canvas().draw(&Path::rect(&rect(numbers)), &clear);
        }
    }

    /// Draws JSX from the origin, under everything that is set on the context.
    #[napi]
    pub fn draw_scene(&mut self, scene: &Scene) -> Result<()> {
        let (tree, pictures) = scene.document()?;
        self.compose(&Drawing::Tree(tree, pictures));
        Ok(())
    }

    /// What is on the canvas now, as an image to draw.
    #[napi]
    pub fn snapshot(&mut self) -> Image {
        Image { picture: Picture::Bitmap(self.surface.snapshot()) }
    }

    /// `quality` goes from 0 to 100, and is for JPEG.
    #[napi(ts_args_type = "format: 'png' | 'jpeg' | 'qoi', quality: number")]
    pub fn encode<'env>(
        &mut self,
        env: &'env Env,
        format: String,
        quality: i32,
    ) -> Result<PromiseRaw<'env, Buffer>> {
        let format = match format.as_str() {
            "png" => Format::Png,
            "jpeg" => Format::Jpeg(quality),
            "qoi" => Format::Qoi,
            other => return Err(error(format!("There is no format {other:?}: png, jpeg or qoi"))),
        };
        // An `AsyncTask` would keep the canvas from being drawn on until the file is there.
        let encoding = env.spawn(Encode { image: self.surface.snapshot(), format })?;
        Ok(encoding.promise_object())
    }
}

impl Context {
    fn state(&self) -> &State {
        self.states.last().expect("the current state is always there")
    }

    fn state_mut(&mut self) -> &mut State {
        self.states.last_mut().expect("the current state is always there")
    }

    fn fill_path(&mut self, path: Path) {
        let paint = self.state().fill_paint();
        self.compose(&Drawing::Paths(&[path], paint));
    }

    fn stroke_path(&mut self, path: Path) {
        let paint = self.state().stroke_paint();
        self.compose(&Drawing::Paths(&[path], paint));
    }

    /// A path to draw, or the current one.
    fn outline(&self, path: Option<&Path2D>, rule: Option<&str>) -> Result<Path> {
        let path = path.map_or(&self.path, |path| &path.path);
        Ok(path.0.clone().with_fill_rule(fill_rule(rule)?))
    }

    /// A point of the canvas in the space that the matrix makes.
    fn point(&mut self, x: f64, y: f64) -> Option<Point> {
        let [x, y] = finite([x, y])?;
        Some(self.surface.canvas().matrix().inverse()?.map(Point::new(x, y)))
    }

    fn concat_matrix(&mut self, matrix: Matrix) {
        self.change_matrix(|canvas| canvas.concat(&matrix));
    }

    /// Changes the matrix, and has the current path stay where it is.
    fn change_matrix(&mut self, change: impl FnOnce(&mut Canvas)) {
        let mut canvas = self.surface.canvas();
        let before = canvas.matrix();
        change(&mut canvas);

        if !self.path.0.is_empty()
            && let Some(inverse) = canvas.matrix().inverse()
        {
            self.path.0.transform(&(inverse * before));
        }
    }

    fn bytes(&self) -> i64 {
        4 * i64::from(self.size[0]) * i64::from(self.size[1])
    }
}

impl ObjectFinalize for Context {
    fn finalize(self, env: Env) -> Result<()> {
        env.adjust_external_memory(-self.bytes()).map(drop)
    }
}
