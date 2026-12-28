import type { MatrixInit } from "@effing/canvas-native";

/** A point, in 3D or, with `z` and `w` left out, on the canvas. */
export class DOMPoint {
  constructor(
    public x = 0,
    public y = 0,
    public z = 0,
    public w = 1,
  ) {}
}

/**
 * A 4x4 matrix, as in a browser: `new DOMMatrix().rotate(0, 30)` turns the
 * canvas around its y axis, and an `m34` of -1 / 800 has it seen from 800
 * pixels away.
 *
 * Its numbers go column by column. A method gives a new matrix, but for those
 * that end in `Self`, and applies its change before what is there already.
 */
export class DOMMatrix implements MatrixInit {
  m11 = 1;
  m12 = 0;
  m13 = 0;
  m14 = 0;
  m21 = 0;
  m22 = 1;
  m23 = 0;
  m24 = 0;
  m31 = 0;
  m32 = 0;
  m33 = 1;
  m34 = 0;
  m41 = 0;
  m42 = 0;
  m43 = 0;
  m44 = 1;

  /** From nothing, the 6 numbers of a flat matrix or all 16. */
  constructor(numbers?: ArrayLike<number>) {
    if (!numbers) return;
    if (typeof numbers === "string") {
      throw new Error(`A matrix is made of numbers, not of CSS: ${numbers}`);
    }
    if (numbers.length === 6) {
      const [a, b, c, d, e, f] = Array.from(numbers);
      this.#set([a!, b!, 0, 0, c!, d!, 0, 0, 0, 0, 1, 0, e!, f!, 0, 1]);
    } else if (numbers.length === 16) {
      this.#set(numbers);
    } else {
      throw new Error(`A matrix has 6 or 16 numbers, not ${numbers.length}`);
    }
  }

  static fromMatrix(matrix: MatrixInit): DOMMatrix {
    return new DOMMatrix(numbersOf(matrix));
  }

  get a() {
    return this.m11;
  }
  set a(value) {
    this.m11 = value;
  }
  get b() {
    return this.m12;
  }
  set b(value) {
    this.m12 = value;
  }
  get c() {
    return this.m21;
  }
  set c(value) {
    this.m21 = value;
  }
  get d() {
    return this.m22;
  }
  set d(value) {
    this.m22 = value;
  }
  get e() {
    return this.m41;
  }
  set e(value) {
    this.m41 = value;
  }
  get f() {
    return this.m42;
  }
  set f(value) {
    this.m42 = value;
  }

  /** Whether it stays on the flat canvas. */
  get is2D(): boolean {
    const { m13, m14, m23, m24, m31, m32, m33, m34, m43, m44 } = this;
    const zeros = [m13, m14, m23, m24, m31, m32, m34, m43];
    return zeros.every((n) => n === 0) && m33 === 1 && m44 === 1;
  }

  get isIdentity(): boolean {
    return numbersOf(this).every((n, i) => n === (i % 5 === 0 ? 1 : 0));
  }

  multiply(other: MatrixInit): DOMMatrix {
    return DOMMatrix.fromMatrix(this).multiplySelf(other);
  }

  translate(x = 0, y = 0, z = 0): DOMMatrix {
    return DOMMatrix.fromMatrix(this).translateSelf(x, y, z);
  }

  /** Scales around a point. `y` is `x` when it is left out. */
  scale(x = 1, y = x, z = 1, originX = 0, originY = 0, originZ = 0): DOMMatrix {
    const copy = DOMMatrix.fromMatrix(this);
    return copy.scaleSelf(x, y, z, originX, originY, originZ);
  }

  /** Turns around the x, y and z axis, in degrees. One angle is around z. */
  rotate(x = 0, y?: number, z?: number): DOMMatrix {
    return DOMMatrix.fromMatrix(this).rotateSelf(x, y, z);
  }

  /** Turns around an axis of its own, in degrees. */
  rotateAxisAngle(x = 0, y = 0, z = 0, angle = 0): DOMMatrix {
    return DOMMatrix.fromMatrix(this).rotateAxisAngleSelf(x, y, z, angle);
  }

  /** Slants, by degrees. */
  skewX(angle = 0): DOMMatrix {
    return DOMMatrix.fromMatrix(this).skewXSelf(angle);
  }

  skewY(angle = 0): DOMMatrix {
    return DOMMatrix.fromMatrix(this).skewYSelf(angle);
  }

  flipX(): DOMMatrix {
    return this.scale(-1, 1);
  }

  flipY(): DOMMatrix {
    return this.scale(1, -1);
  }

  /** What undoes it; all `NaN` when nothing does. */
  inverse(): DOMMatrix {
    return DOMMatrix.fromMatrix(this).invertSelf();
  }

  multiplySelf(other: MatrixInit): this {
    return this.#set(product(numbersOf(this), numbersOf(other)));
  }

  preMultiplySelf(other: MatrixInit): this {
    return this.#set(product(numbersOf(other), numbersOf(this)));
  }

