//! Whether every text can be read, for `effing render`: it says which ones stick out of the boxes
//! they are in, or are cut off by one of those or by the edge of the canvas.

use std::collections::HashMap;

use napi::Result;
use napi_derive::napi;
use takumi_core::{
    layout::tree::{NodeOrigin, RenderNode},
    paint_tree::{
        DrawPart, Drawable, NodeKind, PaintDocument, PaintNode, PaintStep, Role, TextRun,
    },
    style::{ComputedStyle, Display, Length, LineHeight, Position, SizingContext, Visibility},
};

use super::{Scene, bounds, bounds_of, elements::DECLARED_TEXT_OVERFLOW, written};
use crate::{
    paint::{Places, run_matrix, run_start},
    skia::{Matrix, Path, Point, Rect},
};

/// What is off by no more pixels than this, once rounded, is rounding and not a mistake.
const TOLERANCE: f32 = 1.0;

/// Less opacity than this is none in colours of 8 bits.
const INVISIBLE: f32 = 0.5 / 255.0;

/// How a text is placed.
#[napi(object, object_from_js = false)]
pub struct CheckedText {
    /// Which text it is: the same in every frame of an animation.
    pub path: String,
    pub text: String,
    /// `hidden` when nothing of it can be seen, and its problem says where it went.
    #[napi(ts_type = "\"clean\" | \"problem\" | \"hidden\"")]
    pub status: &'static str,
    /// None, or the one that is closest to what causes it.
    pub problems: Vec<TextProblem>,
}

#[napi(object, object_from_js = false)]
pub struct TextProblem {
    /// `overflow` when it sticks out of a box it is in, `clipped` when `overflow: hidden` cuts it
    /// off, and `off-frame` when the edge of the canvas does.
    #[napi(ts_type = "\"overflow\" | \"clipped\" | \"off-frame\"")]
    pub kind: &'static str,
    /// Where it sticks out furthest.
    #[napi(ts_type = "\"top\" | \"right\" | \"bottom\" | \"left\"")]
    pub edge: &'static str,
    /// How far, in the pixels that the elements are laid out in.
    pub px: f64,
}

struct Check<'a> {
    document: &'a PaintDocument,
    places: Places<'a>,
    styled: &'a RenderNode,
    /// Where the scene is on the canvas, and how much larger that makes it.
    place: Matrix,
    scale: f32,
    canvas: Rect,
}

/// How far a text reaches on the canvas.
struct Extent {
    letters: Rect,
    /// The same, but no wider than layout had it, which is less with a negative letter spacing.
    laid_out: Rect,
}

impl Scene {
    /// How each text would be placed, drawn on a canvas of this size with this matrix.
    pub fn check(&self, place: Matrix, canvas: Rect) -> Result<Vec<CheckedText>> {
        let document = &self.document()?.0.document;
        // Once more, as layout took the one that it was given.
        let (styled, _) = self.style()?;
        let scene = Rect::sized(0.0, 0.0, document.width, document.height);
        let scale = place.magnification(scene.center());

        let places = Places::new(document);
        Ok(Check { document, places, styled: &styled, place, scale, canvas }.texts())
    }
}

