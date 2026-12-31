// The drawing sums of mata.js: leaves at three distances, the bromeliad and the peeking eyes,
// all made to the size of the screen. The order of the calls to the random numbers is part of the
// drawing: one call more, or out of order, changes the whole forest.
import { seededRandom } from '@/lib/seeded-random';

type Random = () => number;
type Point = [x: number, y: number, angle: number];

/** One <path>; the fields left out are attributes that mata.js does not write. */
export type ForestPath = {
  d: string;
  fill: string;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
};

/** One of the pairs of eyes among the leaves, one for each species in the album. */
export type Peeker = {
  x: number;
  y: number;
  width: number;
  blink: number;
  delay: number;
  color: string;
  rx: number;
  ry: number;
};

export type ForestScene = {
  /** Width, height and album count: the forest is drawn again only when this changes. */
  key: string;
  width: number;
  height: number;
  /** Size of the frog, relative to a 390x700 screen. */
  scale: number;
  far: ForestPath[];
  left: ForestPath[];
  right: ForestPath[];
  back: ForestPath[];
  front: ForestPath[];
  ground: ForestPath[];
  peekers: Peeker[];
};

const round = (v: number) => +v.toFixed(1);
const point = (x: number, y: number) => `${round(x)} ${round(y)}`;

// A curve that leaves (x, y) in the direction a, with length c, and keeps falling: fall is how
// many radians it bends up to the tip.
function stem(x: number, y: number, a: number, c: number, fall: number, n = 24): Point[] {
  const points: Point[] = [[x, y, a]];
  let px = x;
  let py = y;
  for (let i = 1; i <= n; i++) {
    const g = a + fall * (i / n) ** 1.5;
    px += (Math.cos(g) * c) / n;
    py += (Math.sin(g) * c) / n;
    points.push([px, py, g]);
  }
  return points;
}

// A ribbon around the curve, as wide as the function says (t from 0 to 1).
function ribbon(curve: Point[], widthAt: (t: number) => number): string {
  const one: string[] = [];
  const other: string[] = [];
  curve.forEach(([x, y, g], i) => {
    const w = widthAt(i / (curve.length - 1)) / 2;
    one.push(point(x + Math.sin(g) * w, y - Math.cos(g) * w));
    other.unshift(point(x - Math.sin(g) * w, y + Math.cos(g) * w));
  });
  return `M${one.join('L')}L${other.join('L')}Z`;
}

function at(curve: Point[], i: number): Point {
  const found = curve[i];
  if (!found) {
    throw new Error(`No point ${i} in the curve`);
  }
  return found;
}

// A bromeliad leaf: wide at the base, arched, ends in a point.
const tongue = (x: number, y: number, a: number, c: number, w: number, fall: number) =>
  ribbon(stem(x, y, a, c, fall), (t) => w * (t < 0.12 ? 0.78 + t * 1.8 : 1) * (1 - t ** 2.6) + 0.4);

// A palm: long leaflets on both sides, hanging.
function palm(x: number, y: number, a: number, c: number, fall: number, r: Random): string {
  const h = stem(x, y, a, c, fall, 40);
  let d = ribbon(h, (t) => c * 0.012 * (1.2 - t));
  const n = 26;
  for (let i = 0; i < n; i++) {
    const t = 0.12 + (0.86 * i) / (n - 1);
    const [px, py, g] = at(h, Math.round(t * 40));
    const length = c * 0.34 * Math.sin(Math.PI * (0.16 + t * 0.74)) * (0.88 + r() * 0.24);
    for (const side of [-1, 1]) {
      const open = (1.05 - t * 0.55) * side;
      const bend = 0.5 * side * (side * Math.cos(g) > 0 ? 1 : -0.6);
      const leaflet = stem(px, py, g + open, length, bend, 8);
      d += ribbon(
        leaflet,
        (u) => c * 0.021 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) + 0.3,
      );
    }
  }
  return d;
}

// A fern: like the palm, but small and thinning to the tip.
function fern(x: number, y: number, a: number, c: number, fall: number, r: Random): string {
  const h = stem(x, y, a, c, fall, 44);
  let d = ribbon(h, (t) => c * 0.011 * (1.1 - t));
  for (let i = 3; i < 44; i++) {
    const t = i / 44;
    const [px, py, g] = at(h, i);
    const length = c * 0.2 * (1 - t) ** 0.75 * Math.min(1, t * 5) * (0.92 + r() * 0.16);
    for (const side of [-1, 1]) {
      const leaflet = stem(px, py, g + side * 1.22, length, -side * 0.35, 6);
      d += ribbon(leaflet, (u) => c * 0.019 * (1 - u * 0.85));
    }
  }
  return d;
}

