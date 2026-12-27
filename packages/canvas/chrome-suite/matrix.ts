/** 4x4 matrices in `DOMMatrix` order, for the 3D fixtures. */
type Matrix = number[];

const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Each matrix applied to what the ones after it give, as in CSS. */
export function transform(...matrices: Matrix[]): Matrix {
  return matrices.reduce(
    (a, b) =>
      IDENTITY.map((_, i) => {
        const column = i - (i % 4);
        let sum = 0;
        for (let k = 0; k < 4; k++) sum += a[k * 4 + (i % 4)]! * b[column + k]!;
        return sum;
      }),
    IDENTITY,
  );
}

const withEntries = (entries: Record<number, number>): Matrix =>
  IDENTITY.map((value, i) => entries[i] ?? value);

export const translate = (x: number, y: number, z = 0) =>
  withEntries({ 12: x, 13: y, 14: z });

export const scale = (x: number, y = x) => withEntries({ 0: x, 5: y });

export const perspective = (distance: number) =>
  withEntries({ 11: -1 / distance });

const turn = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return { c: Math.cos(angle), s: Math.sin(angle) };
};

export function rotateX(degrees: number) {
  const { c, s } = turn(degrees);
  return withEntries({ 5: c, 6: s, 9: -s, 10: c });
}

export function rotateY(degrees: number) {
  const { c, s } = turn(degrees);
  return withEntries({ 0: c, 2: -s, 8: s, 10: c });
}

export function rotateZ(degrees: number) {
  const { c, s } = turn(degrees);
  return withEntries({ 0: c, 1: s, 4: -s, 5: c });
}
