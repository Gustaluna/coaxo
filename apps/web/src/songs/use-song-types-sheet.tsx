'use client';

// explicarTipos() of cantos.js: "Que tipos de canto existem?", with an example of each to hear.

import { useCallback } from 'react';
import { useSheet } from '@/frame/sheet';
import { SongTypesContent } from './SongTypesContent';
import { loadSongTypesPage } from './song-types-page';
import { useSongPlayer } from './use-song-player';

/** Returns the function that opens "Que tipos de canto existem?". */
export function useSongTypesSheet(): () => void {
  const { open } = useSheet();
  const { stop } = useSongPlayer();
  return useCallback(() => {
    stop();
    loadSongTypesPage().then(
      (page) => open(<SongTypesContent {...page} />),
      // As in the current app, the sheet does not open when tipos.json cannot be downloaded.
      (error: unknown) => console.error(error),
    );
  }, [open, stop]);
}
