// The photos of fotos.js. First version: only the ones that come with the app (dados/fotos.json).

import { loadData } from '@/lib/app-data';
import { sharedUrl } from '@/lib/site-paths';

/** The field names are those of the data. */
export type SpeciesPhoto = {
  id: number;
  autor: string;
  lic: string;
  mini: string;
  cartao?: string;
  media: string;
  grande: string;
  foco: [number, number];
  local?: boolean;
};

type Wanted = { sci: string; inat?: number };

type Bundled = Record<string, { id: number; autor: string; lic: string; foco: [number, number] }>;

async function bundled(sci: string): Promise<SpeciesPhoto | null> {
  const list = await loadData<Bundled>('fotos').catch((): Bundled => ({}));
  const photo = list[sci];
  if (!photo) {
    return null;
  }
  const media = sharedUrl(`fotos/${photo.id}.webp`);
  const mini = sharedUrl(`fotos/${photo.id}m.webp`);
  return { ...photo, mini, media, grande: media, local: true };
}

/** miniatura(): one photo for the lists, or null. */
export function loadThumbnail(species: Wanted): Promise<SpeciesPhoto | null> {
  return bundled(species.sci);
}

/** fotosDe(): every photo of the species page. */
export async function loadPhotos(
  species: Wanted,
): Promise<{ photos: SpeciesPhoto[]; failed: boolean }> {
  const photo = await bundled(species.sci);
  return { photos: photo ? [photo] : [], failed: false };
}
