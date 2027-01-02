#include "effing-canvas/src/skia/bridge.h"

#include <algorithm>
#include <vector>

#include "effing-canvas/src/skia/bridge.rs.h"
#include "include/codec/SkCodec.h"
#include "include/codec/SkEncodedOrigin.h"
#include "include/codec/SkJpegDecoder.h"
#include "include/codec/SkPngDecoder.h"
#include "include/codec/SkWebpDecoder.h"
#include "include/core/SkBlendMode.h"
#include "include/core/SkBlurTypes.h"
#include "include/core/SkColorFilter.h"
#include "include/core/SkGraphics.h"
#include "include/core/SkM44.h"
#include "include/core/SkMaskFilter.h"
#include "include/core/SkPathEffect.h"
#include "include/core/SkPathUtils.h"
#include "include/core/SkPixmap.h"
#include "include/core/SkPoint3.h"
#include "include/core/SkRRect.h"
#include "include/core/SkRegion.h"
#include "include/core/SkStream.h"
#include "include/effects/SkDashPathEffect.h"
#include "include/effects/SkGradient.h"
#include "include/effects/SkImageFilters.h"
#include "include/effects/SkLumaColorFilter.h"
#include "include/effects/SkPerlinNoiseShader.h"
#include "include/encode/SkJpegEncoder.h"
#include "include/utils/SkParsePath.h"

namespace effing {

namespace {

// Each enum has the values of Skia's. These catch one that moved.
#define SAME(ours, skias) static_assert(static_cast<int>(ours) == static_cast<int>(skias))
SAME(BlendMode::SrcOver, SkBlendMode::kSrcOver);
SAME(BlendMode::Plus, SkBlendMode::kPlus);
SAME(BlendMode::Screen, SkBlendMode::kScreen);
SAME(BlendMode::Multiply, SkBlendMode::kMultiply);
SAME(BlendMode::Luminosity, SkBlendMode::kLastMode);
SAME(FillRule::EvenOdd, SkPathFillType::kEvenOdd);
SAME(LineCap::Round, SkPaint::kRound_Cap);
SAME(LineCap::Square, SkPaint::kSquare_Cap);
SAME(LineJoin::Round, SkPaint::kRound_Join);
SAME(LineJoin::Bevel, SkPaint::kBevel_Join);
SAME(Spread::Repeat, SkTileMode::kRepeat);
SAME(Spread::Reflect, SkTileMode::kMirror);
SAME(Spread::Decal, SkTileMode::kDecal);
#undef SAME

SkPoint to_sk(const Point& point) { return {point.x, point.y}; }

SkRect to_sk(const Rect& rect) { return {rect.left, rect.top, rect.right, rect.bottom}; }

SkColor4f to_sk(const Color& color) { return {color.r, color.g, color.b, color.a}; }

SkTileMode to_sk(Spread spread) { return static_cast<SkTileMode>(spread); }

SkSamplingOptions to_sk(Sampling sampling) {
  switch (sampling) {
    case Sampling::Nearest:
      return SkSamplingOptions(SkFilterMode::kNearest);
    case Sampling::Cubic:
      return SkSamplingOptions(SkCubicResampler::Mitchell());
    default:
      return SkSamplingOptions(SkFilterMode::kLinear, SkMipmapMode::kNearest);
  }
}

// How large a pixel at `point` gets, or infinite when that is behind who looks at it.
float scale_at(const SkMatrix& matrix, SkPoint point) {
  if (matrix.mapHomogeneousPoint({point.x(), point.y(), 1}).z() <= 0) return SK_FloatInfinity;
  SkPoint points[] = {point, point + SkPoint(1, 0), point + SkPoint(0, 1)};
  matrix.mapPoints(points);
  return std::max(SkPoint::Distance(points[0], points[1]), SkPoint::Distance(points[0], points[2]));
}

// A picture of half the size, or a quarter and so on, when it isn't drawn larger than that. Skia
// takes care of that itself, but not in perspective.
sk_sp<SkImage> smaller_version(const Image& image, float scale) {
  SkISize size = image.sk->dimensions();
  for (; scale <= 0.5f && size.width() > 1 && size.height() > 1; scale *= 2) {
    size = {size.width() / 2, size.height() / 2};
  }
  return size == image.sk->dimensions() ? image.sk : image.findings->smaller(*image.sk, size);
}

SkM44 to_sk44(const Matrix& matrix) { return SkM44::ColMajor(matrix.data()); }

// What the matrix does to a flat picture: everything drawn has z = 0.
SkMatrix to_sk33(const Matrix& matrix) { return to_sk44(matrix).asM33(); }

sk_sp<SkImageFilter> to_sk(const std::shared_ptr<Filter>& filter) {
  return filter ? filter->sk : nullptr;
}

void set_stroke(SkPaint& paint, const Stroke& stroke) {
  paint.setStyle(SkPaint::kStroke_Style);
  paint.setStrokeWidth(stroke.width);
  paint.setStrokeCap(static_cast<SkPaint::Cap>(stroke.cap));
  paint.setStrokeJoin(static_cast<SkPaint::Join>(stroke.join));
  paint.setStrokeMiter(stroke.miter_limit);
  if (!stroke.dash.empty()) {
    paint.setPathEffect(
        SkDashPathEffect::Make({stroke.dash.data(), stroke.dash.size()}, stroke.dash_offset));
  }
}

SkPaint to_sk(const Paint& paint) {
  SkPaint result(to_sk(paint.color));
  result.setAntiAlias(paint.anti_alias);
  result.setBlendMode(static_cast<SkBlendMode>(paint.blend));
  if (paint.shader) result.setShader(paint.shader->sk);
  if (paint.stroke.width > 0) set_stroke(result, paint.stroke);
  if (paint.blur > 0) result.setMaskFilter(SkMaskFilter::MakeBlur(kNormal_SkBlurStyle, paint.blur));
  return result;
}

SkImageInfo rgba(int width, int height, SkAlphaType alpha) {
  return SkImageInfo::Make(width, height, kRGBA_8888_SkColorType, alpha, SkColorSpace::MakeSRGB());
}

SkPixmap pixmap(const Pixels& pixels, SkAlphaType alpha = kUnpremul_SkAlphaType) {
  return SkPixmap(rgba(pixels.width, pixels.height, alpha), pixels.data.data(),
                  size_t(4) * pixels.width);
}

// The colours of a gradient, in the form Skia takes them, for as long as it needs them.
class Gradient {
 public:
  Gradient(rust::Slice<const ColorStop> stops, Spread spread, bool premultiplied)
      : spread(to_sk(spread)) {
    interpolation.fInPremul = static_cast<SkGradient::Interpolation::InPremul>(premultiplied);
    for (const ColorStop& stop : stops) {
      colors.push_back(to_sk(stop.color));
      offsets.push_back(stop.offset);
    }
  }

