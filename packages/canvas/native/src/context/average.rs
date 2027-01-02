//! The average of many drawings, for `renderAverage`.
//!
//! The drawings are recorded first. Then many of them are drawn at once, on all processors, without
//! what can't be seen of them.

use std::{
    array,
    collections::HashMap,
    mem,
    sync::{Arc, Mutex, MutexGuard, PoisonError},
};

use napi::{
    Env, Result, Task,
    bindgen_prelude::{ObjectFinalize, PromiseRaw},
};
use napi_derive::napi;

use super::{Context, compose::Drawing};
use crate::{
    error,
    image::Picture,
    skia::{Image, Matrix, Recording, Rect, Sampling, Surface},
    threads::{processors, share},
};

/// The canvases that are in it so far, all of one size.
#[napi(custom_finalize)]
pub struct Average {
    size: [u32; 2],
    /// A thread that adds up canvases has it for as long as that takes.
    sums: Arc<Mutex<Sums>>,
    /// Canvases that are recorded, and not in the sums yet.
    waiting: Vec<Recording>,
    /// How much memory these take.
    bytes: usize,
    /// The images on the last one, once there is one.
    images: Option<HashMap<u32, usize>>,
}

/// What the red, green, blue and alpha of each pixel add up to. The colours are multiplied by their
/// alpha, or what is transparent would darken the edges of what isn't.
struct Sums {
    size: [u32; 2],
    levels: Vec<u16>,
    /// The sums of earlier canvases, once there are more than `levels` can hold.
    earlier: Vec<u32>,
    count: u32,
    /// How many of them are in `levels`.
    recent: u32,
    /// What recordings are drawn on, transparent between two of them. To make one takes time.
    surface: Option<Surface>,
}

/// How many canvases `levels` can hold. In 32 bits there would be no end to it, but adding one would
/// take twice as long.
const FULL: u32 = u16::MAX as u32 / 255;

/// With more, the sums could be too large for 32 bits. `renderAverage` refuses them beforehand.
const MOST: u32 = 1 << 24;

/// How much memory recordings can take before they are drawn.
const MOST_WAITING: usize = 64 << 20;

/// Each time a thread adds a drawing, it takes this many rows at once. Others can have the rest.
const ROWS: usize = 64;

#[napi]
impl Average {
    #[napi(constructor)]
    pub fn new(env: Env, width: u32, height: u32) -> Result<Self> {
        let average = Self {
            size: [width, height],
            sums: Arc::new(Mutex::new(Sums::new([width, height]))),
            waiting: Vec::new(),
            bytes: 0,
            images: None,
        };
        // Else JavaScript sees a small object, and is in no hurry to clean it up.
        env.adjust_external_memory(average.sums_bytes())?;
        Ok(average)
    }

    /// Adds a canvas as it is now, which leaves one that records empty. Returns whether it is time
    /// for `addUp`.
    #[napi]
    pub fn add(&mut self, canvas: &mut Context) -> bool {
        let Some(recording) = canvas.surface.take() else {
            lock(&self.sums).add(canvas.surface.snapshot().pixels().as_flattened());
            return false;
        };
        // What is on every canvas will be there anyway. What is only on this one is kept for it.
        if let Some(images) = &self.images {
            let new = recording.images().iter().filter(|(id, _)| !images.contains_key(id));
            self.bytes += new.map(|(_, bytes)| bytes).sum::<usize>();
        }
        self.images = Some(recording.images().clone());
        self.bytes += recording.bytes();

        self.waiting.push(recording);
        // New memory takes more time than what was just used, so then there are no more of them than
        // can be drawn at once.
        let has_copies = self.waiting.iter().any(Recording::has_copies);
        let most = if has_copies { processors().min(FULL as usize) } else { FULL as usize };
        self.waiting.len() >= most || self.bytes > MOST_WAITING
    }

    /// Draws the canvases that were recorded, and adds them to the average.
    #[napi]
    pub fn add_up<'env>(&mut self, env: &'env Env) -> Result<PromiseRaw<'env, ()>> {
        self.bytes = 0;
        let task = AddUp { sums: self.sums.clone(), recordings: mem::take(&mut self.waiting) };
        Ok(env.spawn(task)?.promise_object())
    }

    fn sums_bytes(&self) -> i64 {
        8 * i64::from(self.size[0]) * i64::from(self.size[1])
    }
}

/// Draws recordings away from the thread that JavaScript runs on.
pub struct AddUp {
    sums: Arc<Mutex<Sums>>,
    recordings: Vec<Recording>,
}

impl Task for AddUp {
    type Output = ();
    type JsValue = ();

    fn compute(&mut self) -> Result<()> {
        let recordings = mem::take(&mut self.recordings);
        if recordings.is_empty() || lock(&self.sums).draw(&recordings) {
            return Ok(());
        }
        Err(error("There is no memory left to draw an average"))
    }

    fn resolve(&mut self, _: Env, (): ()) -> Result<()> {
        Ok(())
    }
}

impl Sums {
    fn new(size: [u32; 2]) -> Self {
        let levels = vec![0; 4 * size[0] as usize * size[1] as usize];
        Self { size, levels, earlier: Vec::new(), count: 0, recent: 0, surface: None }
    }

