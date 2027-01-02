// comecar(), analisar(), parar() and manterTela() of app.js. One session at a time, and it lives
// outside React: changing or redrawing the screen does not touch it.

import { createElement, useSyncExternalStore } from 'react';
import type { Decider, Listed } from '@/certainty/decider';
import { setListening } from '@/lib/listening';
import type { Place } from '@/lib/place';
import { onScreenChange } from '@/lib/screen-change';
import { listen, noiseNames } from '@/model/model-client';
import { readPreferences } from '@/preferences/preferences';
import { type ModelState, onModelState, readModelState } from '@/region/region';
import { isSongPlaying } from '@/songs/use-song-player';
import { currentScreen, goBack, openScreen, openSheet, toast } from './bridge';
import { loadListeningData, newDecider, situationsNow } from './data';
import { MicrophoneSheet } from './FileSheets';
import { Listener, WINDOW_SECONDS } from './microphone';
import { to32k } from './resample';
import { saveRecording } from './save-recording';

// A recording stops by itself at 15 minutes.
const LIMIT_SECONDS = 15 * 60;
// Under this, there is nothing worth keeping.
const MINIMUM_SECONDS = 2;

/** What the camera gives (E9). frame in pixels of the image, as camera() of foto.js. */
export type SessionPhoto = { file: Blob; frame: { x: number; y: number; z: number } };

export type Found = { list: Listed[]; guesses: number[] | null; noise: string | null };

export type Ended = {
  sound: Int16Array;
  rate: number;
  when: number;
  place: Place | null;
  decider: Decider;
  origin: 'microfone' | 'exemplo' | 'arquivo';
  title: string;
  /** Empty until E9. */
  photos: SessionPhoto[];
};

/**
 * Where the sound goes. Default: saveRecording. E11 and E12 pass their own, so that what belongs to
 * other people is not stored.
 */
export type Finish = (ended: Ended) => Promise<void>;

export type StartOptions = {
  example?: AudioBuffer;
  withPlace?: boolean;
  withPhoto?: boolean;
  finish?: Finish;
};

export type ListeningState = {
  state: 'loading' | 'failed' | 'stopped' | 'asking' | 'listening';
  seconds: number;
  found: Found;
  withPhoto: boolean;
  /** Grows at each session: the list of findings starts empty then. */
  session: number;
  photos: SessionPhoto[];
  reason?: string;
};

type Session = {
  listener: Listener;
  decider: Decider | null;
  last: number;
  deafUntil: number;
  busy: boolean;
  ready: boolean;
  when: number;
  example: boolean;
  finish: Finish;
  photos: SessionPhoto[];
  wake?: WakeLockSentinel;
};

const NOTHING: Found = { list: [], guesses: null, noise: null };

let session: Session | null = null;
let noises: string[] = [];
let sessions = 0;
let snapshot: ListeningState = {
  state: 'stopped',
  seconds: 0,
  found: NOTHING,
  withPhoto: true,
  session: 0,
  photos: [],
};
const listeners = new Set<() => void>();
const blockListeners = new Set<(block: Float32Array, rate: number) => void>();

function publish(change: Partial<ListeningState>): void {
  snapshot = { ...snapshot, ...change };
  for (const listener of [...listeners]) {
    listener();
  }
}

/** Each block of 1,024 samples, for the drawing and the volume, without redrawing React. */
export function onBlock(listener: (block: Float32Array, rate: number) => void): () => void {
  blockListeners.add(listener);
  return () => {
    blockListeners.delete(listener);
  };
}

/** The rate of the device in the session under way. */
export function sessionRate(): number {
  return session?.listener.rate ?? 0;
}

async function keepAwake(one: Session): Promise<void> {
  try {
    const wake = await navigator.wakeLock?.request('screen');
    if (session === one) {
      one.wake = wake;
    } else {
      await wake?.release();
    }
  } catch {
    // Not every browser lets the screen be kept on.
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && session?.ready) {
      session.listener.wake();
      keepAwake(session);
    }
  });
}

// The "back" of the phone also stops the listening.
onScreenChange((screen) => {
  if (screen.tela === 'ouvir' && !screen.ouvindo && session) {
    stopListening();
  }
});

async function analyze(one: Session, t: number): Promise<void> {
  one.busy = true;
  one.last = t;
  try {
    const sound = await to32k(one.listener.lastWindow(), one.listener.rate);
    const { scores, noise, frog } = await listen(sound);
    const { decider } = one;
    if (session !== one || !decider) {
      return;
    }
    decider.hear(t, scores, noise, frog);
    publish({
      found: { list: decider.list(), guesses: decider.doubt, noise: decider.disturbing(noises) },
    });
  } catch (error) {
    console.error(error);
  } finally {
    one.busy = false;
  }
}