  SkGradient gradient() const { return {{colors, offsets, spread}, interpolation}; }

 private:
  std::vector<SkColor4f> colors;
  std::vector<float> offsets;
  SkTileMode spread;
  SkGradient::Interpolation interpolation;
};

template <typename T, typename Sk>
std::shared_ptr<T> shared(sk_sp<Sk> object) {
  return object ? std::make_shared<T>(T{std::move(object)}) : nullptr;
}

std::shared_ptr<Filter> color_filter(sk_sp<SkColorFilter> colors, Input input) {
  return shared<Filter>(SkImageFilters::ColorFilter(std::move(colors), to_sk(input)));
}

using ShadowFilter = sk_sp<SkImageFilter>(SkScalar, SkScalar, SkScalar, SkScalar, SkColor4f,
                                          sk_sp<SkColorSpace>, sk_sp<SkImageFilter>,
                                          const SkImageFilters::CropRect&);

}  // namespace

void init() { SkGraphics::Init(); }

// Surfaces and recordings

std::unique_ptr<Surface> new_surface(int width, int height) {
  sk_sp<SkSurface> surface = SkSurfaces::Raster(rgba(width, height, kPremul_SkAlphaType));
  return surface ? std::make_unique<Surface>(std::move(surface)) : nullptr;
}

Surface::Surface(sk_sp<SkSurface> surface) : sk(std::move(surface)) { restore_all(canvas()); }

std::shared_ptr<Image> Surface::snapshot() const {
  std::shared_ptr<Image> image = shared<Image>(sk->makeImageSnapshot());
  if (image && image->id() == known) {
    image->findings = findings;
  } else if (image) {
    image->fresh = true;
    known = image->id();
    findings = image->findings;
  }
  return image;
}

rust::Slice<uint8_t> Surface::pixels() {
  SkPixmap pixels;
  if (!sk->peekPixels(&pixels)) return {};
  return {static_cast<uint8_t*>(pixels.writable_addr()), pixels.computeByteSize()};
}

void Surface::read(int x, int y, Pixels& pixels) { sk->readPixels(pixmap(pixels), x, y); }

void Surface::write(int x, int y, const Pixels& pixels) { sk->writePixels(pixmap(pixels), x, y); }

std::unique_ptr<Recorder> new_recorder(const Rect& area) {
  return std::make_unique<Recorder>(area);
}

Recorder::Recorder(const Rect& area) { sk.beginRecording(to_sk(area)); }

std::shared_ptr<Picture> Recorder::finish() {
  return shared<Picture>(sk.finishRecordingAsPicture());
}

// Canvases

void save(Canvas& canvas) { canvas.save(); }

void save_layer(Canvas& canvas, const Layer& layer) {
  SkPaint paint;
  paint.setAlphaf(layer.opacity);
  paint.setBlendMode(static_cast<SkBlendMode>(layer.blend));
  paint.setImageFilter(to_sk(layer.filter));
  if (layer.luminance) paint.setColorFilter(SkLumaColorFilter::Make());
  // Without bounds the layer is as large as the canvas. What holds nothing has its sides swapped.
  SkRect bounds = to_sk(layer.bounds);
  if (!bounds.isSorted()) bounds.setEmpty();
  const sk_sp<SkImageFilter> backdrop = to_sk(layer.backdrop);
  canvas.saveLayer({bounds.isFinite() ? &bounds : nullptr, &paint, backdrop.get(),
                    SkTileMode::kMirror, nullptr, 0});
}

void restore(Canvas& canvas) { canvas.restore(); }

void restore_all(Canvas& canvas) {
  // There is always a save, as a clip outside all of them would be there forever.
  canvas.restoreToCount(1);
  canvas.save();
}

Matrix matrix(const Canvas& canvas) {
  Matrix matrix;
  canvas.getLocalToDevice().getColMajor(matrix.data());
  return matrix;
}

void set_matrix(Canvas& canvas, const Matrix& matrix) { canvas.setMatrix(to_sk44(matrix)); }

void concat(Canvas& canvas, const Matrix& matrix) { canvas.concat(to_sk44(matrix)); }

namespace {

// Whether all is as far away, behind the viewer. Skia would clip to its mirror image.
bool is_behind(const Canvas& canvas) {
  const SkM44 matrix = canvas.getLocalToDevice();
  return matrix.rc(3, 0) == 0 && matrix.rc(3, 1) == 0 && matrix.rc(3, 3) <= 0;
}

}  // namespace

void clip_path(Canvas& canvas, const Outline& path) {
  if (is_behind(canvas)) {
    canvas.clipIRect(SkIRect::MakeEmpty());
  } else {
    canvas.clipPath(path.sk, SkClipOp::kIntersect, true);
  }
}

void clip_to_areas(Canvas& canvas, rust::Slice<const Rect> areas) {
  if (!canvas.isClipRect()) return;
  // Skia cuts off a path at the bounds of the clip, which moves its edges a little. These two pixels
  // keep the bounds as they are.
  const SkIRect bounds = canvas.getDeviceClipBounds();
  std::vector<SkIRect> all = {SkIRect::MakeXYWH(bounds.fLeft, bounds.fTop, 1, 1),
                              SkIRect::MakeXYWH(bounds.fRight - 1, bounds.fBottom - 1, 1, 1)};
  for (const Rect& area : areas) all.push_back(to_sk(area).round());
  SkRegion region;
  region.setRects(all);
  canvas.clipRegion(region);
}

void clip_shader(Canvas& canvas, const Shader& shader, bool inside) {
  canvas.clipShader(shader.sk, inside ? SkClipOp::kIntersect : SkClipOp::kDifference);
}

void clip_out_path(Canvas& canvas, const Outline& path) {
  if (!is_behind(canvas)) canvas.clipPath(path.sk, SkClipOp::kDifference, true);
}

void draw_path(Canvas& canvas, const Outline& path, const Paint& paint) {
  SkPaint how = to_sk(paint);
  // In perspective a mask filter blurs all of the edge by the same number of pixels.
  if (paint.blur > 0 && canvas.getTotalMatrix().hasPerspective()) {
    how.setMaskFilter(nullptr);
    how.setImageFilter(SkImageFilters::Blur(paint.blur, paint.blur, nullptr));
  }
  canvas.drawPath(path.sk, how);
}

void draw_paint(Canvas& canvas, const Paint& paint) { canvas.drawPaint(to_sk(paint)); }

void draw_image(Canvas& canvas, const Image& image, const Rect& from, const Rect& to,
                Sampling sampling, const Paint& paint) {
  const SkMatrix stretch = SkMatrix::RectToRectOrIdentity(to_sk(from), to_sk(to));
  const SkMatrix matrix = SkMatrix::Concat(canvas.getLocalToDeviceAs3x3(), stretch);
  // The least and the most that it is scaled by in any direction. They stay 0 in perspective.
  SkScalar scales[2] = {0, 0};
  (void)matrix.getMinMaxScales(scales);

  // Larger than by a rounding error.
  const bool larger = scales[0] > 1.001f;
  if (sampling == Sampling::Cubic && !larger) sampling = Sampling::Smooth;

  SkSamplingOptions how = to_sk(sampling);
  // Skia picks a smaller version by the direction in which the picture gets the smallest. When it
  // keeps more than half of its size in the other, that would lack detail there.
  if (sampling == Sampling::Smooth && scales[1] > 0.5f) how = SkSamplingOptions(how.filter);

  SkPaint sk_paint = to_sk(paint);
  if (matrix.hasPerspective()) {
    sk_sp<SkImage> picture = image.sk;
    SkIRect held = picture->bounds();
    if (sampling == Sampling::Smooth) {
      picture = smaller_version(image, scale_at(matrix, to_sk(from).center()));
    } else if (sampling == Sampling::Nearest) {
      // Without smoothing, nothing next to the part may show along its edges.
      held = to_sk(from).roundOut();
      picture = picture->makeSubset(nullptr, held, {});
      if (!picture) return;
    }
    // `drawImageRect` would cut off what is behind the viewer in the space of the picture, which the
    // matrix isn't balanced for.
    const SkMatrix local = SkMatrix::Concat(
        stretch,
        SkMatrix::RectToRectOrIdentity(SkRect::Make(picture->bounds()), SkRect::Make(held)));
    sk_paint.setShader(picture->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, how, &local));
    canvas.drawRect(to_sk(to), sk_paint);
    return;
  }

