// What fotos.js asks iNaturalist. Only the number or the name of a species goes out.

import { LICENSES } from '@/lib/photo-credits';
import type { SpeciesPhoto } from './species-photos';

const API = 'https://api.inaturalist.org/v2/';
const OPEN = Object.keys(LICENSES).join(',');
const PHOTO_FIELDS = 'photo:(id:!t,license_code:!t,attribution_name:!t,url:!t)';
// As in the current app: how long to wait for an answer.
const TIMEOUT_MS = 9000;
// Requests that arrive almost together go out as one, for up to BATCH_SIZE species, and the
// next one only after PAUSE_MS: at most one per second, as iNaturalist asks.
const GATHER_MS = 80;
const PAUSE_MS = 1100;
const BATCH_SIZE = 30;

type RemotePhoto = {
  id: number;
  url: string;
  license_code: string;
  attribution_name?: string;
};

export async function askInat<T>(path: string): Promise<T> {
  const response = await fetch(API + path, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`iNaturalist ${response.status}`);
  }
  return response.json() as Promise<T>;
}

/** The same photo in three sizes: 240, 500 and 1,024 pixels. */
function fromInat(photo: RemotePhoto): SpeciesPhoto {
  const url = (size: string) => photo.url.replace(/\/square\./, `/${size}.`);
  return {
    id: photo.id,
    autor: photo.attribution_name || 'autor no iNaturalist',
    lic: photo.license_code,
    mini: url('small'),
    media: url('medium'),
    grande: url('large'),
    foco: [0.5, 0.5],
  };
}

/** The photos saved on the device by the current app. Not read until E6. */
function readSavedPhotos(_id: number): Promise<SpeciesPhoto[] | null> {
  return Promise.resolve(null);
}

type Waiting = { ok(photos: SpeciesPhoto[]): void; fail(error: unknown): void };

const asked = new Map<number, Promise<SpeciesPhoto[]>>();
const queue = new Map<number, Waiting>();
let scheduled: ReturnType<typeof setTimeout> | null = null;

/** pedirLote(): the open photos on the cover of a species, by its iNaturalist number. */
export function loadTaxonPhotos(id: number): Promise<SpeciesPhoto[]> {
  const known = asked.get(id);
  if (known) {
    return known;
  }
  const pending = (async () => {
    const saved = await readSavedPhotos(id);
    if (saved) {
      return saved;
    }
    return new Promise<SpeciesPhoto[]>((ok, fail) => {
      queue.set(id, { ok, fail });
      if (scheduled === null) {
        scheduled = setTimeout(sendBatch, GATHER_MS);
      }
    });
  })();
  asked.set(id, pending);
  pending.catch(() => asked.delete(id));
  return pending;
}

type TaxaAnswer = { results: { id: number; taxon_photos?: { photo?: RemotePhoto }[] }[] };

async function sendBatch(): Promise<void> {
  scheduled = null;
  const batch = [...queue].slice(0, BATCH_SIZE);
  for (const [id] of batch) {
    queue.delete(id);
  }
  if (queue.size) {
    scheduled = setTimeout(sendBatch, PAUSE_MS);
  }
  try {
    const ids = batch.map(([id]) => id).join(',');
    const { results } = await askInat<TaxaAnswer>(
      `taxa/${ids}?per_page=30&fields=(id:!t,taxon_photos:(${PHOTO_FIELDS}))`,
    );
    const byId = new Map(results.map((one) => [one.id, one]));
    for (const [id, { ok }] of batch) {
      const photos = (byId.get(id)?.taxon_photos ?? []).map((one) => one.photo);
      ok(openPhotos(photos).slice(0, 6));
    }
  } catch (error) {
    for (const [, { fail }] of batch) {
      fail(error);
    }
  }
}

function openPhotos(photos: (RemotePhoto | undefined)[]): SpeciesPhoto[] {
  return photos
    .filter((one): one is RemotePhoto => Boolean(one?.url && LICENSES[one.license_code]))
    .map(fromInat);
}

type ObservationsAnswer = { results: { photos: RemotePhoto[] }[] };

/** The first photo of each of the best confirmed observations, for a cover with none open. */
export async function loadObservationPhotos(id: number): Promise<SpeciesPhoto[]> {
  const { results } = await askInat<ObservationsAnswer>(
    `observations?taxon_id=${id}&photos=true&quality_grade=research&photo_license=${OPEN}` +
      '&order_by=votes&per_page=6' +
      '&fields=(photos:(id:!t,license_code:!t,attribution_name:!t,url:!t))',
  );
  return results
    .flatMap((observation) => observation.photos.slice(0, 1))
    .filter((photo) => LICENSES[photo.license_code])
    .map(fromInat);
}

const numbers = new Map<string, number | null>();

type NamesAnswer = { results: { id: number; name: string }[] };

/**
 * numeroNoInat(): the number of a species on iNaturalist. Without one in the model, or with
 * byName (the species changed number there), it is looked up by the scientific name.
 */
export async function inatNumber(
  species: { sci: string; inat?: number },
  byName = false,
): Promise<number | null> {
  const { sci, inat } = species;
  if (inat && !byName && !numbers.has(sci)) {
    return inat;
  }
  if (numbers.has(sci)) {
    return numbers.get(sci) ?? null;
  }
  const { results } = await askInat<NamesAnswer>(
    `taxa?q=${encodeURIComponent(sci)}&rank=species&per_page=5` +
      '&fields=(id:!t,name:!t,ancestor_ids:!t)',
  );
  const found = results.find((one) => one.name === sci)?.id || null;
  numbers.set(sci, found);
  return found;
}
