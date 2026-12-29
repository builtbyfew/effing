//! Draws an SVG that Takumi has laid out: a list of operations, some of which open a group that a
//! `Pop` closes.

use std::{
    cell::RefCell,
    collections::HashMap,
    slice::Iter,
    sync::{Arc, Weak},
};

use cxx::SharedPtr;
use takumi_core::{
    geometry::PathCommand,
    paint::SpreadMethod,
    resources::{
        image::{SvgGradient, SvgImageData, SvgOp, SvgOpPaint, SvgStrokeStyle},
        image_buffer::demultiplied,
    },
    style::{ImageScalingAlgorithm, LineCap as SvgLineCap, LineJoin as SvgLineJoin},
};

use super::{
    shapes::{color, path},
    svg_filters,
};
use crate::skia::{
    BlendMode, Canvas, ColorStop, FillRule, Gradient, Image, Layer, LineCap, LineJoin, Matrix,
    Paint, Path, Picture, Pixels, Point, Rect, Sampling, Spread, Stroke,
};

pub fn draw(canvas: &mut Canvas, ops: &[SvgOp]) {
    // For every open group, the mask that is still to go over it.
    let mut masks: Vec<Option<(&[SvgOp], bool)>> = Vec::new();

    for (i, op) in ops.iter().enumerate() {
        let mut mask = None;
        // A layer as large as the canvas for every little shape would take most of the time.
        let layer = || Layer { bounds: bounds(&ops[i + 1..]), ..Layer::default() };

        match op {
            SvgOp::PushTransform(transform) => {
                canvas.save();
                canvas.concat(&(*transform).into());
            }
            SvgOp::PushClip { path: outline, evenodd, .. } => {
                canvas.save();
                canvas.clip(&shape(outline, *evenodd));
            }
            SvgOp::PushBlend { blend, .. } => {
                canvas.begin_layer(&Layer { blend: (*blend).into(), ..layer() });
            }
            SvgOp::PushIsolation { .. } => canvas.begin_layer(&layer()),
            SvgOp::PushOpacity { opacity, .. } => {
                canvas.begin_layer(&Layer { opacity: *opacity, ..layer() });
            }
            SvgOp::PushMask { ops, luminance } => {
                canvas.begin_layer(&layer());
                mask = Some((ops.as_slice(), *luminance));
            }
            SvgOp::PushFilter(filters) => {
                // Has a region that it stays in, which it can also fill when nothing is drawn.
                let filter = (filters.filters().iter())
                    .fold(SharedPtr::null(), |source, filter| svg_filters::build(filter, &source));
                canvas.begin_layer(&Layer { filter, ..Layer::default() });
            }
            SvgOp::Pop => {
                if let Some(Some((ops, luminance))) = masks.pop() {
                    let blend = BlendMode::DstIn;
                    canvas.begin_layer(&Layer { blend, luminance, ..Layer::default() });
                    draw(canvas, ops);
                    canvas.restore();
                }
                canvas.restore();
                continue;
            }
            SvgOp::Draw { path: outline, fill, stroke, anti_alias, .. } => {
                if let Some(fill) = fill {
                    let paint = paint(&fill.paint, fill.opacity);
                    let paint = Paint { anti_alias: *anti_alias, ..paint };
                    canvas.draw(&shape(outline, fill.evenodd), &paint);
                }
                if let Some(stroke) = stroke {
                    let paint = paint(&stroke.paint, stroke.opacity);
                    let paint = Paint { anti_alias: *anti_alias, stroke: stroke.into(), ..paint };
                    canvas.draw(&shape(outline, false), &paint);
                }
                continue;
            }
            SvgOp::Image { data, width, height, rendering } => {
                draw_image(canvas, data, Rect::sized(0.0, 0.0, *width, *height), *rendering);
                continue;
            }
        }
        masks.push(mask);
    }
}

/// What `ops` can touch, up to the `Pop` of the group that they are in.
pub fn bounds(ops: &[SvgOp]) -> Rect {
    reach(&mut ops.iter())
}

fn reach(ops: &mut Iter<SvgOp>) -> Rect {
    let mut bounds = Rect::NOTHING;

    while let Some(op) = ops.next() {
        let drawn = match op {
            SvgOp::Pop => break,
            SvgOp::PushTransform(transform) => Matrix::from(*transform).map_rect(&reach(ops)),
            SvgOp::PushClip { path: outline, evenodd, .. } => {
                reach(ops).intersection(shape(outline, *evenodd).bounds())
            }
            SvgOp::PushFilter(filters) => {
                let content = reach(ops);
                // Can fill its region, whatever is in the group.
                filters.filters().last().map_or(content, |filter| filter.region.into())
            }
            SvgOp::PushBlend { .. }
            | SvgOp::PushIsolation { .. }
            | SvgOp::PushOpacity { .. }
            | SvgOp::PushMask { .. } => reach(ops),
            SvgOp::Draw { path: outline, stroke, .. } => {
                let stroke = stroke.as_ref().map_or(0.0, |stroke| Stroke::from(stroke).reach());
                shape(outline, false).bounds().outset(stroke)
            }
            SvgOp::Image { width, height, .. } => Rect::sized(0.0, 0.0, *width, *height),
        };
        bounds = bounds.union(drawn);
    }
    bounds
}

