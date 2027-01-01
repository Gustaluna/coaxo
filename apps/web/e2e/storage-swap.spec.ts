// The database shared by the two apps, both ways at the same address (part P1 of E7): what the
// current app writes with gravacoes.js the new one reads, and what each function of src/storage/
// writes the current app reads, shows and exports.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';
import { fakeAnswer } from './fake-internet';
import { serveStorageModules } from './stored-data';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');

// The same origin serves both apps: a service worker would answer for the other one.
test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 90_000 });

let site: SiteServer;
let address: string;

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: LEGACY_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await serveStorageModules(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openApp(page: Page, dir: string): Promise<void> {
  site.serveFrom(dir);
  await page.goto(address, { waitUntil: 'load' });
  // Leaving the new app while its place model still opens raises an error of the worker.
  if (dir === NEW_DIR) {
    await page.locator('body[data-place-ready]').waitFor({ timeout: 60_000 });
  }
}

// What runs in the page. "legacy" is gravacoes.js of the current app.
const LEGACY_CODE = `const legacy = await import('/coaxo/gravacoes.js');`;
const NEW_CODE = `const [read, write, importing] = await Promise.all(['read', 'write', 'import']
  .map((name) => import('/coaxo/__storage__/' + name + '.ts')));`;
const HELPERS = `const sound = (text) => new Blob([text], { type: 'audio/wav' });
  const photo = (text) => ({ corte: new Blob([text], { type: 'image/jpeg' }),
    inteira: new Blob([text + text], { type: 'image/jpeg' }), quadro: { x: .5, y: .5, z: 1 } });
  const record = (quando, fotos = []) => ({ quando, origem: 'microfone', titulo: '', taxa: 32000,
    duracao: 6, lugar: null, achados: [{ sci: 'Boana faber', melhor: .9, vezes: 2,
    momentos: [[0, 3]], situacao: 'esperada', treinada: true, uma: false, rivais: [] }],
    duvida: [], anuro: true, barulho: null, fotos });
  const meeting = (sci, quando, more = {}) => ({ sci, quando, lugar: null, como: 'canto',
    situacao: 'esperada', certeza: { pct: 90, texto: 'muito provável' }, ...more });
  const lesson = (sci, quando) => ({ sci, quando, origem: 'minha', credito: '', lugar: null,
    x: new Float32Array([0.5, -1, 0.25]) });
  const taught = (sci) => ({ sci, estado: 'sabia', gravacoes: 1, diferentes: 1 });
  const snapshot = async (all) => Object.fromEntries(await Promise.all(
    Object.entries(all).map(async ([name, rows]) => [name, await Promise.all(rows.map(
      async ({ key, value }) => [key, await plain(value)]))])));
  const plain = async (value) => value instanceof Blob ? 'blob ' + await value.text()
    : value instanceof Float32Array ? ['floats', ...value]
    : Array.isArray(value) ? Promise.all(value.map(plain))
    : value && typeof value === 'object' ? Object.fromEntries(await Promise.all(
      Object.entries(value).map(async ([k, v]) => [k, await plain(v)])))
    : value;`;

const run = <T>(page: Page, code: string, body: string) =>
  page.evaluate(`(async () => { ${code} ${HELPERS} ${body} })()`) as Promise<T>;

type Snapshot = Record<string, [unknown, Record<string, unknown>][]>;

/** The current app reads everything, and builds its export file from it. */
async function readByLegacy(page: Page) {
  await openApp(page, LEGACY_DIR);
  return run<{ all: Snapshot; counts: Record<string, number>; missing: unknown[] }>(
    page,
    LEGACY_CODE,
    `const { prepareExport } = await import('/coaxo/album-export.js');
    const everything = await legacy.retrato();
    const { counts, missing } = await prepareExport({ snapshot: everything, preferences: {},
      appVersion: '10.2', now: Date.now(), onProgress: () => {} });
    return { all: await snapshot(everything), counts, missing };`,
  );
}

test('the new app reads what each function of the current one wrote', async ({ page }) => {
  await openApp(page, LEGACY_DIR);
  await run(
    page,
    LEGACY_CODE,
    `const first = await legacy.guardar(record(1), sound('one'));
    const gone = await legacy.guardar(record(2), sound('two'));
    const onlyPhoto = await legacy.guardarFicha({ ...record(3), duracao: 0 });
    await legacy.atualizar({ ...first, resumo: 'Boana faber' });
    await legacy.apagar(gone.id);
    const kept = await legacy.guardarFoto(photo('a'));
    const thrown = await legacy.guardarFoto(photo('b'));
    await legacy.trocarFoto(kept, photo('c'));
    await legacy.apagarFoto(thrown);
    const seen = await legacy.guardarEncontro(meeting('Boana faber', 1, { gravacao: first.id }));
    await legacy.apagarEncontro(await legacy.guardarEncontro(meeting('Boana faber', 2)));
    await legacy.guardarLicao(lesson('Boana faber', 1));
    await legacy.apagarLicao(await legacy.guardarLicao(lesson('Boana faber', 2)));
    await legacy.guardarEnsinada(taught('Boana faber'));
    await legacy.guardarEnsinada(taught('Rhinella marina'));
    await legacy.esquecer('Rhinella marina');`,
  );
  const written = await readByLegacy(page);

  await openApp(page, NEW_DIR);
  const read = await run<Record<string, never>>(
    page,
    NEW_CODE,
    `const records = await read.listRecords();
    return {
      all: await snapshot(await read.readEverything()),
      records: records.map((one) => [one.quando, one.resumo ?? null]),
      record: (await read.readRecord(1)).quando,
      sound: await (await read.readSound(1)).text(),
      gone: [await read.readRecord(2) ?? null, await read.readSound(2) ?? null],
      photo: await (await read.readPhoto(1)).corte.text(),
      encounters: (await read.listEncounters()).map((one) => [one.sci, one.gravacao]),
      lessons: (await read.listLessons()).map((one) => [one.quando, [...one.x]]),
      taught: (await read.listTaught()).map((one) => one.sci),
    };`,
  );
  expect(read).toEqual({
    all: written.all,
    records: [
      [3, null],
      [1, 'Boana faber'],
    ],
    record: 1,
    sound: 'one',
    gone: [null, null],
    photo: 'c',
    encounters: [['Boana faber', 1]],
    lessons: [[1, [0.5, -1, 0.25]]],
    taught: ['Boana faber'],
  });
});

test('the current app reads, shows and exports what the new one wrote', async ({ page }) => {
  await openApp(page, NEW_DIR);
  const made = await run<Record<string, number>>(
    page,
    NEW_CODE,
    `const first = await write.addPhoto(photo('a'));
    const thrown = await write.addPhoto(photo('b'));
    await write.replacePhoto(first, photo('c'));
    await write.deletePhoto(thrown);
    const song = await write.addRecord(record(Date.now() - 3000, [{ id: first }]), sound('one'));
    await write.changeRecord(song.id, (now) => ({ ...now, resumo: 'Boana faber' }));
    const old = await write.addRecord({ ...record(Date.now() - 2000), duracao: 0 });
    const seen = await write.addEncounter(
      meeting('Boana faber', 1, { gravacao: old.id, foto: first }));
    const grown = await write.replaceRecord(old.id, record(Date.now() - 1000), sound('two'));
    const doomed = await write.addRecord(record(4), sound('three'));
    await write.deleteRecord(doomed.id, new Set());
    await write.deleteEncounter((await write.addEncounter(meeting('Boana faber', 2))).id);
    await write.addLesson(lesson('Boana faber', 1));
    await write.deleteLesson((await write.addLesson(lesson('Boana faber', 2))).id);
    await write.saveTaught(taught('Boana faber'));
    await write.saveTaught(taught('Rhinella marina'));
    await write.deleteTaught('Rhinella marina');
    const imported = await importing.importBatch({
      photos: [photo('d')],
      records: [{ value: { ...record(Date.now()), titulo: 'imported' }, sound: sound('four'),
        photos: [{ link: { added: 0 } }] }],
      sounds: [],
      encounters: [{ value: meeting('Rhinella marina', Date.now()), record: { added: 0 },
        photo: { added: 0 } }],
      lessons: [lesson('Rhinella marina', 3)],
      taught: [taught('Boana boans')],
      links: { recordPhotos: [], encounters: [] },
    });
    return { first, song: song.id, old: old.id, grown: grown.id, seen: seen.id,
      imported: imported.records[0], importedPhoto: imported.photos[0] };`,
  );

  const { all, counts, missing } = await readByLegacy(page);
  const byKey = (store: string) => Object.fromEntries(all[store] ?? []);
  expect(Object.keys(byKey('fichas'))).toEqual([made.song, made.grown, made.imported].map(String));
  expect(byKey('fichas')[made.song as number]).toMatchObject({
    id: made.song,
    resumo: 'Boana faber',
    fotos: [{ id: made.first }],
  });
  expect(byKey('sons')).toEqual({
    [made.song as number]: 'blob one',
    [made.grown as number]: 'blob two',
    [made.imported as number]: 'blob four',
  });
  expect(byKey('fotos')).toMatchObject({
    [made.first as number]: { corte: 'blob c' },
    [made.importedPhoto as number]: { corte: 'blob d' },
  });
  expect(byKey('encontros')[made.seen as number]).toMatchObject({
    gravacao: made.grown,
    foto: made.first,
  });
  expect(all.licoes).toHaveLength(2);
  expect(all.ensinadas?.map(([key]) => key)).toEqual(['Boana boans', 'Boana faber']);
  expect(counts).toEqual({
    fichas: 3,
    sons: 3,
    fotos: 2,
    encontros: 2,
    licoes: 2,
    ensinadas: 2,
  });
  expect(missing).toEqual([]);

  // On screen: the three records and the two species of the album.
  const nav = (screen: string) => page.locator(`nav [data-tela="${screen}"]`);
  await nav('gravacoes').click();
  await expect(page.locator('[data-gravacao]')).toHaveCount(3);
  await nav('album').click();
  await expect(page.locator('#tela-album .colada')).toHaveCount(2);
});