    /// Makes room for some more canvases, no more than [`FULL`].
    fn expect(&mut self, count: u32) {
        if self.recent + count > FULL {
            self.earlier.resize(self.levels.len(), 0);
            for (earlier, level) in self.earlier.iter_mut().zip(&mut self.levels) {
                *earlier += u32::from(mem::take(level));
            }
            self.recent = 0;
        }
        self.recent += count;
        self.count += count;
    }

    fn add(&mut self, pixels: &[u8]) {
        self.expect(1);
        for (sum, level) in self.levels.iter_mut().zip(pixels) {
            *sum += u16::from(*level);
        }
    }

    /// Adds what is recorded. Returns `false` when there is no memory to draw it.
    fn draw(&mut self, recordings: &[Recording]) -> bool {
        let [width, height] = self.size;
        let new_surface = || Surface::new(width as i32, height as i32);
        let Some(mut surface) = self.surface.take().or_else(new_surface) else { return false };
        self.expect(recordings.len() as u32);
        let row = 4 * width as usize;
        let bands: Vec<_> = self.levels.chunks_mut(row * ROWS).map(Mutex::new).collect();

        share(recordings.len(), &mut surface, new_surface, |surface, i| {
            let changed = surface.draw(&recordings[i]);
            if changed.is_empty() {
                return;
            }
            let Rect { left, top, right, bottom } = changed.rounded_out();
            let across = 4 * left as usize..4 * right as usize;
            let down = top as usize..bottom as usize;

            let pixels = surface.pixels().chunks_mut(row * ROWS);
            for (i, (pixels, band)) in pixels.zip(&bands).enumerate() {
                let rows = down.start.max(i * ROWS)..down.end.min((i + 1) * ROWS);
                if rows.is_empty() {
                    continue;
                }
                let mut levels = lock(band);
                for y in rows.map(|y| y - i * ROWS) {
                    let in_row = row * y + across.start..row * y + across.end;
                    move_to(&mut levels[in_row.clone()], &mut pixels[in_row]);
                }
            }
        });
        self.surface = Some(surface);
        true
    }
}

/// Adds pixels to sums, and makes them transparent.
fn move_to(sums: &mut [u16], pixels: &mut [u8]) {
    for (sum, level) in sums.iter_mut().zip(pixels) {
        *sum += u16::from(mem::take(level));
    }
}

/// No thread stops halfway: a panic ends the process.
fn lock<T: ?Sized>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Draws an average on all of the canvas, whatever its matrix is: the drawings had that already.
#[napi]
pub fn draw_average(context: &mut Context, average: &Average) -> Result<()> {
    let mut sums = lock(&average.sums);
    // It isn't needed anymore, and JavaScript may keep the average for a while.
    sums.surface = None;
    if !(1..=MOST).contains(&sums.count) {
        return Err(error(format!("Can't draw the average of {} canvases", sums.count)));
    }
    let [width, height] = average.size;
    let picture = Image::from_premultiplied(width as i32, height as i32, sums.pixels())
        .map(Picture::Bitmap)
        .ok_or_else(|| error(format!("Can't average {width} by {height} pixels")))?;
    let all = Rect::sized(0.0, 0.0, width as f32, height as f32);
    let sampling = Sampling::Nearest;

    let matrix = context.surface.canvas().matrix();
    context.surface.canvas().set_matrix(&Matrix::IDENTITY);
    context.compose(&Drawing::Picture { picture: &picture, from: all, to: all, sampling });
    context.surface.canvas().set_matrix(&matrix);
    Ok(())
}

impl Sums {
    /// Rounds up in more pixels the closer the average is to the level above, so that a soft
    /// gradient has no bands. An average that is a whole level stays as it is.
    fn pixels(&self) -> Vec<u8> {
        let row = self.size[0] as usize;
        let mut data = vec![0; self.levels.len()];
        let (pixels, _) = data.as_chunks_mut::<4>();
        let (levels, _) = self.levels.as_chunks::<4>();
        let (earlier, _) = self.earlier.as_chunks::<4>();

        // Much faster than to divide. Half a level more makes up for how it is rounded, and is never
        // enough for the next whole number.
        let share = 1.0 / f64::from(self.count);
        let average = |sum: u32| ((f64::from(sum) + 0.5) * share) as u8;

        for (i, (pixel, levels)) in pixels.iter_mut().zip(levels).enumerate() {
            // The same for all four: a grey gets no tint, and no colour more than its alpha.
            let noise = noise((i % row) as u32, (i / row) as u32);
            let extra = ((u64::from(noise) * u64::from(self.count)) >> 32) as u32;
            let earlier: &[u32; 4] = earlier.get(i).unwrap_or(&[0; 4]);
            *pixel =
                array::from_fn(|part| average(u32::from(levels[part]) + earlier[part] + extra));
        }
        data
    }
}

/// The same for a pixel every time, or a still picture would flicker. Neighbours are far apart, and
/// any few of them spread evenly from 0 to `u32::MAX`, as each step across or down adds a fraction
/// of that: 1/p and 1/p², with p³ = p + 1.
/// See <https://extremelearning.com.au/unreasonable-effectiveness-of-quasirandom-sequences>.
fn noise(x: u32, y: u32) -> u32 {
    x.wrapping_mul(0xC13F_A9A9).wrapping_add(y.wrapping_mul(0x91E1_0DA5))
}

impl ObjectFinalize for Average {
    fn finalize(self, env: Env) -> Result<()> {
        env.adjust_external_memory(-self.sums_bytes()).map(drop)
    }
}