impl Check<'_> {
    fn texts(&self) -> Vec<CheckedText> {
        let mut texts = Vec::new();
        let mut clips = vec![Rect::EVERYTHING];
        let mut opacities = vec![1.0];
        let mut count = HashMap::new();

        for step in &self.document.steps {
            match *step {
                PaintStep::BeginGroup { node } => {
                    let opacity = match &self.document.nodes[node].kind {
                        NodeKind::Box { effects: Some(effects), .. } => effects.opacity,
                        _ => 1.0,
                    };
                    opacities.push(opacity * opacities[opacities.len() - 1]);
                }
                PaintStep::EndGroup { .. } => drop(opacities.pop()),
                PaintStep::BeginClip { node } => {
                    let clip = self.clip(&self.document.nodes[node]);
                    clips.push(clips[clips.len() - 1].intersection(clip));
                }
                PaintStep::EndClip { .. } => drop(clips.pop()),
                PaintStep::Draw { node, part: DrawPart::Drawables } => {
                    let node = &self.document.nodes[node];
                    let NodeKind::Text { runs, .. } = &node.kind else { continue };
                    let element = self.path(node);
                    // An element can have several texts, with boxes between them.
                    let index = count.entry(element).and_modify(|count| *count += 1).or_insert(0);

                    if opacities[opacities.len() - 1] >= INVISIBLE
                        && !self.places.is_hidden(node.id)
                        && let Some((status, problem)) =
                            self.placed(node, runs, clips[clips.len() - 1])
                    {
                        let element: Vec<_> = element.iter().map(usize::to_string).collect();
                        texts.push(CheckedText {
                            path: format!("{}:{index}", element.join("/")),
                            text: on_lines(runs),
                            status,
                            problems: problem.into_iter().collect(),
                        });
                    }
                }
                PaintStep::Draw { .. } => {}
            }
        }
        texts
    }

    /// Its status, and what is wrong with it. `None` when there is nothing to see of it anyway, or
    /// when it is out of view and its style says that it may be.
    fn placed(
        &self,
        node: &PaintNode,
        runs: &[TextRun],
        clip: Rect,
    ) -> Option<(&'static str, Option<TextProblem>)> {
        let styled = self.ancestors(node).find_map(|node| self.styled(node));
        if styled.is_some_and(|styled| {
            styled.context.style.inherited_data.visibility != Visibility::Visible
        }) {
            return None;
        }
        let Extent { letters, laid_out } = self.extent(node, runs)?;
        if self.is_sliver(letters) {
            return None;
        }
        let may_be_cut = self.may_be_cut(node);
        let view = clip.intersection(self.canvas);

        if self.is_sliver(letters.intersection(view)) {
            let off_canvas = self.is_sliver(letters.intersection(self.canvas));
            let (kind, edges) =
                if off_canvas { ("off-frame", self.canvas) } else { ("clipped", clip) };
            let (edge, distance) = overhang(letters, edges);
            let problem = TextProblem { kind, edge, px: self.pixels(distance).max(0.0) };
            return (!may_be_cut).then_some(("hidden", Some(problem)));
        }

        let mut boxes = self.boxes_around(node);
        if may_be_cut {
            // On a side where it is cut off, it has to get past its boxes first.
            let cut = |distance: f32| self.pixels(distance) > TOLERANCE.into();
            if cut(view.left - letters.left) {
                boxes.left = f32::NEG_INFINITY;
            }
            if cut(view.top - letters.top) {
                boxes.top = f32::NEG_INFINITY;
            }
            if cut(letters.right - view.right) {
                boxes.right = f32::INFINITY;
            }
            if cut(letters.bottom - view.bottom) {
                boxes.bottom = f32::INFINITY;
            }
        }
        let problem = [
            ("clipped", letters, clip),
            ("overflow", laid_out.intersection(clip), boxes),
            ("off-frame", letters.intersection(clip), self.canvas),
        ]
        .into_iter()
        .filter(|(kind, ..)| !may_be_cut || *kind == "overflow")
        .find_map(|(kind, inner, outer)| {
            let (edge, distance) = overhang(inner, outer);
            let px = self.pixels(distance);
            (px > TOLERANCE.into()).then_some(TextProblem { kind, edge, px })
        });

        Some((if problem.is_some() { "problem" } else { "clean" }, problem))
    }

    /// From one end of its longest line to the other, and from the top of its first line to the
    /// bottom of its last.
    fn extent(&self, node: &PaintNode, runs: &[TextRun]) -> Option<Extent> {
        let mut letters = Rect::NOTHING;
        let mut laid_out = Rect::NOTHING;
        let last_line = runs.iter().map(|run| run.line).max()?;
        let is_decorated = node.drawables.iter().any(|drawable| {
            matches!(
                drawable,
                Drawable::Fill { role: Role::TextDecoration, .. }
                    | Drawable::Stroke { role: Role::TextDecoration, .. }
            )
        });

        for run in runs {
            let Some((start, end)) = inked(run) else { continue };
            // The spacing comes after every letter, also the last one, where it is empty space.
            let mut ends = [end - run.letter_spacing, end - run.letter_spacing.max(0.0)];
            if is_decorated {
                // An underline also goes on under spaces.
                ends = ends.map(|end| end.max(run.width));
            }
            let Rect { top, bottom, .. } = self.line(node, run, last_line);
            let x = run_start(run).x;
            let [longest, shortest] = ends.map(|end| {
                let line = Rect { left: x + start, right: x + end, top, bottom };
                let Rect { left, right, .. } = run_matrix(run).map_rect(&line);
                // Its top is below its bottom when it is raised above the first line.
                Rect::NOTHING.with(Point::new(left, top)).with(Point::new(right, bottom))
            });
            letters = letters.union(longest);
            laid_out = laid_out.union(shortest);
        }
        let place = self.place * self.places.on_page(node.id);
        (!letters.is_empty()).then(|| Extent {
            letters: place.map_rect(&letters),
            laid_out: place.map_rect(&laid_out),
        })
    }

    /// The height of a line: that of its font, but for what sticks out of it on purpose, by a small
    /// `line-height` or by `text-box`. With a `line-height` that is the font of its element, whichever
    /// font its letters are from: that is what a line is laid out by then, and one for another script
    /// can reach further above or below it.
    fn line(&self, node: &PaintNode, run: &TextRun, last_line: usize) -> Rect {
        let element = run.element.as_ref().and_then(|own| self.styled.node_at_path(&own.path));
        let styled = element.or_else(|| self.ancestors(node).find_map(|node| self.styled(node)));
        let first_font = styled
            .filter(|styled| styled.context.style.inherited_data.line_height != LineHeight::Normal)
            .and_then(|styled| {
                let larger = run.font_size / styled.context.sizing.font_size;
                Some((styled.primary_font_metrics()?, larger))
            });
        let mut line = first_font.map_or_else(
            || bounds(run),
            |(font, larger)| bounds_of(run, font.ascent * larger, font.descent * larger),
        );
        let inside = ((line.height() - run.line_height) / 2.0).max(0.0);
        line.top += inside;
        line.bottom -= inside;

        let is_trimmed = self
            .ancestors(node)
            .filter_map(|node| self.styled(node))
            .any(|styled| styled.context.style.misc4_data.text_box_trim.end());
        if is_trimmed && run.line == last_line {
            line.bottom = line.bottom.min(run.y);
        }
        // A text starts at the top of its block, whatever is trimmed of it.
        let block = self.ancestors(node).find(|node| !self.is_inline(node));
        if let Some(NodeKind::Box { content_box, .. }) = block.map(|block| &block.kind) {
            line.top = line.top.max(content_box.y);
        }
        line
    }

    /// Where a text has to stay: in the content box of every element it is in, up to one that has
    /// been moved out of its place, which can only be on purpose.
    fn boxes_around(&self, node: &PaintNode) -> Rect {
        let mut inside = Rect::EVERYTHING;

        for node in self.ancestors(node) {
            let Some(styled) = self.styled(node) else { continue };
            let style = &styled.context.style;
            if let NodeKind::Box { content_box, .. } = &node.kind
                && !self.is_inline(node)
            {
                inside = inside.intersection(self.on_canvas(node, &(*content_box).into()));
            }
            // The marker of a list item is beside it.
            if styled.origin == NodeOrigin::Marker || is_moved(style, &styled.context.sizing) {
                break;
            }
        }
        inside
    }

    /// Whether its style, or that of an element it is in, says `text-overflow: clip`.
    fn may_be_cut(&self, node: &PaintNode) -> bool {
        self.ancestors(node).find_map(|node| self.styled(node)).is_some_and(|styled| {
            let declared = &styled.context.style.custom_properties;
            declared.get(DECLARED_TEXT_OVERFLOW) == Some("clip")
        })
    }

    /// What `overflow` leaves of the elements in a box.
    fn clip(&self, node: &PaintNode) -> Rect {
        match &node.kind {
            NodeKind::Box { overflow_clip: Some(clip), .. } => {
                self.on_canvas(node, &Path::from(clip).bounds())
            }
            _ => Rect::EVERYTHING,
        }
    }

    /// The path of the element that a text is in, by the index of each child from the root.
    fn path(&self, node: &PaintNode) -> &[usize] {
        let element = self.ancestors(node).find_map(|node| node.element.as_ref());
        element.map_or(&[], |element| &element.path)
    }

    /// The boxes that a node is in, from the inside out, but for the one that stands for the page.
    fn ancestors(&self, node: &PaintNode) -> impl Iterator<Item = &PaintNode> {
        let above = |node: &PaintNode| {
            let parent = &self.document.nodes[node.parent?];
            parent.parent.is_some().then_some(parent)
        };
        std::iter::successors(above(node), move |node| above(node))
    }

    /// The styles of the element that a node is for.
    fn styled(&self, node: &PaintNode) -> Option<&RenderNode> {
        self.styled.node_at_path(&node.element.as_ref()?.path)
    }

    /// Whether it is a part of the lines of a text, rather than a box around it.
    fn is_inline(&self, node: &PaintNode) -> bool {
        self.styled(node)
            .is_some_and(|styled| styled.context.style.base_data.display == Display::Inline)
    }

    fn on_canvas(&self, node: &PaintNode, rect: &Rect) -> Rect {
        (self.place * self.places.on_page(node.id)).map_rect(rect)
    }

    /// A distance on the canvas in whole pixels of layout.
    fn pixels(&self, distance: f32) -> f64 {
        (distance / self.scale).round().into()
    }

    /// Whether there is next to nothing to see of it.
    fn is_sliver(&self, rect: Rect) -> bool {
        // Not a number when the canvas is flattened to a line, which shows nothing either.
        let shows = rect.width().min(rect.height()) > TOLERANCE * self.scale;
        !shows
    }
}