  // The strict constraint would keep Skia from reading smaller versions of the picture.
  canvas.drawImageRect(image.sk, to_sk(from), to_sk(to), how, &sk_paint,
                       SkCanvas::kFast_SrcRectConstraint);
}

bool invert(const Matrix& matrix, Matrix& inverse) {
  SkM44 inverted;
  if (!to_sk44(matrix).invert(&inverted)) return false;
  inverted.getColMajor(inverse.data());
  return true;
}

Matrix multiply(const Matrix& left, const Matrix& right) {
  Matrix product;
  (to_sk44(left) * to_sk44(right)).getColMajor(product.data());
  return product;
}

// Paths

std::unique_ptr<Path> new_path() { return std::make_unique<Path>(); }

std::unique_ptr<Path> path_from_svg(rust::Str data) {
  const std::optional<SkPath> path = SkParsePath::FromSVGString(std::string(data).c_str());
  return path ? std::make_unique<Path>(*path) : nullptr;
}

bool Outline::is_rect(Rect& rect) const {
  SkRect bounds;
  if (!sk.isRect(&bounds) || sk.isInverseFillType()) return false;
  rect = {bounds.fLeft, bounds.fTop, bounds.fRight, bounds.fBottom};
  return true;
}

const std::shared_ptr<Outline>& Path::outline() const {
  if (!cached) cached = std::make_shared<Outline>(Outline{sk.snapshot()});
  return cached;
}

