// para32k() of som.js: converts a stretch to 32 kHz when the device does not record at that rate.

import { SAMPLE_RATE } from '@/songs/decode-sound';

export async function to32k(x: Float32Array, rate: number): Promise<Float32Array> {
  if (rate === SAMPLE_RATE) {
    return x;
  }
  const offline = new OfflineAudioContext(
    1,
    Math.round((x.length * SAMPLE_RATE) / rate),
    SAMPLE_RATE,
  );
  const buffer = offline.createBuffer(1, x.length, rate);
  buffer.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}