// Embaúba: the star shaped leaf of the Brazilian forests.
function embauba(x: number, y: number, radius: number, turn: number, r: Random): string {
  let d = '';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = turn + (i - (n - 1) / 2) * 0.62;
    const c = radius * (1 - Math.abs(i - (n - 1) / 2) * 0.075) * (0.94 + r() * 0.1);
    d += ribbon(
      stem(x, y, a, c, (r() - 0.5) * 0.25, 14),
      (t) =>
        radius *
        0.27 *
        Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.72)) ** 0.9 *
        (t > 0.86 ? ((1 - t) / 0.14) * 0.9 + 0.1 : 1),
    );
  }
  return d;
}

// A broad leaf (heliconia), with a few tears from the wind.
function broad(
  x: number,
  y: number,
  a: number,
  c: number,
  w: number,
  fall: number,
  r: Random,
): string {
  const h = stem(x, y, a, c, fall, 40);
  const edge = (side: number) => {
    const points: [number, number][] = [];
    h.forEach(([px, py, g], i) => {
      const t = i / 40;
      const q = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.97)) ** 0.62;
      points.push([px + side * Math.sin(g) * q, py - side * Math.cos(g) * q]);
      if (i > 6 && i < 36 && r() < 0.13) {
        const f = 0.25 + r() * 0.3;
        points.push([px + side * Math.sin(g) * q * f, py - side * Math.cos(g) * q * f]);
      }
    });
    return points;
  };
  const outline = [...edge(1), ...edge(-1).reverse()];
  return `M${outline.map(([px, py]) => point(px, py)).join('L')}Z`;
}

const vine = (x0: number, y0: number, x1: number, y1: number, belly: number) =>
  `M${point(x0, y0)}Q${point((x0 + x1) / 2, Math.max(y0, y1) + belly)} ${point(x1, y1)}`;

/** The rays of an iris of the frog, n of them. */
export function irisRays(r: Random, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.12;
    const from = 13.5 + r() * 5;
    const to = 26 + r() * 4;
    const middle = (from + to) / 2;
    const z = (r() - 0.5) * 0.22;
    const start = point(Math.cos(a) * from * 1.25, Math.sin(a) * from * 0.8);
    const control = point(Math.cos(a + z) * middle, Math.sin(a + z) * middle);
    d += `M${start}Q${control} ${point(Math.cos(a) * to, Math.sin(a) * to)}`;
  }
  return d;
}

// Where the eyes of the other animals fit, in parts of the screen, from the best seen to the
// worst seen: [x, y, size].
const HIDEOUTS: [number, number, number][] = [
  [0.13, 0.44, 1],
  [0.85, 0.36, 0.9],
  [0.3, 0.33, 0.66],
  [0.9, 0.6, 1.1],
  [0.07, 0.66, 1.15],
  [0.66, 0.3, 0.6],
  [0.45, 0.42, 0.56],
  [0.76, 0.47, 0.74],
  [0.21, 0.56, 0.8],
  [0.94, 0.23, 0.62],
  [0.06, 0.24, 0.66],
  [0.57, 0.37, 0.5],
];
const PEEKER_EYES: [color: string, rx: number, ry: number][] = [
  ['var(--peek-gold)', 9, 3.5],
  ['var(--peek-copper)', 8.5, 3],
  ['var(--peek-pale)', 8, 3.2],
  ['var(--peek-straw)', 9.5, 4],
  ['var(--peek-moss)', 8.5, 2.8],
];

const peekersFor = (count: number, width: number, height: number, u: number): Peeker[] =>
  HIDEOUTS.slice(0, count).map(([x, y, size], i) => {
    const [color, rx, ry] = PEEKER_EYES[i % PEEKER_EYES.length] ?? ['', 0, 0];
    return {
      x: round(x * width),
      y: round(y * height),
      width: round(40 * size * u),
      blink: round(5 + ((i * 1.7) % 6)),
      delay: round(-i * 2.3),
      color,
      rx,
      ry,
    };
  });

