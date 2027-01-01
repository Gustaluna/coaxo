// The photos of fotos.js: the ones that come with the app and, for the others, iNaturalist.

import { loadData } from '@/lib/app-data';
import { sharedUrl } from '@/lib/site-paths';
import { inatNumber, loadObservationPhotos, loadTaxonPhotos } from './inat';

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

let bundled: Map<string, SpeciesPhoto> | undefined;

/** prontas(): the photos of dados/fotos.json, that work offline. */
export async function bundledPhotos(): Promise<Map<string, SpeciesPhoto>> {
  // As in the current app, a failure leaves the list empty until the app is opened again.
  bundled ??= new Map(
    Object.entries(await loadData<Bundled>('fotos').catch((): Bundled => ({}))).map(
      ([sci, photo]) => {
        const media = sharedUrl(`fotos/${photo.id}.webp`);
        const mini = sharedUrl(`fotos/${photo.id}m.webp`);
        return [sci, { ...photo, mini, media, grande: media, local: true }];
      },
    ),
  );
  return bundled;
}

// dados/miniaturas.json: where the square photo of a species is, inside a ".pac" file.
type Slices = Record<
  string,
  [pack: string, start: number, size: number, id: number, autor: string, lic: string]
>;

const packs = new Map<string, Promise<ArrayBuffer>>();
const squares = new Map<string, Promise<SpeciesPhoto | null>>();

/** Each ".pac" file holds many photos one after the other, and is downloaded once. */
function loadPack(name: string): Promise<ArrayBuffer> {
  let pending = packs.get(name);
  if (!pending) {
    pending = fetch(sharedUrl(`fotos/${name}.pac`))
      .then((response) => {
        if (!response.ok) {
          throw new Error('fotos');
        }
        return response.arrayBuffer();
      })
      .catch((error: unknown) => {
        packs.delete(name);
        throw error;
      });
    packs.set(name, pending);
  }
  return pending;
}

async function cutSquare(sci: string): Promise<SpeciesPhoto | null> {
  const slices = await loadData<Slices>('miniaturas').catch((): Slices => ({}));
  const slice = slices[sci];
  if (!slice) {
    return null;
  }
  const [pack, start, size, id, autor, lic] = slice;
  const bytes = (await loadPack(pack)).slice(start, start + size);
  // Never revoked, as in the current app: the address stays in use by the lists.
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
  const foco: [number, number] = [0.5, 0.5];
  return { id, autor, lic, mini: url, cartao: url, media: url, grande: url, foco, local: true };
}

/** noPacote(): one square photo of each species, for the lists and the cards. */
export function squarePhoto(sci: string): Promise<SpeciesPhoto | null> {
  let pending = squares.get(sci);
  if (!pending) {
    pending = cutSquare(sci).catch(() => {
      squares.delete(sci);
      return null;
    });
    squares.set(sci, pending);
  }
  return pending;
}

/** miniatura(): one photo for the lists, or null. */
export async function loadThumbnail(species: Wanted): Promise<SpeciesPhoto | null> {
  const square = await squarePhoto(species.sci);
  if (square) {
    return square;
  }
  const photo = (await bundledPhotos()).get(species.sci);
  if (photo) {
    return photo;
  }
  return species.inat ? (await loadTaxonPhotos(species.inat))[0] || null : null;
}

/** fotosDe(): every photo of the species page, at most 6. */
export async function loadPhotos(
  species: Wanted,
): Promise<{ photos: SpeciesPhoto[]; failed: boolean }> {
  const mine = (await bundledPhotos()).get(species.sci);
  let others: SpeciesPhoto[] = [];
  let failed = false;
  try {
    let id = await inatNumber(species);
    if (id) {
      others = await loadTaxonPhotos(id);
    }
    // The species changed number over there.
    if (species.inat && !mine && !others.length) {
      const found = await inatNumber(species, true);
      if (found && found !== id) {
        id = found;
        others = await loadTaxonPhotos(id);
      }
    }
    // The photos on the cover are all closed: look in the confirmed observations.
    if (id && !mine && !others.length) {
      others = await loadObservationPhotos(id);
    }
  } catch {
    // Offline or iNaturalist down: what comes with the app is still shown.
    failed = true;
  }
  // Without internet, the square one that comes with the app is enough.
  const ours = mine || (others.length ? null : await squarePhoto(species.sci));
  const rest = others.filter((photo) => photo.id !== mine?.id);
  return { photos: [...(ours ? [ours] : []), ...rest].slice(0, 6), failed };
}
