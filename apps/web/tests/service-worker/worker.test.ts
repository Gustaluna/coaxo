// The program of sw.js, run in a sandbox with a pretend worker, caches and internet.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

const SOURCE = stripTypeScriptTypes(
  readFileSync(resolve(import.meta.dirname, '../../service-worker/worker.ts'), 'utf8'),
);
const BASE = 'https://example.test/coaxo/';
const PHOTO = 'https://inaturalist-open-data.s3.amazonaws.com/photos/1/';
const url = (address: string) => new URL(address, BASE).href;
const hashOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

type Stored = { body: ArrayBuffer; headers: [string, string][] };
type Asked = string | { url: string };
const addressOf = (asked: Asked) => (typeof asked === 'string' ? asked : asked.url);

/** Caches as the browser has them, as far as the worker uses them. */
class FakeCaches {
  readonly all = new Map<string, Map<string, Stored>>();
  /** Makes put fail as a full disk would, for the addresses it matches. */
  full: (address: string) => boolean = () => false;

  async open(name: string) {
    const entries = this.all.get(name) ?? new Map<string, Stored>();
    this.all.set(name, entries);
    return {
      match: async (asked: Asked, options?: { ignoreSearch?: boolean }) => {
        const strip = (a: string) => (options?.ignoreSearch ? (a.split('?')[0] ?? a) : a);
        const wanted = strip(addressOf(asked));
        const found = [...entries].find(([address]) => strip(address) === wanted)?.[1];
        return found && new Response(found.body, { headers: found.headers });
      },
      put: async (asked: Asked, response: Response) => {
        if (this.full(addressOf(asked))) {
          throw new DOMException('no room', 'QuotaExceededError');
        }
        const body = await response.arrayBuffer();
        entries.set(addressOf(asked), { body, headers: [...response.headers] });
      },
      keys: async () => [...entries.keys()].map((address) => ({ url: address })),
      delete: async (asked: Asked) => entries.delete(addressOf(asked)),
    };
  }

  async keys() {
    return [...this.all.keys()];
  }

  async delete(name: string) {
    return this.all.delete(name);
  }

  async seed(name: string, files: Record<string, string>) {
    const cache = await this.open(name);
    for (const [address, body] of Object.entries(files)) {
      await cache.put(url(address), new Response(body));
    }
  }

  /** The texts of a cache, by address relative to the app. */
  contents(name: string): Record<string, string> {
    return Object.fromEntries(
      [...(this.all.get(name) ?? [])].map(([address, { body }]) => [
        address.replace(BASE, ''),
        new TextDecoder().decode(body),
      ]),
    );
  }
}

/** The site: what each address answers; anything else is a 404, and offline nothing answers. */
let site: Record<string, string>;
let offline: boolean;
let redirects: Record<string, string>;
let requests: { address: string; cache: string | undefined }[];
/** Addresses whose connection drops in the middle of the answer. */
let cut: Set<string>;
/** Runs when an address is asked for, for what happens meanwhile. */
let meanwhile: Record<string, () => Promise<void>>;
let caches: FakeCaches;

async function fakeFetch(asked: Asked, options?: { cache?: string }): Promise<Response> {
  const address = addressOf(asked);
  requests.push({ address, cache: options?.cache });
  if (offline) {
    throw new TypeError('Failed to fetch');
  }
  await meanwhile[address]?.();
  const target = redirects[address];
  const body = site[target ?? address];
  // The headers arrive well; reading the body fails.
  const halved = new ReadableStream({
    pull: (controller) => controller.error(new TypeError('network error')),
  });
  const content = cut.has(address) ? halved : (body ?? 'not found');
  const response = new Response(content, { status: body === undefined ? 404 : 200 });
  if (target) {
    Object.defineProperties(response, { redirected: { value: true }, url: { value: target } });
  }
  return response;
}

const BUILD = {
  version: 'new',
  required: ['./', 'dados/fotos.json', 'bichos3d/ra.bin'],
  optional: ['modelo/contraste.bin?v=6', 'fotos/7m.webp'],
  heavy: {
    'bichos3d/ra.bin': hashOf('frog'),
    'modelo/contraste.bin?v=6': hashOf('contrast'),
    'modelo/ouvido.onnx?v=6': hashOf('ear'),
    'modelo/olho.onnx?v=3': hashOf('new eye'),
    'cantos/a-1.mp3': hashOf('new song'),
  },
};

type Listener = (event: unknown) => void;

