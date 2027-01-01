// The accounts of camera and shapes of bicho3d.js. No WebGL and no page here.

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

/** Where the lantern comes from: the same direction used to sculpt the shadows. */
export const LIGHT: Vec3 = [-0.512, 0.729, 0.453];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const result = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let l = 0; l < 4; l++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += (a[k * 4 + l] as number) * (b[c * 4 + k] as number);
      }
      result[c * 4 + l] = sum;
    }
  }
  return result;
}

export function perspective(field: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(field / 2);
  const depth = (far + near) / (near - far);
  const shift = (2 * far * near) / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, depth, -1, 0, 0, shift, 0]);
}

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function lookAt(from: Vec3, to: Vec3): Mat4 {
  const z = unit(subtract(from, to));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([
    ...[x[0], y[0], z[0], 0],
    ...[x[1], y[1], z[1], 0],
    ...[x[2], y[2], z[2], 0],
    ...[-dot(x, from), -dot(y, from), -dot(z, from), 1],
  ]);
}

/** Puts a model on the floor at (x, z), turned and scaled. */
export function placement(x: number, z: number, turn: number, size: number, y = 0): Mat4 {
  const c = Math.cos(turn) * size;
  const s = Math.sin(turn) * size;
  return new Float32Array([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

/** "#rrggbb" to three numbers from 0 to 1. */
export const rgb = (hex: string): Vec3 =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as Vec3;

export const clamp = (x: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, x));

export function sphere(rows = 22, columns = 32): { p: Float32Array; t: Uint16Array } {
  const points: number[] = [];
  const triangles: number[] = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const a = (Math.PI * i) / rows;
      const b = (2 * Math.PI * j) / columns;
      points.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j;
      const b = a + columns + 1;
      triangles.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { p: new Float32Array(points), t: new Uint16Array(triangles) };
}

/** The coin: a disc of radius 1 with its rim; m holds the normals. */
export function disc(
  height: number,
  sides = 64,
): { p: Float32Array; m: Float32Array; t: Uint16Array } {
  const points: number[] = [];
  const normals: number[] = [];
  const triangles: number[] = [];
  const put = (x: number, y: number, z: number, a: number, b: number, c: number) => {
    points.push(x, y, z);
    normals.push(a, b, c);
    return points.length / 3 - 1;
  };
  const middle = put(0, height, 0, 0, 1, 0);
  for (let i = 0; i <= sides; i++) {
    const a = (2 * Math.PI * i) / sides;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = put(c, height, s, 0, 1, 0);
    put(c, height, s, c, 0, s);
    put(c, 0, s, c, 0, s);
    if (i < sides) {
      triangles.push(middle, k + 3, k, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }
  return {
    p: new Float32Array(points),
    m: new Float32Array(normals),
    t: new Uint16Array(triangles),
  };
}
