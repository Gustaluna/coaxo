// A full database and preferences, with made-up data, for the tests and the fidelity scenes.
// The repository is public: no recording and no photo of people, only an invented tone and photos
// that already come with the app. It is filled with the same steps as gravacoes.js, so it can be
// done on a page of either app.

import { readdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';

const LEGACY = resolve(import.meta.dirname, '../../legacy');
const STORAGE = resolve(import.meta.dirname, '../src/storage');

// Any of the photos of the app will do; the first four by name, so that they do not change.
const PHOTOS = readdirSync(resolve(LEGACY, 'fotos'))
  .filter((name) => /\d\.webp$/.test(name))
  .sort()
  .slice(0, 4);

export const RECIFE = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };

// Fixed, so that every run and both apps show the same dates. Local time of the browser.
const DAY = new Date(2026, 11, 20, 19, 30).getTime();
const day = (n: number) => DAY + n * 86_400_000;

const finding = (sci: string, melhor: number, vezes: number, situacao = 'esperada') => ({
  sci,
  melhor,
  vezes,
  momentos: [[0, 3]],
  situacao,
  treinada: true,
  uma: false,
  rivais: [] as string[],
});

const frog = (sci: string) => ({
  versao: 1,
  anuro: 0.97,
  outros: {},
  especies: [
    [sci, 0.8],
    ['Boana faber', 0.1],
  ],
});

const base = { titulo: '', lugar: RECIFE, duvida: [], anuro: true, barulho: null, fotos: [] };
const sound = { ...base, origem: 'microfone', taxa: 32000, duracao: 6 };
const onlyPhoto = { ...base, origem: 'foto', duracao: 0, achados: [] };

/** One record of each case of "Um registro" in the spec, and one of each origin. */
const RECORDS = [
  // 1: song with findings.
  {
    ...sound,
    id: 1,
    quando: day(0),
    achados: [finding('Boana faber', 0.92, 3), finding('Rhinella marina', 0.45, 1)],
  },
  // 2: from a file, without place, with candidates only.
  {
    ...sound,
    id: 2,
    quando: day(1),
    origem: 'arquivo',
    titulo: 'coral.wav',
    lugar: null,
    achados: [],
    duvida: ['Boana faber', 'Boana boans', 'Rhinella marina'],
  },
  // 3: the example.
  {
    ...sound,
    id: 3,
    quando: day(2),
    origem: 'exemplo',
    lugar: null,
    // Without a place, decisao.js writes "semLugar".
    achados: [finding('Boana boans', 0.97, 5, 'semLugar')],
  },
  // 4: only a photo.
  {
    ...onlyPhoto,
    id: 4,
    quando: day(3),
    fotos: [{ id: 1, olhar: frog('Rhinella marina') }],
    resumo: 'Rhinella marina',
    parece: 'Anuro sem nome certo',
  },
  // 5: photo and song.
  {
    ...sound,
    id: 5,
    quando: day(4),
    achados: [finding('Boana faber', 0.88, 2)],
    fotos: [{ id: 2, olhar: frog('Boana faber'), sim: true }],
  },
  // 6: no anuran, with noise.
  { ...sound, id: 6, quando: day(5), achados: [], anuro: false, barulho: 'chuva' },
  // 7: a photo not looked at yet.
  { ...sound, id: 7, quando: day(6), achados: [], fotos: [{ id: 3 }] },
  // 8: the file of the photo is gone.
  {
    ...onlyPhoto,
    id: 8,
    quando: day(7),
    fotos: [{ id: 99, olhar: frog('Boana faber') }],
    parece: 'Anuro sem nome certo',
  },
  // 9: a tadpole.
  {
    ...onlyPhoto,
    id: 9,
    quando: day(8),
    fotos: [{ id: 3, olhar: { versao: 1, anuro: 0.05, outros: { girino: 0.9 }, especies: [] } }],
    parece: 'Um girino',
  },
  // 10: from the microphone, with no place chosen.
  {
    ...sound,
    id: 10,
    quando: day(9),
    lugar: null,
    achados: [finding('Boana faber', 0.93, 4, 'semLugar')],
  },
];

const heard = { certeza: { pct: 92, texto: 'muito provável' }, situacao: 'esperada' };
const meeting = { lugar: RECIFE, como: 'canto', ...heard };

/** Encounters of every kind: with and without record and place, and with a broken link. */
const ENCOUNTERS = [
  { ...meeting, id: 1, sci: 'Boana faber', quando: day(0), gravacao: 1 },
  { ...meeting, id: 2, sci: 'Rhinella marina', quando: day(3), como: 'foto', gravacao: 4, foto: 1 },
  {
    ...meeting,
    id: 3,
    sci: 'Boana faber',
    quando: day(4),
    como: 'canto e foto',
    gravacao: 5,
    foto: 2,
  },
  { id: 4, sci: 'Boana boans', quando: day(9), lugar: null, como: 'visto', situacao: null },
  // The record was deleted.
  { ...meeting, id: 5, sci: 'Rhinella marina', quando: day(10), gravacao: 50 },
  // The recording never fit on the device.
  { ...meeting, id: 6, sci: 'Boana boans', quando: day(11), gravacao: 'solta123' },
];

export const STORED_DATA = {
  records: RECORDS,
  /** Records that have a recording. */
  sounds: RECORDS.filter((one) => one.duracao > 0).map((one) => one.id),
  /** Number and file of apps/legacy/fotos. The 4th was chosen from iNaturalist, as a cover. */
  photos: PHOTOS.map((file, i) => ({
    id: i + 1,
    file,
    ...(i === 3 ? { de: { id: 31, autor: 'Pessoa inventada', lic: 'cc-by' } } : {}),
  })),
  encounters: ENCOUNTERS,
  lessons: [{ id: 1, sci: 'Boana faber', quando: day(1), origem: 'minha', credito: '' }],
  // "sabia" (the app already knew it): the current app then does not train it again on opening.
  taught: [{ sci: 'Boana faber', estado: 'sabia', gravacoes: 1, diferentes: 1 }],
  preferences: { lugar: RECIFE, capas: { 'Rhinella marina': 4 } } as Record<string, unknown>,
};

