'use client';

// What abrirPagina() receives or waits for before it writes the page, beyond the dossier. It is
// ready before SpeciesPage shows, so the page comes complete and the scroll can be restored.

import { createContext, useContext } from 'react';
import { loadAlbum } from '@/album/album-store';
import type { AppSpecies } from '@/lib/app-species';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { loadSimilar } from './similar';

export type PageExtras = {
  /** "Cantos parecidos". */
  similar: AppSpecies[];
  /** conhecePelaFoto(). */
  byPhoto: boolean;
  /** album.vezes(): how many encounters with the species are in the album. */
  encounters: number;
};

export async function loadPageExtras(sci: string): Promise<PageExtras> {
  const [similar, photoSpecies, album] = await Promise.all([
    loadSimilar(sci).catch((): AppSpecies[] => []),
    loadPhotoSpecies(),
    loadAlbum(),
  ]);
  const encounters = album.bySpecies.get(sci)?.length ?? 0;
  return { similar, byPhoto: photoSpecies.has(sci), encounters };
}

export const PageExtrasContext = createContext<PageExtras>({
  similar: [],
  byPhoto: false,
  encounters: 0,
});

export function usePageExtras(): PageExtras {
  return useContext(PageExtrasContext);
}
