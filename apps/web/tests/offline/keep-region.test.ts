// "Guardar tudo daqui" against guardar() of perto.js, guardarFotos() of fotos.js, guardarCantos()
// of cantos.js and guardarOlho() of foto.js: the same requests, texts and contents of the cache,
// for the species of Recife.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { toRegion } from '@/region/region';
import { situationsAt } from '@/region/situations';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';
import { openLegacyPlaceModel } from '../model/legacy-place-model';

const ORIGIN = 'https://site.test';
const RECIFE: Place = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
const ASK = 'Guardar tudo daqui para usar sem internet';
const KEPT = 'Guardado para usar sem internet';
const FAILED = 'Não consegui guardar agora';

let species: AppSpecies[];

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readLegacy(shortPath(url))));
  const all = await loadAppSpecies();
  const chances = await (await openLegacyPlaceModel(all.length))({ ...RECIFE, week: 48 });
  const situations = await situationsAt(all, RECIFE, chances);
  species = toRegion(RECIFE, all, situations, chances).here.map((one) => one.species);
}, 60_000);

afterAll(() => {
  vi.unstubAllGlobals();
});

const shortPath = (url: string) => new URL(url, ORIGIN).pathname.replace('/coaxo/', '');

type Device = {
  requests: string[];
  kept: Map<string, string>;
  storage: Map<string, string>;
  /** Makes the model of the photos fail to arrive. */
  offline: boolean;
  /** Called at each request, to change things in the middle of the work. */
  during: (request: string) => void;
};

let device: Device;

