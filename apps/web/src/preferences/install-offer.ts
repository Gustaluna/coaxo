// "Instalar no celular": the offer of the browser, kept until it is used (app.js: instalar).

import { useSyncExternalStore } from 'react';

type InstallPromptEvent = Event & { prompt(): Promise<unknown> };

let offer: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function keep(next: InstallPromptEvent | null): void {
  offer = next;
  for (const listener of [...listeners]) {
    listener();
  }
}

// On load and not in an effect: the browser offers only once, and may do it early.
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    keep(event as InstallPromptEvent);
  });
}

function install(): void {
  offer?.prompt();
  keep(null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Returns the function that installs the app, or null when the browser offers nothing. */
export function useInstallOffer(): (() => void) | null {
  const waiting = useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  );
  return waiting ? install : null;
}