Rect Path::bounds() const {
  const SkRect bounds = drawn().computeTightBounds();
  return {bounds.fLeft, bounds.fTop, bounds.fRight, bounds.fBottom};
}

std::unique_ptr<Path> Path::stroked(const Stroke& stroke, const Matrix& matrix) const {
  SkPaint paint;
  set_stroke(paint, stroke);
  SkPathBuilder outline;
  skpathutils::FillPathWithPaint(drawn(), paint, &outline, nullptr, to_sk33(matrix));
  return std::make_unique<Path>(outline.detach());
}

std::unique_ptr<Path> Path::emboldened(float width) const {
  SkPaint paint;
  paint.setStyle(SkPaint::kStrokeAndFill_Style);
  paint.setStrokeWidth(width);
  return std::make_unique<Path>(skpathutils::FillPathWithPaint(drawn(), paint));
}

void Path::set_fill_rule(FillRule rule) { change().setFillType(static_cast<SkPathFillType>(rule)); }

void Path::add_arc(const Ellipse& ellipse, float start, float sweep) {
  const SkPoint center = to_sk(ellipse.center);
  const SkRect oval = SkRect::MakeLTRB(center.fX - ellipse.radii.x, center.fY - ellipse.radii.y,
                                       center.fX + ellipse.radii.x, center.fY + ellipse.radii.y);
  SkPathBuilder arc;
  // Skia draws nothing for a whole turn at once.
  if (std::abs(sweep) >= 360) {
    arc.arcTo(oval, start, std::copysign(180, sweep), false);
    arc.arcTo(oval, start + 180, std::copysign(180, sweep), false);
  } else {
    arc.arcTo(oval, start, sweep, false);
  }
  const SkMatrix turned = SkMatrix::RotateDeg(ellipse.rotation, center);
  change().addPath(arc.detach(), turned, SkPath::kExtend_AddPathMode);
}

