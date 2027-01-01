// guardar() of perto.js: "Guardar tudo daqui para usar sem internet". The state of the button
// lives here, outside it: the work goes on when the list is made again or the screen is left.

import { useSyncExternalStore } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { savePhotoModel, savePhotos } from '@/photos/saved-photos';
import { readPreferences } from '@/preferences/preferences';
import { saveSongs } from '@/songs/save-songs';

export type KeepButton = { text: string; busy: boolean };

const ASK = 'Guardar tudo daqui para usar sem internet';
const KEPT = 'Guardado para usar sem internet';
const FAILED = 'Não consegui guardar agora';

// The name of the last place kept, as the current app writes it (JSON).
const KEY = 'coaxo-fotos';

// Share of the progress of each step: the songs end at 40%, the photos at 100%.
const SONGS_FROM = 0.1;
const PHOTOS_FROM = 0.4;

let state: KeepButton = { text: ASK, busy: false };
const listeners = new Set<() => void>();

function publish(next: KeepButton): void {
  state = next;
  for (const listener of [...listeners]) {
    listener();
  }
}

function keptPlace(): string {
  try {
    return JSON.parse(localStorage.getItem(KEY) as string) ?? '';
  } catch {
    return '';
  }
}

/**
 * Puts the button back as it starts, each time the list is made. It does not tell the listeners:
 * the button of a new list calls it while it is first drawn, and reads the state right after.
 */
export function resetKeepButton(place: Place): void {
  state = { text: keptPlace() === place.nome ? KEPT : ASK, busy: false };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => state;

export function useKeepButton(): KeepButton {
  return useSyncExternalStore(subscribe, read, read);
}

/** Moves the text between two shares of the whole, keeping the button as it is. */
const step = (from: number, to: number) => (part: number) => {
  const percent = Math.round((from + part * (to - from)) * 100);
  publish({ ...state, text: `Guardando: ${percent}%` });
};

/** Keeps the model of the photos, the songs and one photo of each species. Never rejects. */
export async function keepRegion(species: AppSpecies[]): Promise<void> {
  publish({ ...state, busy: true });
  try {
    await savePhotoModel();
    await saveSongs(
      species.map((one) => one.sci),
      step(SONGS_FROM, PHOTOS_FROM),
    );
    await savePhotos(species, step(PHOTOS_FROM, 1)).catch(() => {
      // As in the current app, what could not be kept does not change the ending.
    });
    // The place of now, not that of the start; with none left, this fails, as there.
    const { nome } = readPreferences().lugar as Place;
    try {
      localStorage.setItem(KEY, JSON.stringify(nome));
    } catch {
      // The browser may not let us write: the photos are kept all the same.
    }
    publish({ text: KEPT, busy: false });
  } catch {
    publish({ text: FAILED, busy: false });
  }
}
