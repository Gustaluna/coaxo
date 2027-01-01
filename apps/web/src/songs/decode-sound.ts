// abrirArquivo() and mono() of som.js.

import { to16Bit } from '@/listening/wav';

/** The samples per second the model hears, and the rate of everything decodeSound() returns. */
export const SAMPLE_RATE = 32000;

/** mono(abrirArquivo()): mp3, m4a, wav, ogg... as one channel from -1 to 1 at SAMPLE_RATE. */
export async function decodeSamples(data: ArrayBuffer): Promise<Float32Array> {
  const buffer = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(data);
  const channels = buffer.numberOfChannels;
  const mixed = new Float32Array(buffer.length);
  for (let c = 0; c < channels; c++) {
    const samples = buffer.getChannelData(c);
    for (let i = 0; i < mixed.length; i++) {
      mixed[i] = (mixed[i] as number) + (samples[i] as number) / channels;
    }
  }
  return mixed;
}

/** Opens a sound as one channel of 16 bit samples at SAMPLE_RATE. */
export async function decodeSound(data: ArrayBuffer): Promise<Int16Array> {
  return to16Bit(await decodeSamples(data));
}