/** Runs the program once and returns the ways to send it events. */
function startWorker() {
  const listeners: Record<string, Listener> = {};
  const done = { skipped: false, claimed: false };
  const self = {
    location: new URL('sw.js', BASE),
    addEventListener: (type: string, listener: Listener) => {
      listeners[type] = listener;
    },
    skipWaiting: async () => {
      done.skipped = true;
    },
    clients: {
      claim: async () => {
        done.claimed = true;
      },
    },
  };
  const context = createContext({
    self,
    caches,
    fetch: fakeFetch,
    crypto,
    URL,
    Response,
    AbortSignal,
    DOMException,
  });
  runInContext(`const BUILD = ${JSON.stringify(BUILD)};\n${SOURCE}`, context);

  const lifecycle = async (type: string) => {
    let work: Promise<unknown> = Promise.resolve();
    listeners[type]?.({
      waitUntil: (promise: Promise<unknown>) => {
        work = promise;
      },
    });
    await work;
  };

  /** What the worker answers, or null when it leaves the request to the browser. */
  const request = async (
    address: string,
    options: { method?: string; mode?: string; destination?: string } = {},
  ) => {
    let answer: Promise<Response> | null = null;
    const pending: Promise<unknown>[] = [];
    listeners.fetch?.({
      request: { url: url(address), method: 'GET', mode: 'cors', ...options },
      respondWith: (response: Promise<Response>) => {
        answer = response;
      },
      waitUntil: (promise: Promise<unknown>) => pending.push(promise),
    });
    const response = await (answer as Promise<Response> | null);
    await Promise.all(pending);
    return response;
  };

  return {
    done,
    request,
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
  };
}

beforeEach(() => {
  caches = new FakeCaches();
  offline = false;
  redirects = {};
  requests = [];
  cut = new Set();
  meanwhile = {};
  site = Object.fromEntries(
    Object.entries({
      './': 'page',
      'dados/fotos.json': '{}',
      'bichos3d/ra.bin': 'frog',
      'modelo/contraste.bin?v=6': 'contrast',
      'modelo/ouvido.onnx?v=6': 'ear',
      'modelo/olho.onnx?v=3': 'new eye',
      'cantos/a-1.mp3': 'new song',
      'fotos/7m.webp': 'photo',
    }).map(([address, body]) => [url(address), body]),
  );
});

