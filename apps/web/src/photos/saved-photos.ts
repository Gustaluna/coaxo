// The photos kept on the device for a region: guardarFotos() of fotos.js and guardarOlho() of
// foto.js. The cache, its addresses and its contents are those of the current app, so that each
// app reads what the other kept.

import { APP_BASE, sharedUrl } from '@/lib/site-paths';
import { loadTaxonPhotos } from './inat';
import { bundledPhotos, type SpeciesPhoto, squarePhoto } from './species-photos';

const CACHE = 'coaxo-fotos';
// As in the current app: photos downloaded at the same time.
const AT_A_TIME = 4;

/** The cache of the region, to write in; null where the browser has none or refuses it. */
async function openCache(): Promise<Cache | null> {
  return globalThis.caches ? caches.open(CACHE).catch(() => null) : null;
}

/** The address under which the list of photos of an iNaturalist number is kept. */
const listKey = (id: number) => new URL(`${APP_BASE}fotos-guardadas/${id}`, location.origin).href;

/** The list kept by either app, or null. Reading does not create the cache. */
export async function readSavedPhotos(id: number): Promise<SpeciesPhoto[] | null> {
  let saved: Response | undefined;
  try {
    saved = await globalThis.caches?.match(listKey(id), { cacheName: CACHE });
  } catch {
    // A browser that refuses the caches: ask iNaturalist.
  }
  return saved ? (saved.json() as Promise<SpeciesPhoto[]>) : null;
}

/**
 * Keeps one photo of each species of the list, for the places without signal. A photo that fails
 * is skipped; onProgress receives from 0 to 1. Rejects only where nothing can be kept.
 */
export async function savePhotos(
  species: { sci: string; inat?: number }[],
  onProgress: (part: number) => void,
): Promise<void> {
  const cache = await openCache();
  if (!cache) {
    throw new Error('sem lugar para guardar');
  }
  const bundled = await bundledPhotos();
  // The species with a photo in the app need nothing from iNaturalist.
  const missing = species.flatMap(({ sci, inat }) => (inat && !bundled.has(sci) ? [inat] : []));
  // Asking for the square photos downloads their files, which the service worker keeps.
  await Promise.all(species.map(({ sci }) => squarePhoto(sci)));
  // Asks the browser not to clear the data when space runs short.
  navigator.storage?.persist?.().catch(() => {
    // A refusal changes nothing here.
  });
  // The credits first, 30 species per request.
  await Promise.allSettled(missing.map(loadTaxonPhotos));
  let done = 0;
  const keep = async (id: number) => {
    try {
      const photos = await loadTaxonPhotos(id);
      const list = new Response(JSON.stringify(photos), {
        headers: { 'content-type': 'application/json' },
      });
      await cache.put(listKey(id), list);
      const media = photos[0]?.media;
      if (media && !(await cache.match(media))) {
        const response = await fetch(media, { mode: 'cors' });
        if (response.ok) {
          await cache.put(media, response);
        }
      }
    } catch {
      // One photo that fails does not stop the others, and is not told to the person.
    } finally {
      done += 1;
      onProgress(done / missing.length);
    }
  };
  for (let i = 0; i < missing.length; i += AT_A_TIME) {
    await Promise.all(missing.slice(i, i + AT_A_TIME).map(keep));
  }
}

/**
 * Downloads the model of the photos, so that the service worker keeps it. As in the current app,
 * only a request that does not get through rejects.
 */
export async function savePhotoModel(): Promise<void> {
  const info = (await (await fetch(sharedUrl('modelo/olho.json'))).json()) as { versao: string };
  await (await fetch(sharedUrl(`modelo/olho.onnx?v=${info.versao}`))).arrayBuffer();
}
