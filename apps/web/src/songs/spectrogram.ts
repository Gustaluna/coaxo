// The drawing of a sound, as in espectrograma.js: time runs from left to right and the high sounds
// are at the top. Tables, transform and sums are copied without changing any number.

export const SIZE = 1024;
export const STEP = 512;
const TOP_HZ = 8000;

type Stop = [at: number, red: number, green: number, blue: number];

// A canvas cannot read the CSS variables: silence is the color of the forest (--mata), and the
// sound lights up to the gold.
const STOPS: Stop[] = [
  [0, 10, 26, 18],
  [0.22, 18, 62, 43],
  [0.5, 92, 122, 52],
  [0.76, 227, 174, 76],
  [1, 255, 241, 200],
];

/** One pixel for each of the 256 strengths, in the byte order of ImageData. */
export const COLORS = new Uint32Array(256).map((_, i) => {
  const v = i / 255;
  const k = STOPS.findIndex((stop) => stop[0] >= v);
  const b = STOPS[Math.max(1, k)] as Stop;
  const a = STOPS[Math.max(1, k) - 1] as Stop;
  const f = (v - a[0]) / (b[0] - a[0]);
  const mix = (c: 1 | 2 | 3) => Math.round(a[c] + (b[c] - a[c]) * f);
  return ((255 << 24) | (mix(3) << 16) | (mix(2) << 8) | mix(1)) >>> 0;
});

const HANN = Float32Array.from(
  { length: SIZE },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE),
);
const COS = Float32Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = COS.map((_, i) => Math.sin((2 * Math.PI * i) / SIZE));
// The bit-reversed order of the 10 bits of SIZE.
const REVERSED = Uint16Array.from({ length: SIZE }, (_, i) => {
  let r = 0;
  for (let b = 0; b < 10; b++) {
    r |= ((i >> b) & 1) << (9 - b);
  }
  return r;
});
const re = new Float32Array(SIZE);
const im = new Float32Array(SIZE);

/** Strength (in dB) of each frequency band in SIZE samples, by the Fourier transform. */
export function strengths(x: Float32Array, start: number, bands: number, out: Float32Array): void {
  // The indexes below are always inside their arrays.
  const at = (array: Float32Array, i: number) => array[i] as number;
  for (let i = 0; i < SIZE; i++) {
    re[REVERSED[i] as number] = (x[start + i] || 0) * at(HANN, i);
    im[i] = 0;
  }
  for (let t = 2; t <= SIZE; t *= 2) {
    const m = t / 2;
    const s = SIZE / t;
    for (let i = 0; i < SIZE; i += t) {
      for (let j = 0; j < m; j++) {
        const c = at(COS, j * s);
        const d = at(SIN, j * s);
        const a = i + j;
        const b = a + m;
        const r = at(re, b) * c + at(im, b) * d;
        const q = at(im, b) * c - at(re, b) * d;
        re[b] = at(re, a) - r;
        im[b] = at(im, a) - q;
        re[a] = at(re, a) + r;
        im[a] = at(im, a) + q;
      }
    }
  }
  for (let k = 0; k < bands; k++) {
    out[k] = 10 * Math.log10(at(re, k) * at(re, k) + at(im, k) * at(im, k) + 1e-9);
  }
}

export const bandsUpTo = (rate: number) => Math.min(SIZE / 2, Math.round((TOP_HZ / rate) * SIZE));

/** desenharParado(): draws a whole recording, 16 bit samples at `rate`, in the canvas. */
export function drawStillSpectrogram(
  canvas: HTMLCanvasElement,
  sound: Int16Array,
  rate: number,
): void {
  const bands = bandsUpTo(rate);
  const columns = Math.max(1, Math.min(1400, Math.floor(sound.length / STEP)));
  const hop = sound.length / columns;
  const x = new Float32Array(SIZE);
  const map = new Float32Array(columns * bands);
  const db = new Float32Array(bands);
  for (let c = 0; c < columns; c++) {
    const start = Math.floor(c * hop);
    for (let i = 0; i < SIZE; i++) {
      x[i] = (sound[start + i] || 0) / 32768;
    }
    strengths(x, 0, bands, db);
    map.set(db, c * bands);
  }
  const peak = map.slice().sort()[Math.floor(map.length * 0.998)] as number;
  canvas.width = columns;
  canvas.height = bands;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = context.createImageData(columns, bands);
  const pixels = new Uint32Array(image.data.buffer);
  const row = new Float32Array(columns);
  for (let k = 0; k < bands; k++) {
    for (let c = 0; c < columns; c++) {
      row[c] = map[c * bands + k] as number;
    }
    // From the background noise of the place up to the loudest sound.
    const base = Math.max((row.slice().sort()[Math.floor(columns * 0.3)] as number) + 7, peak - 42);
    const gain = 255 / Math.max(12, peak - base);
    for (let c = 0; c < columns; c++) {
      const level = Math.max(0, Math.min(255, ((row[c] as number) - base) * gain)) | 0;
      pixels[(bands - 1 - k) * columns + c] = COLORS[level] as number;
    }
  }
  context.putImageData(image, 0, 0);
}