void Path::add_rect(const Rect& rect) { change().addRect(to_sk(rect)); }

void Path::add_rounded_rect(const Rect& rect, const std::array<Point, 4>& radii, bool clockwise) {
  const SkVector sk_radii[] = {to_sk(radii[0]), to_sk(radii[1]), to_sk(radii[2]), to_sk(radii[3])};
  auto direction = clockwise ? SkPathDirection::kCW : SkPathDirection::kCCW;
  // 0 is where the top edge starts, after its left corner.
  change().addRRect(SkRRect::MakeRectRadii(to_sk(rect), sk_radii), direction, 0);
}

void Path::add_path(const Path& other, const Matrix& matrix) {
  change().addPath(other.drawn(), to_sk33(matrix));
}

void Path::transform(const Matrix& matrix) { change().transform(to_sk33(matrix)); }

// Shaders

std::shared_ptr<Shader> linear_gradient(Point start, Point end, rust::Slice<const ColorStop> stops,
                                        Spread spread, bool premultiplied, const Matrix& matrix) {
  const SkPoint line[] = {to_sk(start), to_sk(end)};
  const SkMatrix local = to_sk33(matrix);
  const Gradient colors(stops, spread, premultiplied);
  return shared<Shader>(SkShaders::LinearGradient(line, colors.gradient(), &local));
}

std::shared_ptr<Shader> radial_gradient(Point start, float start_radius, Point end,
                                        float end_radius, rust::Slice<const ColorStop> stops,
                                        Spread spread, bool premultiplied, const Matrix& matrix) {
  const SkMatrix local = to_sk33(matrix);
  const Gradient colors(stops, spread, premultiplied);
  return shared<Shader>(SkShaders::TwoPointConicalGradient(to_sk(start), start_radius, to_sk(end),
                                                           end_radius, colors.gradient(), &local));
}

std::shared_ptr<Shader> conic_gradient(Point center, float start, float end,
                                       rust::Slice<const ColorStop> stops, Spread spread,
                                       bool premultiplied, const Matrix& matrix) {
  const SkMatrix local = to_sk33(matrix);
  const Gradient colors(stops, spread, premultiplied);
  return shared<Shader>(
      SkShaders::SweepGradient(to_sk(center), start, end, colors.gradient(), &local));
}