  translateSelf(x = 0, y = 0, z = 0): this {
    return this.#apply([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  }

  scaleSelf(x = 1, y = x, z = 1, originX = 0, originY = 0, originZ = 0): this {
    return this.translateSelf(originX, originY, originZ)
      .#apply([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1])
      .translateSelf(-originX, -originY, -originZ);
  }

  rotateSelf(x = 0, y?: number, z?: number): this {
    if (y === undefined && z === undefined) [x, z] = [0, x];
    return this.rotateAxisAngleSelf(0, 0, 1, z)
      .rotateAxisAngleSelf(0, 1, 0, y)
      .rotateAxisAngleSelf(1, 0, 0, x);
  }

  rotateAxisAngleSelf(x = 0, y = 0, z = 0, angle = 0): this {
    const length = Math.hypot(x, y, z);
    if (length === 0) return this;
    const [u, v, w] = [x / length, y / length, z / length];
    const cos = Math.cos(radians(angle));
    const sin = Math.sin(radians(angle));
    const rest = 1 - cos;
    return this.#apply(
      // prettier-ignore
      [
        cos + u * u * rest, u * v * rest + w * sin, u * w * rest - v * sin, 0,
        u * v * rest - w * sin, cos + v * v * rest, v * w * rest + u * sin, 0,
        u * w * rest + v * sin, v * w * rest - u * sin, cos + w * w * rest, 0,
        0, 0, 0, 1,
      ],
    );
  }

  skewXSelf(angle = 0): this {
    const slant = Math.tan(radians(angle));
    return this.#apply([1, 0, 0, 0, slant, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  skewYSelf(angle = 0): this {
    const slant = Math.tan(radians(angle));
    return this.#apply([1, slant, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  invertSelf(): this {
    return this.#set(inverse(numbersOf(this)));
  }

  transformPoint({
    x = 0,
    y = 0,
    z = 0,
    w = 1,
  }: Partial<DOMPoint> = {}): DOMPoint {
    const m = numbersOf(this);
    const at = (row: number) =>
      m[row]! * x + m[row + 4]! * y + m[row + 8]! * z + m[row + 12]! * w;
    return new DOMPoint(at(0), at(1), at(2), at(3));
  }

  toFloat32Array(): Float32Array {
    return new Float32Array(numbersOf(this));
  }

  toFloat64Array(): Float64Array {
    return new Float64Array(numbersOf(this));
  }

  /** As CSS. */
  toString(): string {
    const { a, b, c, d, e, f } = this;
    return this.is2D
      ? `matrix(${[a, b, c, d, e, f].join(", ")})`
      : `matrix3d(${numbersOf(this).join(", ")})`;
  }

  #apply(numbers: number[]): this {
    return this.#set(product(numbersOf(this), numbers));
  }

  #set(numbers: ArrayLike<number>): this {
    NAMES.forEach((name, i) => (this[name] = numbers[i]!));
    return this;
  }
}

const NAMES = [1, 2, 3, 4].flatMap((column) =>
  [1, 2, 3, 4].map(
    (row) => `m${column}${row}` as `m${1 | 2 | 3 | 4}${1 | 2 | 3 | 4}`,
  ),
);

/** All 16, where those of a flat matrix can also go by one letter. */
function numbersOf(matrix: MatrixInit): number[] {
  const { a = 1, b = 0, c = 0, d = 1, e = 0, f = 0 } = matrix;
  const { m11 = a, m12 = b, m13 = 0, m14 = 0 } = matrix;
  const { m21 = c, m22 = d, m23 = 0, m24 = 0 } = matrix;
  const { m31 = 0, m32 = 0, m33 = 1, m34 = 0 } = matrix;
  const { m41 = e, m42 = f, m43 = 0, m44 = 1 } = matrix;
  // prettier-ignore
  return [
    m11, m12, m13, m14, m21, m22, m23, m24,
    m31, m32, m33, m34, m41, m42, m43, m44,
  ];
}

/** The matrix that does what `right` does, and then what `left` does. */
function product(left: number[], right: number[]): number[] {
  return right.map((_, i) => {
    const [column, row] = [i - (i % 4), i % 4];
    return [0, 1, 2, 3].reduce(
      (sum, k) => sum + left[4 * k + row]! * right[column + k]!,
      0,
    );
  });
}

/** By elimination, on the matrix with an identity beside it. */
function inverse(numbers: number[]): number[] {
  const size = [0, 1, 2, 3];
  const rows = size.map((row) => [
    ...size.map((column) => numbers[4 * column + row]!),
    ...size.map((column) => (column === row ? 1 : 0)),
  ]);

  for (const i of size) {
    const largest = size
      .slice(i)
      .reduce((a, b) =>
        Math.abs(rows[b]![i]!) > Math.abs(rows[a]![i]!) ? b : a,
      );
    [rows[i], rows[largest]] = [rows[largest]!, rows[i]!];
    const pivot = rows[i]!.map((n) => n / rows[i]![i]!);
    rows[i] = pivot;
    for (const other of size.filter((row) => row !== i)) {
      const factor = rows[other]![i]!;
      rows[other] = rows[other]!.map((n, k) => n - factor * pivot[k]!);
    }
  }
  const result = size.flatMap((column) =>
    size.map((row) => rows[row]![4 + column]!),
  );
  return result.every(Number.isFinite) ? result : result.map(() => NaN);
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
