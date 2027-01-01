// What the person chose, kept on the device with the keys and texts of the current app (app.js:
// lembrar, anotar and prefs).

import { useSyncExternalStore } from 'react';
import type { Place } from '@/lib/place';

/** The names are those of the "coaxo-..." keys, so they are not translated. */
export type Preferences = {
  lugar: Place | null;
  sensibilidade: 'baixa' | 'normal' | 'alta';
  vermelha: boolean;
  teste: boolean;
  pais: string | null;
  /** The scope of the album. */
  escopo: 'aqui' | 'pais' | 'minhas';
};

const DEFAULTS: Preferences = {
  lugar: null,
  sensibilidade: 'normal',
  vermelha: false,
  teste: true,
  pais: null,
  escopo: 'aqui',
};

let current: Preferences | null = null;
const listeners = new Set<() => void>();

function readStored<K extends keyof Preferences>(name: K): Preferences[K] {
  try {
    // A missing key parses as null, which also gives the default.
    return JSON.parse(localStorage.getItem(`coaxo-${name}`) as string) ?? DEFAULTS[name];
  } catch {
    // Broken text, or a browser that forbids the storage.
    return DEFAULTS[name];
  }
}

/** The preferences as they are now. The device is read once, on the first call. */
export function readPreferences(): Preferences {
  current ??= {
    lugar: readStored('lugar'),
    sensibilidade: readStored('sensibilidade'),
    vermelha: readStored('vermelha'),
    teste: readStored('teste'),
    pais: readStored('pais'),
    escopo: readStored('escopo'),
  };
  return current;
}

/** Changes one preference, on the screen and on the device. */
export function savePreference<K extends keyof Preferences>(name: K, value: Preferences[K]): void {
  current = { ...readPreferences(), [name]: value };
  try {
    localStorage.setItem(`coaxo-${name}`, JSON.stringify(value));
  } catch {
    // The browser may not let us write: the choice holds until the app closes.
  }
  for (const listener of [...listeners]) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The preferences, redrawing on every change. The exported page has the defaults. */
export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, readPreferences, () => DEFAULTS);
}
