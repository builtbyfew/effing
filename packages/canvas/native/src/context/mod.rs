//! The 2D context of a canvas, which also holds its pixels.
//!
//! This file has the drawing methods. What there is to draw with is in `state` and `styles`, where
//! it goes in `transform`, paths are in `path`, `text`, `pixels` and `average` draw what they are
//! named for, and everything goes through `compose` to the canvas.
//!
//! Methods are what a browser has too. What the TypeScript class needs to finish them, and nobody
//! else should see, are functions that take the context.

mod average;
mod compose;
mod keywords;
mod path;
mod pixels;
mod state;
mod styles;
mod text;
mod transform;

pub use self::keywords::{Direction, FontKerning, Keyword};
use napi::{Env, Result, bindgen_prelude::ObjectFinalize};
use napi_derive::napi;

use self::{
    compose::Drawing,
    path::{CanvasPath, Corners, Path2D, canvas_path, corners, fill_rule, finite, rect},
    state::State,
};
use crate::{
    error,
    fonts::Fonts,
    jsx::{CheckedText, Scene},
    skia::{BlendMode, Matrix, Paint, Path, Point, Rect, Surface},
};

#[napi(custom_finalize)]
pub struct Context {
    surface: Surface,
    /// The size of the surface.
    size: [u32; 2],
    fonts: Fonts,
    /// Those that `save()` put away, and the current one.
    states: Vec<State>,
    /// The current path, in the space that `path_matrix` makes: that of the canvas now, or the last
    /// one before it that didn't flatten everything.
    path: CanvasPath,
    path_matrix: Matrix,
}

canvas_path!(Context);

#[napi]
impl Context {
    #[napi(constructor)]
    pub fn new(env: Env, width: u32, height: u32, fonts: &Fonts) -> Result<Self> {
        let mut surface = (width > 0 && height > 0 && width.max(height) <= i32::MAX as u32)
            .then(|| Surface::new(width as i32, height as i32))
            .flatten()
            .ok_or_else(|| error(format!("Can't make a canvas of {width} by {height} pixels")))?;

        // What `reset()` goes back to.
        surface.canvas().save();

        let context = Self {
            surface,
            size: [width, height],
            fonts: fonts.clone(),
            states: vec![State::default()],
            path: CanvasPath::default(),
            path_matrix: Matrix::IDENTITY,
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
        for _ in &self.states {
            canvas.restore();
        }
        canvas.save();
        self.surface.clear();

        self.states = vec![State::default()];
        self.path = CanvasPath::default();
        self.path_matrix = Matrix::IDENTITY;
    }

    #[napi]
    pub fn begin_path(&mut self) {
        self.path.path = Path::new();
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
        // As Chrome does, when the matrix flattens everything.
        if !self.path.frozen {
            self.surface.canvas().clip(&path);
        }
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
        let matrix = self.surface.canvas().matrix();
        let stroke = self.outline(path, None)?.stroked(&self.state().line, &matrix);
        Ok(self.point(x, y).is_some_and(|point| stroke.contains(point)))
    }

    #[napi]
    pub fn fill_rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
        if let Some(numbers) = finite([x, y, width, height])
            && (width, height) != (0.0, 0.0)
        {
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
            let clear = Paint { blend: BlendMode::Clear, anti_alias: false, ..Paint::default() };
            self.surface.canvas().draw(&Path::rect(&rect(numbers)), &clear);
        }
    }
}

/// Draws JSX from the origin, under everything that is set on the context.
#[napi]
pub fn draw_scene(context: &mut Context, scene: &Scene) -> Result<()> {
    let (tree, pictures) = scene.document()?;
    context.compose(&Drawing::Tree(tree, pictures));
    Ok(())
}

/// How `draw_scene` would place each text, for `effing render` to say which ones can't be read.
#[napi]
pub fn check_texts(context: &mut Context, scene: &Scene) -> Result<Vec<CheckedText>> {
    let [width, height] = context.size.map(|size| size as f32);
    scene.check(context.surface.canvas().matrix(), Rect::sized(0.0, 0.0, width, height))
}

impl Context {
    fn state(&self) -> &State {
        self.states.last().expect("the current state is always there")
    }

    fn state_mut(&mut self) -> &mut State {
        self.states.last_mut().expect("the current state is always there")
    }

    fn fill_path(&mut self, path: Path) {
        if path.is_empty() {
            return;
        }
        let paint = self.state().fill_paint();
        self.compose(&Drawing::Paths(vec![path], paint));
    }

    fn stroke_path(&mut self, path: Path) {
        // Skia puts a cap on a line without a length, and a browser doesn't when it is all there is.
        let bounds = path.bounds();
        if bounds.width() == 0.0 && bounds.height() == 0.0 {
            return;
        }
        let paint = self.state().stroke_paint();
        self.compose(&Drawing::Paths(vec![path], paint));
    }

    /// A path to draw, or the current one.
    fn outline(&self, path: Option<&Path2D>, rule: Option<&str>) -> Result<Path> {
        let path = path.map_or(&self.path, |path| &path.path);
        Ok(path.path.clone().with_fill_rule(fill_rule(rule)?))
    }

    /// A point of the canvas in the space that the matrix makes.
    fn point(&mut self, x: f64, y: f64) -> Option<Point> {
        let [x, y] = finite([x, y])?;
        Some(self.surface.canvas().matrix().flat().inverse()?.map(Point::new(x, y)))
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
