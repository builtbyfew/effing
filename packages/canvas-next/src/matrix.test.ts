import { describe, expect, it } from "vitest";
import { DOMMatrix } from "./matrix.ts";

function expectClose(matrix: DOMMatrix, numbers: number[]) {
  const actual = Array.from(matrix.toFloat64Array());
  actual.forEach((n, i) => expect(n).toBeCloseTo(numbers[i]!, 10));
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

describe("DOMMatrix", () => {
  it("is the identity, unless it gets 6 or 16 numbers", () => {
    expect(new DOMMatrix().isIdentity).toBe(true);
    const flat = new DOMMatrix([1, 2, 3, 4, 5, 6]);
    expect(flat).toMatchObject({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 });
    expect(new DOMMatrix(flat.toFloat64Array())).toEqual(flat);
    expect(() => new DOMMatrix([1, 2, 3])).toThrow("6 or 16 numbers, not 3");
  });

  it("applies a change before what is there already", () => {
    const { x, y } = new DOMMatrix()
      .translate(100, 0)
      .scale(2)
      .transformPoint({ x: 10, y: 5 });
    expect([x, y]).toEqual([120, 10]);
  });

  it("only changes itself in methods that end in Self", () => {
    const matrix = new DOMMatrix();
    matrix.translate(10, 10);
    expect(matrix.isIdentity).toBe(true);
    matrix.translateSelf(10, 10);
    expect(matrix.e).toBe(10);
  });

  it("scales around a point", () => {
    const matrix = new DOMMatrix().scale(3, 3, 1, 50, 50);
    expect(matrix.transformPoint({ x: 50, y: 50 })).toMatchObject({
      x: 50,
      y: 50,
    });
  });

  it("turns clockwise on the canvas with one angle", () => {
    const { x, y } = new DOMMatrix().rotate(90).transformPoint({ x: 1 });
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });

  it("turns around x first, then y, then z", () => {
    const together = new DOMMatrix().rotate(10, 20, 30);
    const apart = new DOMMatrix()
      .rotateAxisAngle(0, 0, 1, 30)
      .rotateAxisAngle(0, 1, 0, 20)
      .rotateAxisAngle(1, 0, 0, 10);
    expectClose(together, Array.from(apart.toFloat64Array()));
  });

  it("is only 2D while it stays on the canvas", () => {
    expect(new DOMMatrix().rotate(45).skewX(10).is2D).toBe(true);
    expect(new DOMMatrix().rotate(0, 45).is2D).toBe(false);
  });

  it("undoes itself", () => {
    const matrix = new DOMMatrix().translate(5, 6, 7).rotate(10, 20, 30);
    matrix.m34 = -1 / 800;
    expectClose(matrix.multiply(matrix.inverse()), IDENTITY);
  });

  it("is NaN when nothing undoes it", () => {
    expect(new DOMMatrix().scale(0).inverse().m11).toBeNaN();
  });

  it("reads as CSS", () => {
    expect(String(new DOMMatrix().translate(1, 2))).toBe(
      "matrix(1, 0, 0, 1, 1, 2)",
    );
    expect(String(new DOMMatrix().translate(1, 2, 3))).toBe(
      "matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1)",
    );
  });
});
