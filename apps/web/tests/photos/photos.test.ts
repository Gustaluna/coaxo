import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_DIR, readLegacy } from '../lib/legacy-source';
import { legacyPhotos, type Photos } from './legacy-photos';

type Wanted = { sci: string; inat?: number };
type Photo = { id: number; license_code: string | null };
/** What the fake iNaturalist answers about each species. */
type World = {
  covers?: Record<number, Photo[]>;
  names?: Record<string, number>;
  observations?: Record<number, Photo[]>;
  sounds?: unknown[];
  offline?: boolean;
};

const json = (path: string) => JSON.parse(readLegacy(path));
const bundled: Record<string, unknown> = json('dados/fotos.json');
const squares: Record<string, unknown> = json('dados/miniaturas.json');
const model: Required<Wanted>[] = json('modelo/especies.json').especies.filter(
  (one: Wanted) => one.inat,
);

function find(wanted: (one: Wanted) => boolean): Required<Wanted> {
  const found = model.find(wanted);
  if (!found) {
    throw new Error('no such species in the data');
  }
  return found;
}

const inApp = find((one) => one.sci in bundled);
const onlyPack = find((one) => !(one.sci in bundled) && one.sci in squares);
const onlyInat = find((one) => !(one.sci in bundled) && !(one.sci in squares));

const remote = (id: number, license: string | null): Photo => ({ id, license_code: license });
const full = (photo: Photo) => ({
  ...photo,
  attribution_name: `Pessoa ${photo.id}`,
  url: `https://inat.test/photos/${photo.id}/square.jpg`,
});

const OPEN_COVER = [remote(1, null), remote(2, 'cc-by'), remote(3, 'cc0'), remote(4, 'cc-by-nd')];

let requests: string[] = [];
let blobs: Blob[] = [];

function serve(world: World) {
  requests = [];
  blobs = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    blobs.push(blob as Blob);
    return `blob:${blobs.length}`;
  });
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const url = String(input);
    const file = /\/coaxo\/((dados|fotos)\/.+)$/.exec(url)?.[1];
    if (file) {
      if (file.endsWith('.pac')) {
        requests.push(file);
        return new Response(readFileSync(resolve(LEGACY_DIR, file)));
      }
      return new Response(readLegacy(file));
    }
    const path = decodeURIComponent(url.replace('https://api.inaturalist.org/v2/', ''));
    requests.push(`${Date.now()} ${path}`);
    if (world.offline) {
      throw new TypeError('offline');
    }
    const answer = (results: unknown[]) => Response.json({ results });
    const batch = /^taxa\/([\d,]+)/.exec(path)?.[1];
    if (batch) {
      return answer(
        batch.split(',').map((id) => ({
          id: Number(id),
          taxon_photos: (world.covers?.[Number(id)] ?? []).map((p) => ({ photo: full(p) })),
        })),
      );
    }
    const name = /^taxa\?q=([^&]+)/.exec(path)?.[1];
    if (name) {
      const id = world.names?.[name];
      return answer(id ? [{ id, name }] : []);
    }
    const taxon = Number(/taxon_id=(\d+)/.exec(path)?.[1]);
    if (path.includes('sounds=true')) {
      return answer(world.sounds ?? []);
    }
    return answer((world.observations?.[taxon] ?? []).map((p) => ({ photos: [full(p)] })));
  });
}

async function newPhotos(): Promise<Photos> {
  vi.resetModules();
  const photos = await import('@/photos/species-photos');
  const songs = await import('@/photos/internet-songs');
  return {
    miniatura: photos.loadThumbnail,
    fotosDe: photos.loadPhotos,
    cantosDe: songs.loadInternetSongs,
  };
}