/// How far `inner` sticks out of `outer`, on the side where it does so furthest.
fn overhang(inner: Rect, outer: Rect) -> (&'static str, f32) {
    [
        ("top", outer.top - inner.top),
        ("right", inner.right - outer.right),
        ("bottom", inner.bottom - outer.bottom),
        ("left", outer.left - inner.left),
    ]
    .into_iter()
    .reduce(|furthest, side| if side.1 > furthest.1 { side } else { furthest })
    .expect("a rectangle has sides")
}

/// Where the letters of a run start and end, from the start of its baseline: without the spaces at
/// its ends, which `white-space: pre` keeps.
fn inked(run: &TextRun) -> Option<(f32, f32)> {
    let text: Vec<_> = run.text.encode_utf16().collect();
    let is_blank = |cluster: Option<u32>| {
        let unit = cluster.and_then(|cluster| text.get(cluster as usize));
        unit.is_some_and(|unit| b" \t\n".map(u16::from).contains(unit))
    };
    let ends = run.glyphs.iter().skip(1).map(|next| next.x).chain([run.width]);

    (run.glyphs.iter().zip(ends))
        .filter(|(glyph, _)| !is_blank(glyph.cluster))
        .map(|(glyph, end)| (glyph.x, end))
        .reduce(|all, one| (all.0.min(one.0), all.1.max(one.1)))
}

