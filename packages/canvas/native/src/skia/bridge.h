// The C++ half of the bridge to Skia: see bridge.rs, which declares and describes it.
#pragma once

#include <array>
#include <memory>
#include <mutex>
#include <vector>

#include "include/core/SkCanvas.h"
#include "include/core/SkImage.h"
#include "include/core/SkImageFilter.h"
#include "include/core/SkPathBuilder.h"
#include "include/core/SkPicture.h"
#include "include/core/SkPictureRecorder.h"
#include "include/core/SkShader.h"
#include "include/core/SkSurface.h"
#include "rust/cxx.h"

namespace effing {

using Matrix = std::array<float, 16>;
using Canvas = SkCanvas;

struct Color;
struct ColorStop;
struct Ellipse;
struct Kernel;
struct Layer;
struct Lighting;
struct Paint;
struct Pixels;
struct Point;
struct Rect;
struct Stroke;
enum class BlendMode : int32_t;
enum class FillRule : int32_t;
enum class Sampling : int32_t;
enum class Spread : int32_t;

struct Shader {
  sk_sp<SkShader> sk;
  // Whether it reads the pixels of something.
  bool reads = false;
  // The image that it reads, and how large that is.
  uint32_t source = 0;
  size_t source_bytes = 0;

  bool is_opaque() const { return sk->isOpaque(); }
  bool reads_pixels() const { return reads; }
  uint32_t image_id() const { return source; }
  size_t image_bytes() const { return source_bytes; }
};

struct Filter {
  sk_sp<SkImageFilter> sk;
};

struct Picture {
  sk_sp<SkPicture> sk;
};

// What was found out about a picture, to find it out only once. Any thread can ask.
class Findings {
 public:
  // Of half the size, or a quarter and so on.
  sk_sp<SkImage> smaller(const SkImage& image, SkISize size);
  // Whether all of an image is opaque in an area.
  bool is_opaque(const SkImage& image, const SkRect& area);

 private:
  void look_for_holes(const SkImage& image);

  std::mutex scaling;
  std::vector<sk_sp<SkImage>> scaled;

  std::once_flag looked;
  // How many squares of the picture, of those above and to the left of each corner, have a pixel
  // that isn't opaque.
  std::vector<uint32_t> holes;
  SkISize squares = {0, 0};
};

struct Image {
  sk_sp<SkImage> sk;
  std::shared_ptr<Findings> findings = std::make_shared<Findings>();
  // Whether it is a snapshot of what wasn't there yet at the last one.
  bool fresh = false;

  int width() const { return sk->width(); }
  int height() const { return sk->height(); }
  uint32_t id() const { return sk->uniqueID(); }
  bool is_fresh() const { return fresh; }
  bool is_opaque(const Rect& area) const;
  rust::Slice<const uint8_t> premultiplied() const;
  rust::Vec<uint8_t> jpeg(int quality) const;
};

class Surface {
 public:
  explicit Surface(sk_sp<SkSurface> surface);

  int width() const { return sk->width(); }
  int height() const { return sk->height(); }
  Canvas& canvas() { return *sk->getCanvas(); }
  std::shared_ptr<Image> snapshot() const;
  void read(int x, int y, Pixels& pixels);
  void write(int x, int y, const Pixels& pixels);
  rust::Slice<uint8_t> pixels();

 private:
  sk_sp<SkSurface> sk;
  // Of the last snapshot, for the next one when nothing has changed in between.
  mutable uint32_t known = 0;
  mutable std::shared_ptr<Findings> findings;
};

class Recorder {
 public:
  explicit Recorder(const Rect& area);

  Canvas& recording() { return *sk.getRecordingCanvas(); }
  std::shared_ptr<Picture> finish();

 private:
  SkPictureRecorder sk;
};

// A path that never changes again.
struct Outline {
  SkPath sk;

  bool is_rect(Rect& rect) const;
  size_t bytes() const { return sk.approximateBytesUsed(); }
};

// A path under construction, which can be drawn at any time.
class Path {
 public:
  Path() = default;
  explicit Path(const SkPath& path) : sk(path) {}

  // What Skia draws, made again only after the path has changed.
  const std::shared_ptr<Outline>& outline() const;
  const SkPath& drawn() const { return outline()->sk; }

  std::unique_ptr<Path> copy() const { return std::make_unique<Path>(*this); }
  bool is_empty() const { return sk.isEmpty(); }
  Rect bounds() const;
  bool contains(float x, float y) const { return drawn().contains(x, y); }
  std::unique_ptr<Path> stroked(const Stroke& stroke, const Matrix& matrix) const;
  std::unique_ptr<Path> emboldened(float width) const;

