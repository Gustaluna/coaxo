// How the frame tells songs and 3D scenes to stop, without knowing them.
import type { ScreenState } from '@/frame/screen-names';

type Listener = (screen: ScreenState) => void;

const listeners = new Set<Listener>();

/** Calls listener on every screen change; returns the function that unsubscribes it. */
export function onScreenChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceScreenChange(screen: ScreenState): void {
  for (const listener of [...listeners]) {
    listener(screen);
  }
}
