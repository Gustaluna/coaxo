// para16bits(), juntar(), volume() and fazerWav() of som.js. The numbers are those of the current
// app: the same blocks give the same file, byte by byte.

/** From -1..1 to 16 bits, clipping what goes beyond. */
export function to16Bit(x: ArrayLike<number>): Int16Array {
  const s = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) {
    s[i] = Math.max(-1, Math.min(1, x[i] as number)) * 32767;
  }
  return s;
}

export function joinBlocks(blocks: Int16Array[]): Int16Array {
  const joined = new Int16Array(blocks.reduce((sum, block) => sum + block.length, 0));
  let at = 0;
  for (const block of blocks) {
    joined.set(block, at);
    at += block.length;
  }
  return joined;
}

/** Volume from 0 to 1, for the throat of the frog to fill. */
export function volume(block: Float32Array): number {
  let sum = 0;
  for (const v of block) {
    sum += v * v;
  }
  return Math.max(
    0,
    Math.min(1, (20 * Math.log10(Math.sqrt(sum / block.length) + 1e-6) + 58) / 42),
  );
}

/** A mono WAV of 16 bits. */
export function makeWav(sound: Int16Array, rate: number): Blob {
  const header = new DataView(new ArrayBuffer(44));
  const text = (at: number, value: string) =>
    [...value].forEach((c, i) => {
      header.setUint8(at + i, c.charCodeAt(0));
    });
  const size = sound.length * 2;
  text(0, 'RIFF');
  header.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, rate, true);
  header.setUint32(28, rate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  text(36, 'data');
  header.setUint32(40, size, true);
  return new Blob([header.buffer as ArrayBuffer, sound as Int16Array<ArrayBuffer>], {
    type: 'audio/wav',
  });
}