/** plantar() of mata.js, without the DOM. albumCount: how many species are in the album. */
export function plantForest(width: number, height: number, albumCount = 0, seed = 4): ForestScene {
  const L = width;
  const A = height;
  const r = seededRandom(seed);
  const u = Math.min(L / 390, A / 700, 1.7);
  const cx = L / 2;
  const base = A - 20 * u;
  const wide = L > A * 0.9;
  const degree = Math.PI / 180;
  const p = (d: string, fill: string): ForestPath => ({ d, fill });

  // Far away: trunks in the mist, vines and the palms up high.
  const far: ForestPath[] = [];
  const trunks = Math.max(4, Math.round(L / 115));
  for (let i = 0; i < trunks; i++) {
    const x = ((i + 0.15 + r() * 0.7) / trunks) * L;
    const w = (6 + r() * 17) * u;
    const z = (r() - 0.5) * 26 * u;
    const d = `M${point(x - w / 2, -9)}Q${point(x - w / 2 + z, A * 0.5)} ${point(x - w * 0.7, A + 9)}L${point(x + w * 0.7, A + 9)}Q${point(x + w / 2 + z, A * 0.5)} ${point(x + w / 2, -9)}Z`;
    far.push({ d, fill: 'var(--trunk)', opacity: round(0.5 + r() * 0.5) });
  }
  for (let i = 0; i < trunks; i++) {
    const x = r() * L;
    const d = vine(x, -20, x + (r() - 0.5) * 260 * u, -20, (220 + r() * 420) * u);
    far.push({ d, fill: 'none', stroke: 'var(--trunk)', strokeWidth: round((1 + r() * 1.5) * u) });
  }
  const top: [number, number, number][] = wide
    ? [
        [0.06, 0.32, 330],
        [0.24, 0.5, 260],
        [0.45, 0.72, 210],
        [0.63, 0.4, 230],
        [0.8, 0.62, 300],
        [0.97, 0.74, 340],
      ]
    : [
        [-0.06, 0.3, 300],
        [0.42, 0.66, 190],
        [1.05, 0.71, 330],
      ];
  for (const [f, a, c] of top) {
    const d = palm(f * L, -30 * u, Math.PI * a, c * u, a < 0.5 ? 0.7 : -0.7, r);
    far.push(p(d, 'var(--palm-top)'));
  }

  // In the middle: the leaves that come in from the sides, each side its own way.
  const left = [
    p(palm(-34 * u, A * 0.3, 0.1, 250 * u, 0.95, r), 'var(--leaf-light)'),
    p(fern(-20 * u, A * 0.74, -0.75, 235 * u, 1.5, r), 'var(--leaf-mid)'),
    p(broad(-30 * u, A * 0.9, -0.95, 270 * u, 84 * u, 1.1, r), 'var(--leaf-dark)'),
  ];
  const right = [
    p(embauba(L + 6 * u, A * 0.4, 96 * u, Math.PI * 0.92, r), 'var(--leaf-light)'),
    p(fern(L + 20 * u, A * 0.62, Math.PI + 0.5, 250 * u, -1.35, r), 'var(--leaf-mid)'),
    p(palm(L + 34 * u, A * 0.84, Math.PI + 0.72, 250 * u, -1.1, r), 'var(--leaf-dark)'),
  ];

  // Near: the bromeliad the frog peeks from, and the dark ferns of the ground.
  const bromeliad = (leaves: [number, number, number][], fill: string, w: number) =>
    leaves.map(([a, c, q]) => {
      const x = cx + Math.cos(a * degree) * 16 * u;
      return p(tongue(x, base + 26 * u, a * degree, c * u, w * u, q), fill);
    });
  const back = [
    ...bromeliad(
      [
        [-157, 290, -0.55],
        [-24, 300, 0.5],
        [-138, 330, -0.42],
        [-43, 318, 0.5],
        [-120, 352, -0.26],
        [-61, 344, 0.3],
      ],
      'var(--bromeliad)',
      50,
    ),
    ...bromeliad(
      [
        [-104, 230, -0.2],
        [-77, 236, 0.2],
      ],
      'var(--bromeliad-heart)',
      74,
    ),
  ];
  const front = bromeliad(
    [
      [-168, 268, -0.6],
      [-11, 262, 0.62],
      [-146, 268, -0.7],
      [-35, 256, 0.74],
      [-122, 214, -0.7],
      [-57, 222, 0.62],
      [-101, 166, -0.35],
      [-80, 172, 0.3],
    ],
    'var(--bromeliad-front)',
    60,
  );
  const ground: ForestPath[] = [];
  const ferns: [number, number, number, number][] = [
    [-0.09, -62, 250, 1.25],
    [0.1, -84, 170, 1.3],
    [1.08, -120, 260, -1.2],
    [0.9, -98, 180, -1.3],
  ];
  for (const [f, a, c, q] of ferns) {
    ground.push(p(fern(f * L, A + 20 * u, a * degree, c * u, q, r), 'var(--ground)'));
  }

  return {
    key: [width, height, albumCount].join(),
    width,
    height,
    scale: u,
    far,
    left,
    right,
    back,
    front,
    ground,
    peekers: peekersFor(albumCount, L, A, u),
  };
}