/** Runs the same steps on one app, with a clock that starts at zero. */
async function record(app: Photos, world: World, steps: (app: Photos) => Promise<unknown>[]) {
  vi.useFakeTimers({ now: 0, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  serve(world);
  let done = false;
  const all = Promise.allSettled(steps(app)).finally(() => {
    done = true;
  });
  // The files are read in real time; only the waits of the batches use the fake clock.
  while (!done) {
    await new Promise((next) => setImmediate(next));
    await vi.advanceTimersByTimeAsync(vi.getTimerCount() ? 10 : 0);
  }
  const results = (await all).map((one) =>
    one.status === 'fulfilled' ? one.value : String(one.reason),
  );
  vi.useRealTimers();
  const bytes = await Promise.all(blobs.map(async (b) => Buffer.from(await b.arrayBuffer())));
  // The addresses and the names of the fields are the only things that differ.
  const text = JSON.stringify(results)
    .replaceAll('"/coaxo/fotos/', '"fotos/')
    .replaceAll('"fotos":', '"photos":')
    .replaceAll('"falhou":', '"failed":');
  return { requests, results: JSON.parse(text), bytes };
}

async function compare(world: World, steps: (app: Photos) => Promise<unknown>[]) {
  const legacy = await record(legacyPhotos(), world, steps);
  const current = await record(await newPhotos(), world, steps);
  expect(current.requests).toEqual(legacy.requests);
  expect(current.results).toEqual(legacy.results);
  expect(current.bytes).toEqual(legacy.bytes);
  return current;
}

const page = (species: Wanted) => (app: Photos) => [app.fotosDe(species)];

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the same requests, order and photos as fotos.js', () => {
  it('photo in the app: it comes first, then the open ones of the cover', async () => {
    const got = await compare({ covers: { [inApp.inat]: OPEN_COVER } }, page(inApp));
    expect(got.results[0].photos).toHaveLength(3);
    expect(got.results[0].photos[0].local).toBe(true);
  });

  it('only in the pack, with nothing on the internet', async () => {
    const got = await compare({}, page(onlyPack));
    expect(got.results[0].photos).toHaveLength(1);
    expect(got.bytes).toHaveLength(1);
  });

  it('only on the internet', async () => {
    const got = await compare({ covers: { [onlyInat.inat]: OPEN_COVER } }, page(onlyInat));
    expect(got.results[0].photos.map((p: { id: number }) => p.id)).toEqual([2, 3]);
  });

  it('a species that changed number', async () => {
    const world = { names: { [onlyInat.sci]: 999 }, covers: { 999: OPEN_COVER } };
    const got = await compare(world, page(onlyInat));
    expect(got.results[0].photos).toHaveLength(2);
  });

  it('a closed cover: the observations', async () => {
    const world = {
      covers: { [onlyInat.inat]: [remote(1, null)] },
      observations: { [onlyInat.inat]: [remote(7, 'cc-by-sa'), remote(8, null)] },
    };
    const got = await compare(world, page(onlyInat));
    expect(got.results[0].photos.map((p: { id: number }) => p.id)).toEqual([7]);
  });

  it('nothing free', async () => {
    const got = await compare({}, page(onlyInat));
    expect(got.results[0]).toEqual({ photos: [], failed: false });
  });

  it('a species without a number, known by its name', async () => {
    const world = { names: { 'Genus novus': 55 }, covers: { 55: OPEN_COVER } };
    await compare(world, page({ sci: 'Genus novus' }));
    await compare({}, page({ sci: 'Genus novus' }));
  });

  it('offline', async () => {
    for (const species of [inApp, onlyPack, onlyInat]) {
      const got = await compare({ offline: true }, page(species));
      expect(got.results[0].failed).toBe(true);
    }
  });

  it('thumbnails: the pack first, and batches of 30, at most one per 1.1 s', async () => {
    const many = model.filter((one) => !(one.sci in bundled) && !(one.sci in squares)).slice(0, 65);
    const species = [onlyPack, inApp, ...many, { sci: 'Genus novus' }];
    const covers = Object.fromEntries(many.map((one) => [one.inat, OPEN_COVER]));
    const got = await compare({ covers }, (app) => species.map((one) => app.miniatura(one)));
    const batches = got.requests.filter((one) => one.includes(' taxa/'));
    expect(batches.map((one) => Number(one.split(' ')[0]))).toEqual([80, 1180, 2280]);
  });

  it('a thumbnail that failed is asked again', async () => {
    const got = await compare({ offline: true }, (app) => {
      const first = app.miniatura(onlyInat);
      return [first, first.catch(() => app.miniatura(onlyInat))];
    });
    expect(got.requests).toHaveLength(2);
  });

  it('the songs: at most 3, only with an open license', async () => {
    const sound = (license: string, url: string | null) => ({
      license_code: license,
      file_url: url,
    });
    const sounds = [
      { id: 1, sounds: [sound('cc-by', null), sound('cc0', 'a.mp3')], user: { login: 'ana' } },
      { id: 2, sounds: [sound('all', 'b.mp3')] },
      { id: 3, place_guess: 'Recife', sounds: [sound('cc-by-nc', 'c.mp3')], user: { name: 'Bia' } },
      { id: 4, sounds: [sound('cc-by', 'd.mp3')] },
      { id: 5, sounds: [sound('cc-by', 'e.mp3')] },
    ];
    const got = await compare({ sounds }, (app) => [app.cantosDe(inApp)]);
    expect(got.results[0]).toHaveLength(3);
    await compare({}, (app) => [app.cantosDe({ sci: 'Genus novus' })]);
    await compare({ offline: true }, (app) => [app.cantosDe(inApp)]);
  });

  it('no cache is created', async () => {
    const open = vi.fn();
    vi.stubGlobal('caches', { open });
    serve({ covers: { [onlyInat.inat]: OPEN_COVER } });
    const app = await newPhotos();
    await app.fotosDe(onlyInat);
    await app.miniatura(onlyInat);
    expect(open).not.toHaveBeenCalled();
  });

  it('takes the photos kept on the device, without asking iNaturalist', async () => {
    const kept = [{ id: 7, autor: 'Pessoa 7', lic: 'cc0', mini: 'm', media: 'd', grande: 'g' }];
    const match = vi.fn(async () => Response.json(kept));
    vi.stubGlobal('caches', { match });
    vi.stubGlobal('location', { origin: 'https://app.test' });
    serve({ covers: { [onlyInat.inat]: OPEN_COVER } });
    const app = await newPhotos();

    expect(await app.miniatura(onlyInat)).toEqual(kept[0]);
    expect(match).toHaveBeenCalledWith(`https://app.test/coaxo/fotos-guardadas/${onlyInat.inat}`, {
      cacheName: 'coaxo-fotos',
    });
    expect(requests.filter((one) => one.includes('taxa/'))).toEqual([]);
  });
});