/** The device and the internet of one run, from empty. */
function freshDevice(): void {
  device = {
    requests: [],
    kept: new Map(),
    storage: new Map(),
    offline: false,
    during: () => undefined,
  };
  const cache = {
    match: async (key: string) => {
      const text = device.kept.get(key);
      return text === undefined ? undefined : new Response(text);
    },
    put: async (key: string, response: Response) => {
      device.kept.set(key, await response.text());
    },
  };
  vi.stubGlobal('caches', { open: async () => cache, match: cache.match });
  vi.stubGlobal('location', { origin: ORIGIN });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => device.storage.get(key) ?? null,
    setItem: (key: string, value: string) => device.storage.set(key, value),
  });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input, ORIGIN);
    const request = url.href.replace(`${ORIGIN}/coaxo/`, '');
    // The data files are read once by each app, at different moments: they are not compared.
    if (!request.startsWith('dados/')) {
      device.requests.push(decodeURIComponent(request));
    }
    device.during(request);
    if (url.hostname === 'api.inaturalist.org') {
      const ids = /taxa\/([\d,]+)/.exec(decodeURIComponent(url.pathname))?.[1] ?? '';
      const results = ids.split(',').map((id) => ({
        id: Number(id),
        taxon_photos: [
          {
            photo: {
              id: Number(id) * 10,
              license_code: 'cc-by',
              attribution_name: `Pessoa ${id}`,
              url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/square.jpg`,
            },
          },
        ],
      }));
      return Response.json({ results });
    }
    if (url.origin !== ORIGIN) {
      return new Response(`photo ${url.pathname}`);
    }
    if (/\.(mp3|onnx)$/.test(url.pathname)) {
      if (device.offline && url.pathname.endsWith('.onnx')) {
        throw new TypeError('offline');
      }
      return new Response('heavy');
    }
    return new Response(new Uint8Array(await fileOf(url.pathname)));
  });
}

async function fileOf(pathname: string): Promise<Buffer> {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const { LEGACY_DIR } = await import('../lib/legacy-source');
  return readFileSync(resolve(LEGACY_DIR, pathname.replace('/coaxo/', '')));
}

type Button = { hidden: boolean; textContent: string; disabled: boolean; onclick(): Promise<void> };

/** guardar() of perto.js with the real functions of fotos.js, cantos.js and foto.js. */
function legacyButton(place: { lugar: Place | null }, texts: string[]): Button {
  let text = '';
  const button = {
    hidden: false,
    disabled: false,
    get textContent() {
      return text;
    },
    set textContent(next: string) {
      text = next;
      texts.push(next);
    },
  } as Button;
  const address = `"${ORIGIN}/coaxo/x.js"`;
  const photos = readLegacy('fotos.js')
    .replace(/^import .*$/m, '')
    .replace(/^export /gm, '')
    .replaceAll('import.meta.url', address);
  const songs = sliceLegacy('cantos.js', 'export async function guardarCantos', '\n}\n');
  const model = sliceLegacy('foto.js', 'export async function guardarOlho', '\n');
  const keep = sliceLegacy('perto.js', '  function guardar(quais)', '  return { abrir');
  const code = `${photos}
    const PACOTES = false, aqui = nome => new URL(nome, ${address}).href, lista = () => dados('cantos');
    ${`${songs}\n}\n${model}`.replace(/export /g, '').replaceAll('import.meta.url', address)}
    ${keep}
    return guardar;`;
  const data = async (name: string) => JSON.parse(readLegacy(`dados/${name}.json`));
  const stored = (key: string) => device.storage.get(`coaxo-${key}`);
  const guardar = new Function('dados', 'app', 'prefs', '$', 'lembrar', 'anotar', code)(
    data,
    {
      especies: () => species,
      indice: () => new Map(species.map((one, i) => [one.sci, i])),
    },
    place,
    () => button,
    (key: string, other: string) => JSON.parse(stored(key) ?? 'null') ?? other,
    (key: string, value: unknown) => device.storage.set(`coaxo-${key}`, JSON.stringify(value)),
  ) as (scis: string[]) => void;
  guardar(species.map((one) => one.sci));
  return button;
}

/** A new copy of the modules of the new app, so that no cache in memory is left. */
async function newApp() {
  vi.resetModules();
  const region = await import('@/offline/keep-region');
  const preferences = await import('@/preferences/preferences');
  const texts: string[] = [];
  return {
    ...region,
    preferences,
    texts,
    /** Reads the button as React would. */
    button: () => {
      let read = { text: '', busy: false };
      renderToStaticMarkup(
        createElement(() => {
          read = region.useKeepButton();
          return null;
        }),
      );
      return read;
    },
  };
}

beforeEach(() => {
  freshDevice();
});

describe('keeping the region of Recife', () => {
  it('asks, writes and keeps what the current app does', async () => {
    const legacyTexts: string[] = [];
    const legacy = legacyButton({ lugar: RECIFE }, legacyTexts);
    await legacy.onclick();
    const current = { ...device, requests: [...device.requests].sort() };

    freshDevice();
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    app.resetKeepButton(RECIFE);
    const first = app.button();
    const seen = [first.text];
    device.during = () => void seen.push(app.button().text);
    await app.keepRegion(species);
    const end = app.button();

    // The files of the shared folders are asked by relative addresses in both.
    expect([...device.requests].sort()).toEqual(current.requests);
    expect([...device.kept].sort()).toEqual([...current.kept].sort());
    expect(device.kept.size).toBeGreaterThan(20);
    expect(device.storage.get('coaxo-fotos')).toBe(current.storage.get('coaxo-fotos'));
    expect(first).toEqual({ text: ASK, busy: false });
    expect(end).toEqual({ text: KEPT, busy: false });
    expect(legacyTexts.at(-1)).toBe(KEPT);
    // Every text seen on the way was one of the current app.
    for (const text of seen) {
      expect(legacyTexts).toContain(text);
    }
    expect(new Set(seen).size).toBeGreaterThan(5);
  }, 60_000);

  it('asks the photo model first, the songs and then the credits and the photos', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    await app.keepRegion(species);

    const at = (part: string) => device.requests.findIndex((one) => one.includes(part));
    expect(at('modelo/olho.json')).toBe(0);
    expect(at('modelo/olho.onnx?v=')).toBe(1);
    expect(at('cantos/')).toBe(2);
    expect(at('api.inaturalist.org')).toBeGreaterThan(at('cantos/'));
    expect(at('/medium.jpg')).toBeGreaterThan(at('api.inaturalist.org'));
  }, 60_000);

  it('is busy from the tap until the end, with the same text while the model comes', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    app.resetKeepButton(RECIFE);
    const work = app.keepRegion(species);
    expect(app.button()).toEqual({ text: ASK, busy: true });
    await work;
    expect(app.button().busy).toBe(false);
  }, 60_000);

  it('fails, and takes another tap, when the model of the photos does not arrive', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    device.offline = true;
    await app.keepRegion(species);
    expect(app.button()).toEqual({ text: FAILED, busy: false });
    expect(device.storage.has('coaxo-fotos')).toBe(false);
  });

  it('fails when the place is removed in the middle', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    device.during = (request) => {
      if (request.startsWith('cantos/')) {
        app.preferences.savePreference('lugar', null);
      }
    };
    await app.keepRegion(species);
    expect(app.button()).toEqual({ text: FAILED, busy: false });
    expect(device.storage.has('coaxo-fotos')).toBe(false);
  }, 60_000);

  it('writes the name of the place of the end, not of the start', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    device.during = (request) => {
      if (request.startsWith('cantos/')) {
        app.preferences.savePreference('lugar', { ...RECIFE, nome: 'Manaus, AM' });
      }
    };
    await app.keepRegion(species);
    expect(device.storage.get('coaxo-fotos')).toBe('"Manaus, AM"');
  }, 60_000);

  it('starts over with a new list, and the old work writes over it', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    let reset: unknown;
    device.during = (request) => {
      if (request.startsWith('cantos/') && !reset) {
        app.resetKeepButton(RECIFE);
        reset = app.button();
      }
    };
    await app.keepRegion(species);
    expect(reset).toEqual({ text: ASK, busy: false });
    expect(app.button()).toEqual({ text: KEPT, busy: false });
  }, 60_000);

  it('says it is kept when a new list is of the place kept', async () => {
    const app = await newApp();
    device.storage.set('coaxo-fotos', JSON.stringify(RECIFE.nome));
    app.resetKeepButton(RECIFE);
    expect(app.button().text).toBe(KEPT);
    app.resetKeepButton({ ...RECIFE, nome: 'Manaus, AM' });
    expect(app.button().text).toBe(ASK);
  });

  it('goes on when a photo or a song fails', async () => {
    const app = await newApp();
    app.preferences.savePreference('lugar', RECIFE);
    device.during = (request) => {
      if (request.includes('/medium.jpg') || request.startsWith('cantos/')) {
        throw new TypeError('offline');
      }
    };
    await app.keepRegion(species);
    expect(app.button()).toEqual({ text: KEPT, busy: false });
  }, 60_000);
});