export type StoredData = typeof STORED_DATA;

/** Runs in the page: empties the database and the preferences and writes the data. */
export async function fillStorage(page: Page, data: StoredData = STORED_DATA): Promise<void> {
  await page.evaluate(async (data) => {
    // Six seconds of an invented tone: a 44-byte header and 16-bit mono at 32 kHz, as the app.
    const samples = 6 * 32000;
    const view = new DataView(new ArrayBuffer(44 + samples * 2));
    const text = (at: number, value: string) => {
      for (let i = 0; i < value.length; i++) {
        view.setUint8(at + i, value.charCodeAt(i));
      }
    };
    text(0, 'RIFF');
    view.setUint32(4, 36 + samples * 2, true);
    text(8, 'WAVEfmt ');
    for (const [at, value] of [
      [16, 16],
      [24, 32000],
      [28, 64000],
      [40, samples * 2],
    ] as const) {
      view.setUint32(at, value, true);
    }
    for (const [at, value] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ] as const) {
      view.setUint16(at, value, true);
    }
    text(36, 'data');
    for (let i = 0; i < samples; i++) {
      // Pulses, so that the drawing of the sound has something to show.
      const loud = i % 8000 < 2400 ? 9000 : 0;
      view.setInt16(44 + i * 2, loud * Math.sin((i * 2 * Math.PI * 1800) / 32000), true);
    }
    const wav = new Blob([view.buffer], { type: 'audio/wav' });

    const photos = await Promise.all(
      data.photos.map(async ({ id, file, ...rest }) => {
        const image = await (await fetch(`/coaxo/fotos/${file}`)).blob();
        const quadro = { x: 0.5, y: 0.5, z: 1 };
        return { id, value: { corte: image, inteira: image, quadro, ...rest } };
      }),
    );

    const database = await new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open('coaxo', 3);
      request.onupgradeneeded = ({ oldVersion }) => {
        const db = request.result;
        if (oldVersion < 1) {
          db.createObjectStore('fichas', { keyPath: 'id', autoIncrement: true });
          db.createObjectStore('sons');
        }
        if (oldVersion < 2) {
          db.createObjectStore('licoes', { keyPath: 'id', autoIncrement: true });
          db.createObjectStore('ensinadas', { keyPath: 'sci' });
        }
        if (oldVersion < 3) {
          db.createObjectStore('encontros', { keyPath: 'id', autoIncrement: true });
          db.createObjectStore('fotos', { autoIncrement: true });
        }
      };
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
    const names = [...database.objectStoreNames];
    await new Promise<void>((done, fail) => {
      const current = database.transaction(names, 'readwrite');
      current.oncomplete = () => done();
      current.onabort = () => fail(current.error);
      const store = (name: string) => current.objectStore(name);
      for (const name of names) {
        store(name).clear();
      }
      for (const record of data.records) {
        store('fichas').put(record);
      }
      for (const id of data.sounds) {
        store('sons').put(wav, id);
      }
      for (const { id, value } of photos) {
        store('fotos').put(value, id);
      }
      for (const encounter of data.encounters) {
        store('encontros').put(encounter);
      }
      for (const lesson of data.lessons) {
        store('licoes').put({ ...lesson, x: new Float32Array(1280).fill(0.5) });
      }
      for (const species of data.taught) {
        store('ensinadas').put(species);
      }
    });
    database.close();
    localStorage.clear();
    for (const [name, value] of Object.entries(data.preferences)) {
      localStorage.setItem(`coaxo-${name}`, JSON.stringify(value));
    }
  }, data);
}

/** The six stores as text, with the sounds, photos and numbers written byte by byte. */
export function dumpStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open('coaxo', 3);
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
    const read = <T>(request: IDBRequest<T>) =>
      new Promise<T>((done, fail) => {
        request.onsuccess = () => done(request.result);
        request.onerror = () => fail(request.error);
      });
    const hash = async (bytes: BufferSource) =>
      [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].join('.');
    const plain = async (value: unknown): Promise<unknown> => {
      if (value instanceof Blob) {
        return `${value.type} ${value.size} ${await hash(await value.arrayBuffer())}`;
      }
      if (value instanceof Float32Array) {
        return `float32 ${value.length} ${await hash(value.slice())}`;
      }
      if (Array.isArray(value)) {
        return Promise.all(value.map(plain));
      }
      if (value && typeof value === 'object') {
        const entries = Object.entries(value).map(async ([k, v]) => [k, await plain(v)]);
        return Object.fromEntries(await Promise.all(entries));
      }
      return value;
    };
    const stores: Record<string, string> = {};
    for (const name of database.objectStoreNames) {
      const store = database.transaction(name).objectStore(name);
      const [keys, values] = await Promise.all([read(store.getAllKeys()), read(store.getAll())]);
      stores[name] = JSON.stringify([keys, await plain(values)]);
    }
    database.close();
    return stores;
  });
}

/**
 * Serves the files of src/storage/, without the types, so that a page can import them from
 * "/coaxo/__storage__/write.ts" and use them on the database of the browser.
 */
export async function serveStorageModules(page: Page): Promise<void> {
  await page.route('**/coaxo/__storage__/*.ts', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop() as string;
    return route.fulfill({
      contentType: 'text/javascript',
      body: stripTypeScriptTypes(readFileSync(resolve(STORAGE, file), 'utf8')),
    });
  });
}
