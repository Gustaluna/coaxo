'use client';

// What abrirPagina() receives or waits for before it writes the page, beyond the dossier. It is
// ready before SpeciesPage shows, so the page comes complete and the scroll can be restored.

import { createContext, useContext } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { loadSimilar } from './similar';

export type PageExtras = {
  /** "Cantos parecidos". */
  similar: AppSpecies[];
  /** conhecePelaFoto(). */
  byPhoto: boolean;
};

export async function loadPageExtras(sci: string): Promise<PageExtras> {
  const [similar, photoSpecies] = await Promise.all([
    loadSimilar(sci).catch((): AppSpecies[] => []),
    loadPhotoSpecies(),
  ]);
  return { similar, byPhoto: photoSpecies.has(sci) };
}

export const PageExtrasContext = createContext<PageExtras>({ similar: [], byPhoto: false });

export function usePageExtras(): PageExtras {
  return useContext(PageExtrasContext);
}
