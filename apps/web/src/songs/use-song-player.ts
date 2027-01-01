'use client';

// tocarReferencia() and calar() of app.js. One song at a time, for the whole app: it belongs to the
// button that started it, not to the address of the sound.

import { useMemo, useSyncExternalStore } from 'react';
import { useToast } from '@/frame/toast';
import { onScreenChange } from '@/lib/screen-change';

let audio: HTMLAudioElement | undefined;
let playing: HTMLElement | null = null;
const listeners = new Set<() => void>();

function setPlaying(button: HTMLElement | null): void {
  playing = button;
  for (const listener of listeners) {
    listener();
  }
}

/** True while a reference song is sounding: the listening does not analyze then. */
export function isSongPlaying(): boolean {
  return !!audio && !audio.paused;
}

function stop(): void {
  audio?.pause();
  setPlaying(null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

onScreenChange(stop);

export function useSongPlayer(): {
  play(url: string, button: HTMLElement): void;
  stop(): void;
  playing: HTMLElement | null;
} {
  const toast = useToast();
  const current = useSyncExternalStore(
    subscribe,
    () => playing,
    () => null,
  );
  return useMemo(
    () => ({
      play(url: string, button: HTMLElement) {
        const same = playing === button && audio && !audio.paused;
        stop();
        if (same) {
          return;
        }
        audio ??= new Audio();
        // audio.src reads back as a full address. Comparing full addresses keeps the current
        // app's behavior: the same sound, tapped again, goes on from where it stopped.
        const address = new URL(url, location.href).href;
        if (audio.src !== address) {
          audio.src = address;
        }
        setPlaying(button);
        audio.onended = stop;
        // A defect of the current app, kept: a second tap while the sound is still downloading
        // stops it and shows this message, even with internet.
        audio.play().catch(() => {
          stop();
          toast('Não consegui tocar este canto. Confira a internet.');
        });
      },
      stop,
      playing: current,
    }),
    [current, toast],
  );
}