function heard(one: Session, block: Float32Array): void {
  for (const listener of [...blockListeners]) {
    listener(block, one.listener.rate);
  }
  const t = one.listener.seconds;
  if (Math.floor(t) !== Math.floor(snapshot.seconds)) {
    publish({ seconds: t });
  }
  // So as not to take the reference song for an animal.
  if (isSongPlaying()) {
    one.deafUntil = t + WINDOW_SECONDS;
  }
  if (t >= WINDOW_SECONDS && t - one.last >= 1 && t >= one.deafUntil && !one.busy) {
    analyze(one, t);
  }
  if (t >= LIMIT_SECONDS) {
    stopListening();
  }
}

export async function startListening({
  example,
  withPlace = true,
  withPhoto = true,
  finish = async (ended) => {
    await saveRecording(ended);
  },
}: StartOptions = {}): Promise<void> {
  if (session) {
    return;
  }
  const one: Session = {
    listener: new Listener((block) => heard(one, block)),
    decider: null,
    last: 0,
    deafUntil: 0,
    busy: false,
    ready: false,
    when: Date.now(),
    example: !!example,
    finish,
    photos: [],
  };
  session = one;
  setListening(true);
  sessions += 1;
  publish({
    state: 'asking',
    seconds: 0,
    found: NOTHING,
    withPhoto: withPhoto && !example,
    session: sessions,
    photos: one.photos,
  });
  // The screen of the record comes while listening; storing does not depend on it.
  import('@/records/RecordScreen').catch(() => {
    // It is asked again when the record opens.
  });
  one.listener.onEnd = (lost) => {
    if (lost) {
      toast('O celular interrompeu a escuta. Guardei o que deu tempo de ouvir.');
    }
    if (session === one) {
      stopListening();
    }
  };
  try {
    const data = await loadListeningData();
    noises = await noiseNames();
    one.decider = newDecider(data, example || !withPlace ? null : situationsNow(data.species));
    if (session !== one) {
      return;
    }
    await one.listener.open(example ?? null);
  } catch (error) {
    one.listener.close();
    if (session !== one) {
      return;
    }
    session = null;
    setListening(false);
    publish({ state: 'stopped', withPhoto: true, photos: [] });
    if ((error as Error).name !== 'AbortError') {
      openSheet(createElement(MicrophoneSheet, { error }));
    }
    return;
  }
  if (session !== one) {
    return;
  }
  one.ready = true;
  openScreen('ouvir', { ouvindo: true });
  publish({ state: 'listening' });
  keepAwake(one);
}

export async function stopListening(): Promise<void> {
  const one = session;
  if (!one) {
    return;
  }
  session = null;
  setListening(false);
  const sound = one.listener.close();
  const rate = one.listener.rate;
  one.wake?.release().catch(() => {
    // The browser had released it.
  });
  publish({ state: 'stopped', withPhoto: true, photos: [] });
  // Cancelled before the microphone opened.
  if (!one.ready || !one.decider) {
    return;
  }
  if (sound.length < rate * MINIMUM_SECONDS) {
    if (currentScreen().ouvindo) {
      goBack();
    }
    toast('Gravação curta demais. Deixe ouvindo pelo menos 3 segundos.');
    return;
  }
  try {
    await one.finish({
      sound,
      rate,
      when: one.when,
      place: readPreferences().lugar,
      decider: one.decider,
      origin: one.example ? 'exemplo' : 'microfone',
      title: '',
      photos: one.photos,
    });
  } catch (error) {
    console.error(error);
  }
}

/** For E9. */
export function addSessionPhoto(photo: SessionPhoto): void {
  if (!session) {
    return;
  }
  session.photos = [...session.photos, photo];
  publish({ photos: session.photos });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const stopModel = onModelState(listener);
  return () => {
    listeners.delete(listener);
    stopModel();
  };
}

let combined: { from: ListeningState; model: ModelState; state: ListeningState } | null = null;

// Until the model is open, the screen shows how the opening goes.
function read(): ListeningState {
  const model = readModelState();
  if (combined?.from !== snapshot || combined.model !== model) {
    const state: ListeningState =
      model.step === 'ready'
        ? snapshot
        : {
            ...snapshot,
            state: model.step,
            reason: model.step === 'failed' ? model.reason : undefined,
          };
    combined = { from: snapshot, model, state };
  }
  return combined.state;
}

const SERVER: ListeningState = { ...snapshot, state: 'loading' };

export function useListening(): ListeningState {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}
