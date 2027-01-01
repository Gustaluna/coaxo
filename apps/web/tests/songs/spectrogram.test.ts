import { describe, expect, it } from 'vitest';
import { seededRandom } from '@/lib/seeded-random';
import { drawStillSpectrogram } from '@/songs/spectrogram';
import { sliceLegacy } from '../lib/legacy-source';

type Draw = (canvas: HTMLCanvasElement, sound: Int16Array, rate: number) => void;

// The tables and the transform, then desenharParado, without the live drawing between them.
const source = [
  sliceLegacy('espectrograma.js', 'const N = 1024', 'export class Espectrograma'),
  sliceLegacy('espectrograma.js', 'export function desenharParado', '\n}\n'),
].join('\n');
const legacyDraw = new Function(
  `${source.replace('export ', '')}\n}\nreturn desenharParado;`,
)() as Draw;

/** A canvas that only keeps what is painted on it. */
function draw(paint: Draw, sound: Int16Array, rate: number) {
  let pixels: Uint8ClampedArray = new Uint8ClampedArray();
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      putImageData: (image: { data: Uint8ClampedArray }) => {
        pixels = image.data;
      },
    }),
  };
  paint(canvas as unknown as HTMLCanvasElement, sound, rate);
  return { width: canvas.width, height: canvas.height, pixels };
}

/** Pulses of a tone that rises, over noise. */
function croak(length: number, seed: number): Int16Array {
  const random = seededRandom(seed);
  return Int16Array.from({ length }, (_, i) => {
    const pulse = Math.floor(i / 4000) % 2 ? 0 : 1;
    const tone = Math.sin(i * (0.2 + i / (length * 4)));
    return (tone * 12000 * pulse + (random() - 0.5) * 3000) | 0;
  });
}

describe('drawStillSpectrogram', () => {
  const sounds: [name: string, sound: Int16Array, rate: number][] = [
    ['three seconds', croak(96000, 1), 32000],
    ['shorter than one step', croak(300, 2), 32000],
    ['longer than 1400 columns', croak(800_000, 3), 32000],
    ['silence', new Int16Array(40_000), 32000],
    ['another rate', croak(50_000, 4), 44100],
    ['a low rate, with every band', croak(20_000, 5), 8000],
  ];

  it.each(sounds)('paints the points of desenharParado: %s', (_name, sound, rate) => {
    const actual = draw(drawStillSpectrogram, sound, rate);
    const expected = draw(legacyDraw, sound, rate);
    expect([actual.width, actual.height]).toEqual([expected.width, expected.height]);
    expect(actual.pixels.length).toBeGreaterThan(0);
    // A plain comparison: toEqual would take long on millions of numbers.
    expect(Buffer.from(actual.pixels).equals(Buffer.from(expected.pixels))).toBe(true);
  });
});
