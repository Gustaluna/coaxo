'use client';

// First version, made by P1: tocarReferencia() of app.js. One song at a time, for the whole app.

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
        if (audio.src !== url) {
          audio.src = url;
        }
        setPlaying(button);
        audio.onended = stop;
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