  void set_fill_rule(FillRule rule);
  void move_to(float x, float y) { change().moveTo(x, y); }
  void line_to(float x, float y) { change().lineTo(x, y); }
  void quad_to(float x1, float y1, float x, float y) { change().quadTo(x1, y1, x, y); }
  void cubic_to(float x1, float y1, float x2, float y2, float x, float y) {
    change().cubicTo(x1, y1, x2, y2, x, y);
  }
  void arc_to(float x1, float y1, float x2, float y2, float radius) {
    change().arcTo({x1, y1}, {x2, y2}, radius);
  }
  void add_arc(const Ellipse& ellipse, float start, float sweep);
  void add_rect(const Rect& rect);
  void add_rounded_rect(const Rect& rect, const std::array<Point, 4>& radii, bool clockwise);
  void add_path(const Path& other, const Matrix& matrix);
  void close() { change().close(); }
  void transform(const Matrix& matrix);

 private:
  SkPathBuilder& change() {
    cached.reset();
    return sk;
  }

  SkPathBuilder sk;
  mutable std::shared_ptr<Outline> cached;
};

void init();
std::unique_ptr<Surface> new_surface(int width, int height);
std::unique_ptr<Recorder> new_recorder(const Rect& area);

void save(Canvas& canvas);
void save_layer(Canvas& canvas, const Layer& layer);
void restore(Canvas& canvas);
void restore_all(Canvas& canvas);
Matrix matrix(const Canvas& canvas);
void set_matrix(Canvas& canvas, const Matrix& matrix);
void concat(Canvas& canvas, const Matrix& matrix);
void clip_path(Canvas& canvas, const Outline& path);
void clip_to_areas(Canvas& canvas, rust::Slice<const Rect> areas);
void clip_shader(Canvas& canvas, const Shader& shader, bool inside);
void clip_out_path(Canvas& canvas, const Outline& path);
void draw_path(Canvas& canvas, const Outline& path, const Paint& paint);
void draw_paint(Canvas& canvas, const Paint& paint);
void draw_image(Canvas& canvas, const Image& image, const Rect& from, const Rect& to,
                Sampling sampling, const Paint& paint);

bool invert(const Matrix& matrix, Matrix& inverse);
Matrix multiply(const Matrix& left, const Matrix& right);

std::unique_ptr<Path> new_path();
std::unique_ptr<Path> path_from_svg(rust::Str data);

std::shared_ptr<Shader> linear_gradient(Point start, Point end, rust::Slice<const ColorStop> stops,
                                        Spread spread, bool premultiplied, const Matrix& matrix);
std::shared_ptr<Shader> radial_gradient(Point start, float start_radius, Point end,
                                        float end_radius, rust::Slice<const ColorStop> stops,
                                        Spread spread, bool premultiplied, const Matrix& matrix);
std::shared_ptr<Shader> conic_gradient(Point center, float start, float end,
                                       rust::Slice<const ColorStop> stops, Spread spread,
                                       bool premultiplied, const Matrix& matrix);
std::shared_ptr<Shader> image_shader(const Image& image, Spread across, Spread down,
                                     Sampling sampling, const Matrix& matrix);
std::shared_ptr<Shader> picture_shader(const Picture& picture, const Rect& tile,
                                       const Matrix& matrix);

std::shared_ptr<Shader> noise(bool fractal, Point frequency, int octaves, float seed, Point tile);

using Input = const std::shared_ptr<Filter>&;
std::shared_ptr<Filter> blur(float x, float y, Spread edge, Input input);
std::shared_ptr<Filter> color_matrix(const std::array<float, 20>& matrix, Input input);
std::shared_ptr<Filter> color_tables(const std::array<std::array<uint8_t, 256>, 4>& tables,
                                     Input input);
std::shared_ptr<Filter> to_linear(Input input);
std::shared_ptr<Filter> from_linear(Input input);
std::shared_ptr<Filter> drop_shadow(Point offset, Point blur, Color color, bool shadow_only,
                                    Input input);
std::shared_ptr<Filter> blend(BlendMode mode, Input below, Input above);
std::shared_ptr<Filter> arithmetic(const std::array<float, 4>& k, Input below, Input above);
std::shared_ptr<Filter> displace(std::array<int, 2> channels, float scale, Input by, Input input);
std::shared_ptr<Filter> dilate(float x, float y, Input input);
std::shared_ptr<Filter> erode(float x, float y, Input input);
std::shared_ptr<Filter> shift(Point by, Input input);
std::shared_ptr<Filter> convolve(const Kernel& kernel, const Rect& area, Input input);
std::shared_ptr<Filter> light(const Lighting& lighting, Input input);
std::shared_ptr<Filter> tile(const Rect& from, const Rect& to, Input input);
std::shared_ptr<Filter> crop(const Rect& to, Spread edge, Input input);
std::shared_ptr<Filter> shader_filter(const Shader& shader);
std::shared_ptr<Filter> picture_filter(const Picture& picture);

std::shared_ptr<Image> decode(rust::Slice<const uint8_t> data);
std::shared_ptr<Image> image_from_pixels(const Pixels& pixels, bool premultiplied);

}  // namespace effing