describe('installing', () => {
  it('keeps what is required and optional, heavy files apart, asking the site anew', async () => {
    const worker = startWorker();
    await worker.install();

    expect(caches.contents('coaxo-app-new')).toEqual({
      '': 'page',
      'dados/fotos.json': '{}',
      'fotos/7m.webp': 'photo',
    });
    expect(caches.contents('coaxo-heavy')).toEqual({
      'bichos3d/ra.bin': 'frog',
      'modelo/contraste.bin?v=6': 'contrast',
    });
    expect(requests.every((request) => request.cache === 'no-cache')).toBe(true);
    expect(worker.done.skipped).toBe(true);
  });

  it('is cancelled when a required file fails', async () => {
    delete site[url('dados/fotos.json')];
    await caches.seed('coaxo-10-2', { 'modelo/ouvido.onnx?v=6': 'ear' });
    const worker = startWorker();

    await expect(worker.install()).rejects.toThrow('dados/fotos.json');
    expect(worker.done.skipped).toBe(false);
    expect(caches.contents('coaxo-10-2')).toEqual({ 'modelo/ouvido.onnx?v=6': 'ear' });
  });

  it.each(['dados/fotos.json', 'bichos3d/ra.bin'])(
    'is cancelled when the connection drops in the middle of %s',
    async (address) => {
      cut.add(url(address));
      const worker = startWorker();

      await expect(worker.install()).rejects.toThrow('network error');
      expect(worker.done.skipped).toBe(false);
    },
  );

  it('is cancelled when a heavy required file arrives with another content', async () => {
    site[url('bichos3d/ra.bin')] = 'another version';
    const worker = startWorker();

    await expect(worker.install()).rejects.toThrow('bichos3d/ra.bin');
    expect(worker.done.skipped).toBe(false);
  });

  it('keeps what the current app stored while the new one was installing', async () => {
    await caches.seed('coaxo-10-2', { 'app.js': 'code' });
    // A song played during the last download of the installation.
    meanwhile[url('fotos/7m.webp')] = () =>
      caches.seed('coaxo-10-2', { 'cantos/a-1.mp3': 'new song' });
    await startWorker().install();

    expect(caches.contents('coaxo-heavy')['cantos/a-1.mp3']).toBe('new song');
  });

  it('goes on when an optional file fails', async () => {
    delete site[url('fotos/7m.webp')];
    const worker = startWorker();
    await worker.install();

    expect(worker.done.skipped).toBe(true);
    expect(caches.contents('coaxo-app-new')).not.toHaveProperty(['fotos/7m.webp']);
  });

  it('goes on when there is no room to copy what is heavy', async () => {
    await caches.seed('coaxo-10-2', {
      'modelo/ouvido.onnx?v=6': 'ear',
      'modelo/olho.onnx?v=3': 'new eye',
    });
    caches.full = (address) => address.includes('modelo/');
    const worker = startWorker();
    await worker.install();

    expect(worker.done.skipped).toBe(true);
    expect(caches.contents('coaxo-heavy')).toEqual({ 'bichos3d/ra.bin': 'frog' });
  });

  it('does not download again a required heavy file that the device has', async () => {
    await caches.seed('coaxo-10-2', { 'bichos3d/ra.bin': 'frog' });
    await startWorker().install();

    expect(requests.map((r) => r.address)).not.toContain(url('bichos3d/ra.bin'));
    expect(caches.contents('coaxo-heavy')['bichos3d/ra.bin']).toBe('frog');
  });

  it('downloads a required heavy file whose stored copy has changed', async () => {
    await caches.seed('coaxo-10-2', { 'bichos3d/ra.bin': 'old frog' });
    await startWorker().install();

    expect(caches.contents('coaxo-heavy')['bichos3d/ra.bin']).toBe('frog');
  });

  it('takes over even with no room for anything heavy', async () => {
    caches.full = (address) => /\.(onnx|bin|wasm|pac|mp3)(\?|$)/.test(address);
    const worker = startWorker();
    await worker.install();

    expect(worker.done.skipped).toBe(true);
    expect(caches.contents('coaxo-heavy')).toEqual({});
  });

  it('copies from the current app what has not changed, without downloading it', async () => {
    await caches.seed('coaxo-10-2', {
      'modelo/ouvido.onnx?v=6': 'ear',
      'cantos/a-1.mp3': 'old song',
      'cantos/gone.mp3': 'song',
      'app.js': 'code',
    });
    await startWorker().install();

    expect(caches.contents('coaxo-heavy')).toEqual({
      'bichos3d/ra.bin': 'frog',
      'modelo/contraste.bin?v=6': 'contrast',
      'modelo/ouvido.onnx?v=6': 'ear',
    });
    const asked = requests.map((request) => request.address);
    expect(asked).not.toContain(url('modelo/ouvido.onnx?v=6'));
    expect(asked).not.toContain(url('cantos/a-1.mp3'));
  });

  it('drops from the heavy cache what is not of this version', async () => {
    await caches.seed('coaxo-heavy', {
      'modelo/ouvido.onnx?v=6': 'ear',
      'modelo/ouvido.onnx?v=5': 'old ear',
      'cantos/a-1.mp3': 'old song',
    });
    await startWorker().install();

    expect(Object.keys(caches.contents('coaxo-heavy')).sort()).toEqual([
      'bichos3d/ra.bin',
      'modelo/contraste.bin?v=6',
      'modelo/ouvido.onnx?v=6',
    ]);
    expect(requests.map((r) => r.address)).not.toContain(url('modelo/ouvido.onnx?v=6'));
  });

  it.each([
    ['coaxo-10-2', 'modelo/olho.onnx?v=2'],
    ['coaxo-heavy', 'modelo/olho.onnx?v=2'],
  ])('downloads the new photo model when %s had an older one', async (cache, address) => {
    await caches.seed(cache, { [address]: 'old eye' });
    await startWorker().install();

    expect(caches.contents('coaxo-heavy')['modelo/olho.onnx?v=3']).toBe('new eye');
  });

  it('does not download the photo model for who never had it', async () => {
    await startWorker().install();

    expect(requests.map((r) => r.address)).not.toContain(url('modelo/olho.onnx?v=3'));
  });
});

describe('activating', () => {
  it('deletes only older versions and the caches of the current app', async () => {
    const kept = ['coaxo-fotos', 'coaxo-heavy', 'coaxo-outro', 'meu-coaxo-10', 'outro-app'];
    for (const name of ['coaxo-10-2', 'coaxo-9', 'coaxo-app-old', ...kept]) {
      await caches.seed(name, { 'fotos/7m.webp': name });
    }
    const worker = startWorker();
    await worker.install();
    await worker.activate();

    expect([...caches.all.keys()].sort()).toEqual([...kept, 'coaxo-app-new'].sort());
    for (const name of ['coaxo-fotos', 'outro-app']) {
      expect(caches.contents(name)).toEqual({ 'fotos/7m.webp': name });
    }
    expect(worker.done.claimed).toBe(true);
  });
});

