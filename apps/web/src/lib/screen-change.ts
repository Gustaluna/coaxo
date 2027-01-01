// How the frame tells songs and 3D scenes to stop, without knowing them.
const listeners = new Set<() => void>();

/** Calls listener on every screen change; returns the function that unsubscribes it. */
export function onScreenChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceScreenChange(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}