std::shared_ptr<Shader> image_shader(const Image& image, Spread across, Spread down,
                                     Sampling sampling, const Matrix& matrix) {
  const SkMatrix local = to_sk33(matrix);
  const std::shared_ptr<Shader> shader =
      shared<Shader>(image.sk->makeShader(to_sk(across), to_sk(down), to_sk(sampling), &local));
  if (shader) {
    shader->reads = true;
    shader->source = image.id();
    shader->source_bytes = image.sk->imageInfo().computeMinByteSize();
  }
  return shader;
}

std::shared_ptr<Shader> picture_shader(const Picture& picture, const Rect& tile,
                                       const Matrix& matrix) {
  const SkMatrix local = to_sk33(matrix);
  const SkRect sk_tile = to_sk(tile);
  const std::shared_ptr<Shader> shader = shared<Shader>(picture.sk->makeShader(
      SkTileMode::kRepeat, SkTileMode::kRepeat, SkFilterMode::kLinear, &local, &sk_tile));
  if (shader) shader->reads = true;
  return shader;
}

std::shared_ptr<Shader> noise(bool fractal, Point frequency, int octaves, float seed, Point tile) {
  const SkISize size = SkISize::Make(SkScalarRoundToInt(tile.x), SkScalarRoundToInt(tile.y));
  const auto make = fractal ? SkShaders::MakeFractalNoise : SkShaders::MakeTurbulence;
  return shared<Shader>(
      make(frequency.x, frequency.y, octaves, seed, size.isEmpty() ? nullptr : &size));
}

// Filters

std::shared_ptr<Filter> blur(float x, float y, Spread edge, Input input) {
  return shared<Filter>(SkImageFilters::Blur(x, y, to_sk(edge), to_sk(input)));
}

std::shared_ptr<Filter> color_matrix(const std::array<float, 20>& matrix, Input input) {
  return color_filter(SkColorFilters::Matrix(matrix.data()), input);
}

std::shared_ptr<Filter> color_tables(const std::array<std::array<uint8_t, 256>, 4>& tables,
                                     Input input) {
  return color_filter(SkColorFilters::TableARGB(tables[0].data(), tables[1].data(),
                                                tables[2].data(), tables[3].data()),
                      input);
}

std::shared_ptr<Filter> to_linear(Input input) {
  return color_filter(SkColorFilters::SRGBToLinearGamma(), input);
}

std::shared_ptr<Filter> from_linear(Input input) {
  return color_filter(SkColorFilters::LinearToSRGBGamma(), input);
}

std::shared_ptr<Filter> drop_shadow(Point offset, Point blur, Color color, bool shadow_only,
                                    Input input) {
  const auto make = shadow_only ? static_cast<ShadowFilter*>(SkImageFilters::DropShadowOnly)
                                : static_cast<ShadowFilter*>(SkImageFilters::DropShadow);
  return shared<Filter>(
      make(offset.x, offset.y, blur.x, blur.y, to_sk(color), nullptr, to_sk(input), {}));
}

std::shared_ptr<Filter> blend(BlendMode mode, Input below, Input above) {
  return shared<Filter>(
      SkImageFilters::Blend(static_cast<SkBlendMode>(mode), to_sk(below), to_sk(above)));
}

std::shared_ptr<Filter> arithmetic(const std::array<float, 4>& k, Input below, Input above) {
  return shared<Filter>(
      SkImageFilters::Arithmetic(k[0], k[1], k[2], k[3], true, to_sk(below), to_sk(above)));
}

std::shared_ptr<Filter> displace(std::array<int, 2> channels, float scale, Input by, Input input) {
  return shared<Filter>(SkImageFilters::DisplacementMap(static_cast<SkColorChannel>(channels[0]),
                                                        static_cast<SkColorChannel>(channels[1]),
                                                        scale, to_sk(by), to_sk(input)));
}

std::shared_ptr<Filter> dilate(float x, float y, Input input) {
  return shared<Filter>(SkImageFilters::Dilate(x, y, to_sk(input)));
}

