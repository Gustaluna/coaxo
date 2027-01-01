// abrirArquivo(), mono() and para16bits() of som.js.

/** The samples per second the model hears, and the rate of everything decodeSound() returns. */
export const SAMPLE_RATE = 32000;

/** Opens mp3, m4a, wav, ogg... as one channel of 16 bit samples at SAMPLE_RATE. */
export async function decodeSound(data: ArrayBuffer): Promise<Int16Array> {
  const buffer = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(data);
  const channels = buffer.numberOfChannels;
  const mixed = new Float32Array(buffer.length);
  for (let c = 0; c < channels; c++) {
    const samples = buffer.getChannelData(c);
    for (let i = 0; i < mixed.length; i++) {
      mixed[i] = (mixed[i] as number) + (samples[i] as number) / channels;
    }
  }
  const sound = new Int16Array(mixed.length);
  for (let i = 0; i < mixed.length; i++) {
    sound[i] = Math.max(-1, Math.min(1, mixed[i] as number)) * 32767;
  }
  return sound;
}
