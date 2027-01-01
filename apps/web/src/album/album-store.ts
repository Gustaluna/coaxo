// The album in memory (organizar() of album.js): read when the app opens and again when the album,
// a sticker or a record is opened, because that first reading can fail and the database come back.
// Whoever writes, counts or removes by what is in the album calls reloadAlbum() first, and does
// nothing if it fails.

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

/**
 * Gives the album in memory, reading it the first time. Empty when the reading fails; that reading
 * is not kept, so the next call tries again.
 */
export function loadAlbum(): Promise<Album> {
  loading ??= reloadAlbum().catch((error: unknown) => {
    console.error(error);
    loading = null;
    return album ?? publish([]);
  });
  // publish() has filled it, and changeAlbum() may have replaced it since.
  return loading.then(() => album as Album);
}

/**
 * For a screen that only shows the album (reler() of album.js on opening it): read again, or what is
 * in memory when that fails.
 */
export function refreshAlbum(): Promise<Album> {
  return reloadAlbum().catch((error: unknown) => {
    console.error(error);
    return loadAlbum();
  });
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

/**
 * For who writes encounters, after the database said yes. Of two with the same id, the last one
 * stays: a reading may already have brought what was just written.
 */
export function changeAlbum(change: (encounters: Encounter[]) => Encounter[]): void {
  const apply = (now: Album) => {
    const byId = new Map(change([...now.encounters]).map((one) => [one.id, one]));
    return publish([...byId.values()]);
  };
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