/// Whether an element isn't where its parent would have it.
fn is_moved(style: &ComputedStyle, sizing: &SizingContext) -> bool {
    // Of a percentage it only matters whether it is 0, and on which side of that.
    let pixels = |length: &Length| match length {
        Length::Auto => 0.0,
        length => length.to_px(sizing, 100.0),
    };
    let (margins, insets) = (&style.box_data, &style.surround_data);
    let margins =
        [&margins.margin_top, &margins.margin_right, &margins.margin_bottom, &margins.margin_left];
    let insets = [&insets.top, &insets.right, &insets.bottom, &insets.left];

    let is_offset = match style.base_data.position {
        Position::Static => false,
        Position::Absolute | Position::Fixed => true,
        _ => insets.into_iter().any(|inset| pixels(inset) != 0.0),
    };
    let is_pulled = margins.into_iter().any(|margin| pixels(margin) < 0.0);
    let is_transformed =
        style.svg_data.transform.as_ref().is_some_and(|transform| !transform.0.is_empty())
            || style.misc4_data.translate.is_some()
            || style.misc3_data.rotate.is_some()
            || style.misc3_data.scale.is_some();

    is_offset || is_pulled || is_transformed
}

/// The text of a paragraph, as it is on its lines.
fn on_lines(runs: &[TextRun]) -> String {
    let lines: Vec<_> = runs.chunk_by(|run, next| run.line == next.line).map(written).collect();
    lines.join(" ")
}