std::shared_ptr<Filter> erode(float x, float y, Input input) {
  return shared<Filter>(SkImageFilters::Erode(x, y, to_sk(input)));
}

std::shared_ptr<Filter> shift(Point by, Input input) {
  return shared<Filter>(SkImageFilters::Offset(by.x, by.y, to_sk(input)));
}

std::shared_ptr<Filter> convolve(const Kernel& kernel, const Rect& area, Input input) {
  return shared<Filter>(SkImageFilters::MatrixConvolution(
      {kernel.columns, kernel.rows}, kernel.weights.data(), kernel.gain, kernel.bias,
      {kernel.target_column, kernel.target_row}, to_sk(kernel.edge), kernel.alpha_too,
      to_sk(input), to_sk(area)));
}

std::shared_ptr<Filter> light(const Lighting& light, Input input) {
  const SkPoint3 from = {light.from[0], light.from[1], light.from[2]};
  const SkPoint3 to = {light.to[0], light.to[1], light.to[2]};
  const SkColor color = to_sk(light.color).toSkColor();
  const float height = light.height, strength = light.reflectance, shine = light.shininess;
  const bool specular = shine > 0;

  switch (light.kind) {
    case LightKind::Distant:
      return shared<Filter>(specular ? SkImageFilters::DistantLitSpecular(
                                           from, color, height, strength, shine, to_sk(input))
                                     : SkImageFilters::DistantLitDiffuse(from, color, height,
                                                                         strength, to_sk(input)));
    case LightKind::Point:
      return shared<Filter>(
          specular
              ? SkImageFilters::PointLitSpecular(from, color, height, strength, shine, to_sk(input))
              : SkImageFilters::PointLitDiffuse(from, color, height, strength, to_sk(input)));
    default:
      return shared<Filter>(
          specular ? SkImageFilters::SpotLitSpecular(from, to, light.focus, light.cone, color,
                                                     height, strength, shine, to_sk(input))
                   : SkImageFilters::SpotLitDiffuse(from, to, light.focus, light.cone, color,
                                                    height, strength, to_sk(input)));
  }
}

std::shared_ptr<Filter> tile(const Rect& from, const Rect& to, Input input) {
  return shared<Filter>(SkImageFilters::Tile(to_sk(from), to_sk(to), to_sk(input)));
}

std::shared_ptr<Filter> crop(const Rect& to, Spread edge, Input input) {
  return shared<Filter>(
      SkImageFilters::Crop(to_sk(to), to_sk(edge), to_sk(input)));
}

std::shared_ptr<Filter> shader_filter(const Shader& shader) {
  return shared<Filter>(SkImageFilters::Shader(shader.sk));
}

std::shared_ptr<Filter> picture_filter(const Picture& picture) {
  return shared<Filter>(SkImageFilters::Picture(picture.sk));
}

// Images

std::shared_ptr<Image> decode(rust::Slice<const uint8_t> data) {
  const SkCodecs::Decoder decoders[] = {SkPngDecoder::Decoder(), SkJpegDecoder::Decoder(),
                                        SkWebpDecoder::Decoder()};
  const std::unique_ptr<SkCodec> codec =
      SkCodec::MakeFromData(SkData::MakeWithoutCopy(data.data(), data.size()), decoders);
  if (!codec) return nullptr;

  // `getImage` turns the picture, and wants to know its size after that.
  SkISize size = codec->dimensions();
  if (SkEncodedOriginSwapsWidthHeight(codec->getOrigin())) size = {size.height(), size.width()};
  auto [image, result] = codec->getImage(rgba(size.width(), size.height(), kPremul_SkAlphaType));
  if (!image || result != SkCodec::kSuccess) return nullptr;

  // Where nothing shines through, as in a photo, Skia needn't blend. Not what the file says of
  // itself: one that is cut short still has a picture, which is transparent from there on.
  if (SkPixmap pixels; image->peekPixels(&pixels) && pixels.computeIsOpaque()) {
    pixels.reset(pixels.info().makeAlphaType(kOpaque_SkAlphaType), pixels.addr(),
                 pixels.rowBytes());
    const auto release = [](const void*, void* image) { static_cast<SkImage*>(image)->unref(); };
    image = SkImages::RasterFromPixmap(pixels, release, image.release());
  }
  return shared<Image>(image->withDefaultMipmaps());
}

