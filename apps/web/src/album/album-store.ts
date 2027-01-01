// The album in memory (organizar() of album.js): read once, when the app opens. What another tab
// writes shows only after reloading, as in the current app.

import { useEffect, useSyncExternalStore } from 'react';
import { listEncounters } from '@/storage/read.ts';
import type { Encounter } from '@/storage/types.ts';

export type Album = {
  /** The oldest first. */
  encounters: Encounter[];
  bySpecies: ReadonlyMap<string, Encounter[]>;
};

let album: Album | null = null;
let loading: Promise<Album> | null = null;
const listeners = new Set<() => void>();

function publish(encounters: Encounter[]): Album {
  const sorted = [...encounters].sort((a, b) => a.quando - b.quando);
  const bySpecies = new Map<string, Encounter[]>();
  for (const one of sorted) {
    const same = bySpecies.get(one.sci);
    if (same) {
      same.push(one);
    } else {
      bySpecies.set(one.sci, [one]);
    }
  }
  album = { encounters: sorted, bySpecies };
  for (const listener of [...listeners]) {
    listener();
  }
  return album;
}

/**
 * Reads the database again, and publishes it. When the reading fails, rejects and leaves the album in
 * memory as it was.
 */
export async function reloadAlbum(): Promise<Album> {
  return publish(await listEncounters());
}

/** Reads once and gives the album as it is now; empty when the reading fails. */
export function loadAlbum(): Promise<Album> {
  loading ??= listEncounters().then(publish, (error: unknown) => {
    console.error(error);
    return publish([]);
  });
  // publish() has filled it, and changeAlbum() may have replaced it since.
  return loading.then(() => album as Album);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** null: not read yet. */
export function useAlbum(): Album | null {
  useEffect(() => {
    loadAlbum();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => album,
    () => null,
  );
}

/** For who writes encounters, after the database said yes. */
export function changeAlbum(change: (encounters: Encounter[]) => Encounter[]): void {
  const apply = (now: Album) => publish(change([...now.encounters]));
  if (album) {
    apply(album);
  } else if (loading) {
    // The reading began before the write, so it does not have what was just written.
    loadAlbum().then(apply);
  } else {
    // A reading that begins now already has it.
    loadAlbum();
  }
}