fn draw_image(canvas: &mut Canvas, data: &SvgImageData, to: Rect, scaling: ImageScalingAlgorithm) {
    let image = match data {
        SvgImageData::Encoded(file) => decoded(file),
        SvgImageData::Bitmap(bitmap) => {
            let (pixels, _) = bitmap.data().as_chunks();
            let rgba = pixels.iter().flat_map(|pixel| demultiplied(*pixel)).collect();
            Pixels::from_rgba(bitmap.width() as i32, bitmap.height() as i32, rgba)
                .map(|pixels| Image::from_pixels(&pixels))
        }
    };
    let Some(image) = image else { return };
    let from = Rect::sized(0.0, 0.0, image.width() as f32, image.height() as f32);
    let sampling = match scaling {
        ImageScalingAlgorithm::Pixelated => Sampling::Nearest,
        _ => Sampling::Smooth,
    };

    canvas.draw_image(&image, &from, &to, sampling, &Paint::default());
}

/// Pictures by where their files are in memory, with a sign of whether those still are there.
/// `None` for a file that can't be read.
type Decoded = HashMap<*const Vec<u8>, (Weak<Vec<u8>>, Option<SharedPtr<Image>>)>;

thread_local! {
    /// The pictures in SVGs. Takumi keeps their files as long as the SVG, which is drawn again in
    /// every frame.
    static DECODED: RefCell<Decoded> = RefCell::default();
}

fn decoded(file: &Arc<Vec<u8>>) -> Option<SharedPtr<Image>> {
    DECODED.with_borrow_mut(|decoded| {
        decoded.retain(|_, (file, _)| file.strong_count() > 0);
        let (_, image) = (decoded.entry(Arc::as_ptr(file)))
            .or_insert_with(|| (Arc::downgrade(file), Image::decode(file)));
        image.clone()
    })
}

fn shape(outline: &[PathCommand], evenodd: bool) -> Path {
    let rule = if evenodd { FillRule::EvenOdd } else { FillRule::NonZero };
    path(outline, Point::default()).with_fill_rule(rule)
}

fn paint(paint: &SvgOpPaint, opacity: f32) -> Paint {
    let shader = match paint {
        SvgOpPaint::Color(flat) => return color(flat.0, opacity).into(),
        SvgOpPaint::Linear { start, end, gradient } => {
            let stops = color_stops(gradient);
            self::gradient(gradient, &stops).linear((*start).into(), (*end).into())
        }
        SvgOpPaint::Radial { center, radius, focal, focal_radius, gradient } => {
            let stops = color_stops(gradient);
            self::gradient(gradient, &stops)
                .radial(((*focal).into(), *focal_radius), ((*center).into(), *radius))
        }
        SvgOpPaint::Pattern { ops, transform, width, height } => {
            let tile = Rect::sized(0.0, 0.0, *width, *height);
            Picture::record(&tile, |canvas| draw(canvas, ops)).shader(&tile, &(*transform).into())
        }
    };

    let paint = Paint::from(shader);
    Paint { color: paint.color.faded(opacity), ..paint }
}

fn gradient<'a>(gradient: &SvgGradient, stops: &'a [ColorStop]) -> Gradient<'a> {
    let spread = match gradient.spread {
        SpreadMethod::Pad => Spread::Pad,
        SpreadMethod::Reflect => Spread::Reflect,
        SpreadMethod::Repeat => Spread::Repeat,
    };
    Gradient { stops, spread, premultiplied: false, matrix: gradient.transform.into() }
}

fn color_stops(gradient: &SvgGradient) -> Vec<ColorStop> {
    (gradient.stops.iter())
        .map(|stop| ColorStop { offset: stop.offset, color: color(stop.color.0, stop.opacity) })
        .collect()
}

impl From<&SvgStrokeStyle> for Stroke {
    fn from(stroke: &SvgStrokeStyle) -> Self {
        let (dash, dash_offset) = stroke.dash.clone().unwrap_or_default();

        Self {
            width: stroke.width,
            cap: match stroke.cap {
                SvgLineCap::Butt => LineCap::Butt,
                SvgLineCap::Round => LineCap::Round,
                SvgLineCap::Square => LineCap::Square,
            },
            join: match stroke.join {
                SvgLineJoin::Miter => LineJoin::Miter,
                SvgLineJoin::Round => LineJoin::Round,
                SvgLineJoin::Bevel => LineJoin::Bevel,
            },
            miter_limit: stroke.miter_limit,
            dash,
            dash_offset,
        }
    }
}
