// para16bits(), juntar(), volume() and fazerWav() of som.js, run as written beside the new ones.
import { describe, expect, it } from 'vitest';
import { joinBlocks, makeWav, to16Bit, volume } from '@/listening/wav';
import { sliceLegacy } from '../lib/legacy-source';

const source = [
  sliceLegacy('som.js', 'export function para16bits', '// Converte um trecho'),
  `${sliceLegacy('som.js', 'export function fazerWav', '\n  return new Blob')}
   return new Blob([v.buffer, som16], { type: 'audio/wav' }); }`,
]
  .join('\n')
  .replace(/export /g, '');
const legacy = new Function(`${source}; return { para16bits, juntar, volume, fazerWav };`)() as {
  para16bits(x: Float32Array): Int16Array;
  juntar(blocks: Int16Array[]): Int16Array;
  volume(block: Float32Array): number;
  fazerWav(sound: Int16Array, rate: number): Blob;
};

const blocks = (count: number) =>
  Array.from({ length: count }, (_, n) =>
    Float32Array.from({ length: 1024 }, (_, i) => Math.sin(i * 0.07 + n) * (n % 3 ? 1.4 : 0.2)),
  );

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

describe('the WAV of a recording', () => {
  it.each([32000, 44100, 48000])(
    'is the one of the current app, byte by byte, at %i',
    async (r) => {
      const heard = blocks(47);
      const mine = joinBlocks(heard.map((block) => to16Bit(block)));
      const theirs = legacy.juntar(heard.map((block) => legacy.para16bits(block)));
      expect(mine).toEqual(theirs);
      const wav = makeWav(mine, r);
      expect(wav.type).toBe('audio/wav');
      expect(await bytes(wav)).toEqual(await bytes(legacy.fazerWav(theirs, r)));
    },
  );

  it('clips what goes beyond full scale', () => {
    expect([...to16Bit([2, -2, 1, -1, 0])]).toEqual([32767, -32767, 32767, -32767, 0]);
  });
});

describe('volume', () => {
  it('is the one of the current app', () => {
    for (const block of [...blocks(3), new Float32Array(1024)]) {
      expect(volume(block)).toBe(legacy.volume(block));
    }
  });
});