std::shared_ptr<Image> image_from_pixels(const Pixels& pixels, bool premultiplied) {
  const SkAlphaType alpha = premultiplied ? kPremul_SkAlphaType : kUnpremul_SkAlphaType;
  return shared<Image>(SkImages::RasterFromPixmapCopy(pixmap(pixels, alpha)));
}

sk_sp<SkImage> Findings::smaller(const SkImage& image, SkISize size) {
  std::lock_guard lock(scaling);
  for (const sk_sp<SkImage>& version : scaled) {
    if (version->dimensions() == size) return version;
  }
  sk_sp<SkImage> version =
      image.makeScaled(image.imageInfo().makeDimensions(size), to_sk(Sampling::Smooth));
  if (version) scaled.push_back(version);
  return version;
}

namespace {

// How wide and high the squares are that `Findings` looks for holes in.
constexpr int kSquare = 32;

}  // namespace

void Findings::look_for_holes(const SkImage& image) {
  SkPixmap pixels;
  if (!image.peekPixels(&pixels)) return;
  squares = {(pixels.width() + kSquare - 1) / kSquare, (pixels.height() + kSquare - 1) / kSquare};
  const size_t across = squares.width() + 1;
  holes.resize(across * (squares.height() + 1));

  std::vector<uint32_t> together(squares.width());
  for (int down = 0; down < squares.height(); down++) {
    together.assign(squares.width(), ~0u);
    const int bottom = std::min(pixels.height(), (down + 1) * kSquare);
    for (int y = down * kSquare; y < bottom; y++) {
      const uint32_t* row = pixels.addr32(0, y);
      for (int x = 0; x < squares.width(); x++) {
        const int end = std::min(pixels.width(), (x + 1) * kSquare);
        for (int i = x * kSquare; i < end; i++) together[x] &= row[i];
      }
    }
    uint32_t in_row = 0;
    for (int x = 0; x < squares.width(); x++) {
      // RGBA has its alpha last, and no byte of it goes before the lowest one.
      in_row += together[x] >> 24 != 255;
      holes[(down + 1) * across + x + 1] = holes[down * across + x + 1] + in_row;
    }
  }
}

bool Findings::is_opaque(const SkImage& image, const SkRect& area) {
  std::call_once(looked, [&] { look_for_holes(image); });
  SkRect inside = SkRect::Make(image.bounds());
  if (holes.empty() || !inside.intersect(area)) return false;

  const int left = int(inside.fLeft) / kSquare, top = int(inside.fTop) / kSquare;
  const int right = std::min(int(inside.fRight) / kSquare + 1, squares.width());
  const int bottom = std::min(int(inside.fBottom) / kSquare + 1, squares.height());
  const auto before = [&](int x, int y) { return holes[size_t(squares.width() + 1) * y + x]; };
  return before(right, bottom) - before(left, bottom) - before(right, top) + before(left, top) == 0;
}

bool Image::is_opaque(const Rect& area) const { return findings->is_opaque(*sk, to_sk(area)); }

rust::Slice<const uint8_t> Image::premultiplied() const {
  SkPixmap pixels;
  // The rows are next to each other, as `rgba` images are made.
  if (!sk->peekPixels(&pixels) || pixels.rowBytes() != pixels.info().minRowBytes()) return {};
  return {static_cast<const uint8_t*>(pixels.addr()), pixels.computeByteSize()};
}

rust::Vec<uint8_t> Image::jpeg(int quality) const {
  SkPixmap pixels;
  SkJpegEncoder::Options options;
  options.fQuality = quality;
  SkDynamicMemoryWStream stream;
  rust::Vec<uint8_t> file;
  if (sk->peekPixels(&pixels) && SkJpegEncoder::Encode(&stream, pixels, options)) {
    const sk_sp<SkData> data = stream.detachAsData();
    file.reserve(data->size());
    std::copy_n(data->bytes(), data->size(), std::back_inserter(file));
  }
  return file;
}

}  // namespace effing
