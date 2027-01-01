// fotoDe() of album.js: the photo the person chose; with no choice, their newest; with none, the
// one of the app.

import { loadThumbnail } from '@/photos/species-photos';
import { readPhoto } from '@/storage/read.ts';
import type { Encounter } from '@/storage/types.ts';
import type { Card } from './collection';
import { readCovers } from './covers';

/** Who took a photo that is not of the person. */
export type PhotoSource = { id: number; autor: string; lic: string };

export type StickerPhoto = {
  url: string;
  /** A blob of the device, to be released after it is drawn. */
  mine: boolean;
  focus?: [number, number];
  source: PhotoSource | null;
};

export async function loadStickerPhoto(
  sci: string,
  card: Card | undefined,
  encounters: Encounter[],
): Promise<StickerPhoto | null> {
  const chosen = readCovers()[sci];
  const id = chosen === 'app' ? null : chosen || encounters.filter((e) => e.foto).at(-1)?.foto;
  if (id) {
    const photo = await readPhoto(id).catch(() => null);
    if (photo) {
      return {
        url: URL.createObjectURL(photo.corte),
        mine: true,
        source: photo.de ?? null,
      };
    }
  }
  const ours = card ? await loadThumbnail({ sci, inat: card.inat }).catch(() => null) : null;
  return ours
    ? { url: ours.cartao || ours.media || ours.mini, mine: false, focus: ours.foco, source: ours }
    : null;
}