describe('answering', () => {
  it('leaves alone what is not a GET', async () => {
    expect(await startWorker().request('./', { method: 'POST' })).toBeNull();
  });

  it('leaves alone other addresses', async () => {
    expect(await startWorker().request('https://api.gbif.org/v1/map')).toBeNull();
  });

  it.each(['small', 'medium', 'large'])('gives the saved medium photo for %s', async (size) => {
    await caches.seed('coaxo-fotos', { [`${PHOTO}medium.jpg`]: 'saved' });
    const response = await startWorker().request(`${PHOTO}${size}.jpg`);

    expect(await response?.text()).toBe('saved');
    expect(requests).toEqual([]);
  });

  it('goes to the internet for a photo not saved, and stores nothing', async () => {
    site[`${PHOTO}large.jpg`] = 'large';
    const response = await startWorker().request(`${PHOTO}large.jpg`);

    expect(await response?.text()).toBe('large');
    expect(caches.contents('coaxo-fotos')).toEqual({});
  });

  it.each([
    ['modelo/ouvido.onnx?v=6', 'coaxo-heavy'],
    ['bichos3d/ra.bin', 'coaxo-heavy'],
    ['vendor/ort/ort.wasm', 'coaxo-heavy'],
    ['dados/x.pac', 'coaxo-heavy'],
    ['cantos/a-1.mp3', 'coaxo-heavy'],
    ['fontes/a.woff2', 'coaxo-app-new'],
    ['fotos/7.webp', 'coaxo-app-new'],
    ['vendor/ort/ort.mjs', 'coaxo-app-new'],
    ['_next/static/chunks/a.js', 'coaxo-app-new'],
  ])('looks for %s in %s before the internet', async (address, cache) => {
    site[url(address)] = 'from the site';
    const worker = startWorker();
    expect(await (await worker.request(address))?.text()).toBe('from the site');
    expect(caches.contents(cache)).toEqual({ [address]: 'from the site' });

    offline = true;
    requests = [];
    expect(await (await worker.request(address))?.text()).toBe('from the site');
    expect(requests).toEqual([]);
  });

  it('gives a worker a response with no address, so that it keeps what follows "#"', async () => {
    const address = '_next/static/chunks/w.js';
    site[url(address)] = 'program';
    // As the browser does: what comes from the internet carries its address.
    const addressed = new Response('program');
    Object.defineProperty(addressed, 'url', { value: url(address) });
    const worker = startWorker();
    await (await caches.open('coaxo-app-new')).put(url(`${address}#params=1`), addressed);

    const response = await worker.request(`${address}#params=1`, { destination: 'worker' });

    expect(response?.url).toBe('');
    expect(await response?.text()).toBe('program');
  });

  it('tries the internet first for the rest, and falls back ignoring what follows "?"', async () => {
    const worker = startWorker();
    await worker.request('./');
    site[url('./')] = 'newer page';
    expect(await (await worker.request('./'))?.text()).toBe('newer page');
    expect(requests.at(-1)?.cache).toBe('no-cache');

    offline = true;
    expect(await (await worker.request('./?from=icon'))?.text()).toBe('newer page');
  });

  it('answers with an error when there is neither internet nor a stored copy', async () => {
    offline = true;

    expect((await startWorker().request('dados/a.json'))?.type).toBe('error');
  });

  it('returns an error of the site as it came, without storing it', async () => {
    const response = await startWorker().request('dados/missing.json');

    expect(response?.status).toBe(404);
    expect(caches.contents('coaxo-app-new')).toEqual({});
  });

  it('answers even when there is no room to store', async () => {
    caches.full = () => true;

    expect(await (await startWorker().request('./'))?.text()).toBe('page');
  });

  it('never stores a redirected response, nor gives one to a navigation', async () => {
    redirects[url('dados')] = url('./');
    const worker = startWorker();

    const navigation = await worker.request('dados', { mode: 'navigate' });
    expect(navigation?.status).toBe(302);
    expect(navigation?.headers.get('location')).toBe(url('./'));
    expect((await worker.request('dados'))?.redirected).toBe(true);
    expect(caches.contents('coaxo-app-new')).toEqual({});
  });
});
