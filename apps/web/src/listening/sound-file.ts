// analisarArquivo() of app.js and duracaoDe() of som.js: a sound file in the place of the
// microphone. Closing the sheet cancels, and nothing is stored.

import { createElement } from 'react';
import { listen } from '@/model/model-client';
import { readPreferences } from '@/preferences/preferences';
import { decodeSamples, SAMPLE_RATE } from '@/songs/decode-sound';
import { closeSheet, openSheet, toast } from './bridge';
import { loadListeningData, newDecider, situationsNow } from './data';
import { FileSheet, setFileProgress, TooLongSheet } from './FileSheets';
import { WINDOW_SECONDS } from './microphone';
import { saveRecording } from './save-recording';
import type { Ended, Finish } from './session';
import { to16Bit } from './wav';

// A recording stops by itself at 15 minutes.
const LIMIT_SECONDS = 15 * 60;
const TOO_LONG_SECONDS = 40 * 60;
// Without a known duration, this size says the file is too long.
const TOO_BIG_BYTES = 90e6;
// Above this, the file is heard every 2 s instead of every second.
const LONG_SECONDS = 90;
const METADATA_MS = 4000;

/** duracaoDe(): the seconds of the file, without opening it all; null when the browser cannot. */
function durationOf(file: Blob): Promise<number | null> {
  return new Promise((done) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const end = (seconds: number | null) => {
      clearTimeout(ceiling);
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      done(seconds && Number.isFinite(seconds) && seconds > 0 ? seconds : null);
    };
    const ceiling = setTimeout(() => end(null), METADATA_MS);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => end(audio.duration);
    audio.onerror = () => end(null);
    audio.src = url;
  });
}

/** Opens and checks the file, with the sheet or the message of each refusal. null: refused. */
export async function openSoundFile(file: File): Promise<Float32Array | null> {
  const seconds = await durationOf(file);
  if (
    (seconds !== null && seconds > TOO_LONG_SECONDS) ||
    (seconds === null && file.size > TOO_BIG_BYTES)
  ) {
    openSheet(
      createElement(TooLongSheet, {
        minutes: seconds === null ? null : Math.round(seconds / 60),
      }),
    );
    return null;
  }
  let sound: Float32Array;
  try {
    sound = await decodeSamples(await file.arrayBuffer());
  } catch {
    toast('Não consegui abrir esse arquivo de som.');
    return null;
  }
  if (sound.length < SAMPLE_RATE) {
    toast('Esse som é curto demais.');
    return null;
  }
  if (sound.length > LIMIT_SECONDS * SAMPLE_RATE) {
    sound = sound.slice(0, LIMIT_SECONDS * SAMPLE_RATE);
    toast('Som longo: vou analisar os primeiros 15 minutos.');
  }
  return sound;
}

/** Hears the whole file and gives it to finish (default: stores it). */
export async function analyzeFile(
  file: File,
  {
    withPlace = true,
    finish = async (ended: Ended) => {
      await saveRecording(ended);
    },
  }: { withPlace?: boolean; finish?: Finish } = {},
): Promise<void> {
  const sound = await openSoundFile(file);
  if (!sound) {
    return;
  }
  const data = await loadListeningData();
  const decider = newDecider(data, withPlace ? situationsNow(data.species) : null);
  const size = WINDOW_SECONDS * SAMPLE_RATE;
  const step = sound.length > LONG_SECONDS * SAMPLE_RATE ? 2 * SAMPLE_RATE : SAMPLE_RATE;
  let gaveUp = false;
  let bar: Element | null = null;
  const cancel = () => {
    gaveUp = true;
  };
  const shown = (element: Element) => {
    bar = element;
  };
  const cancelled = () => gaveUp || (bar !== null && !bar.isConnected);
  setFileProgress(0);
  openSheet(createElement(FileSheet, { name: file.name, onCancel: cancel, onShown: shown }));
  try {
    for (let i = 0; i === 0 || i + size <= sound.length; i += step) {
      if (cancelled()) {
        return;
      }
      const window = new Float32Array(size);
      window.set(sound.subarray(i, i + size));
      const { scores, noise, frog } = await listen(window);
      decider.hear(Math.min(sound.length, i + size) / SAMPLE_RATE, scores, noise, frog);
      setFileProgress((i + size) / sound.length);
    }
    if (cancelled()) {
      return;
    }
  } catch (error) {
    // As the current app: the sheet stays, to be closed by the person.
    console.error(error);
    return;
  }
  closeSheet();
  await finish({
    sound: to16Bit(sound),
    rate: SAMPLE_RATE,
    when: file.lastModified || Date.now(),
    place: readPreferences().lugar,
    decider,
    origin: 'arquivo',
    title: file.name,
    photos: [],
  });
}
