// src/storage/ on the database of the browser (part P1 of E7).

import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { dumpStorage, fillStorage, STORED_DATA, serveStorageModules } from './stored-data';

const NEWER = 'Este álbum foi guardado por uma versão mais nova do Coaxo. Nada foi apagado.';

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });

const LEGACY_STORE = resolve(import.meta.dirname, '../../legacy/gravacoes.js');

test.use({ serviceWorkers: 'block' });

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

/** A page of the same origin where no app runs, to prepare the database before one opens. */
const openBlank = (page: Page) => page.goto('/coaxo/nao-existe/');

/** Runs code with the modules of src/storage/ at hand, as `read`, `write` and `importing`. */
async function withStorage<T>(page: Page, body: string): Promise<T> {
  return page.evaluate(
    `(async () => {
      const [read, write, importing] = await Promise.all(['read', 'write', 'import']
        .map((name) => import('/coaxo/__storage__/' + name + '.ts')));
      ${body}
    })()`,
  ) as Promise<T>;
}

type Schema = { version: number; stores: unknown[] };

function readSchema(page: Page): Promise<Schema> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open('coaxo');
      request.onsuccess = () => done(request.result);
    });
    const stores = [...database.objectStoreNames].map((name) => {
      const store = database.transaction(name).objectStore(name);
      return [name, store.keyPath, store.autoIncrement, [...store.indexNames]];
    });
    database.close();
    return { version: database.version, stores };
  });
}

const deleteDatabase = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        indexedDB.deleteDatabase('coaxo').onsuccess = () => done();
      }),
  );

test('on a clean device, opening creates the database of the current app', async ({ page }) => {
  await openBlank(page);
  // The current app's own file, which is not among the shared folders of the new site.
  await page.route('**/coaxo/gravacoes-legacy.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', path: LEGACY_STORE }),
  );
  await page.evaluate(`import('/coaxo/gravacoes-legacy.js').then((legacy) => legacy.listar())`);
  const current = await readSchema(page);
  expect(current.version).toBe(3);
  expect(current.stores).toHaveLength(6);

  await deleteDatabase(page);
  await page.goto('/coaxo/');
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map((one) => one.name)))
    .toEqual(['coaxo']);
  expect(await readSchema(page)).toEqual(current);
});

for (const from of [1, 2]) {
  test(`a database of version ${from} is brought up without losing anything`, async ({ page }) => {
    await openBlank(page);
    await page.evaluate(async (from) => {
      const database = await new Promise<IDBDatabase>((done) => {
        const request = indexedDB.open('coaxo', from);
        request.onupgradeneeded = () => {
          const db = request.result;
          db.createObjectStore('fichas', { keyPath: 'id', autoIncrement: true });
          db.createObjectStore('sons');
          if (from === 2) {
            db.createObjectStore('licoes', { keyPath: 'id', autoIncrement: true });
            db.createObjectStore('ensinadas', { keyPath: 'sci' });
          }
        };
        request.onsuccess = () => done(request.result);
      });
      await new Promise<void>((done) => {
        const current = database.transaction('fichas', 'readwrite');
        current.objectStore('fichas').put({ id: 7, quando: 1 });
        current.oncomplete = () => done();
      });
      database.close();
    }, from);

    const records = await withStorage(page, 'return read.listRecords();');
    expect(records).toEqual([{ id: 7, quando: 1 }]);
    const schema = await readSchema(page);
    expect(schema.version).toBe(3);
    // In the order of the names, as objectStoreNames gives them.
    expect(schema.stores).toEqual([
      ['encontros', 'id', true, []],
      ['ensinadas', 'sci', false, []],
      ['fichas', 'id', true, []],
      ['fotos', null, true, []],
      ['licoes', 'id', true, []],
      ['sons', null, false, []],
    ]);
  });
}

test('a failure in the middle leaves the database as it was', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  const before = await dumpStorage(page);
  const failures = await withStorage<string[]>(
    page,
    `const record = { quando: 1, origem: 'microfone', duracao: 6, lugar: null, achados: [] };
    const failed = [];
    const attempt = (name, run) => run().then(
      () => failed.push(name + ' did not fail'),
      () => failed.push(name));
    // A function cannot be stored: these fail after the record was already added.
    await attempt('addRecord', () => write.addRecord(record, () => 0));
    await attempt('replaceRecord', () => write.replaceRecord(4, record, () => 0));
    // Fails on the record, after its photos and sound were deleted.
    const remove = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (key) {
      if (this.name === 'fichas') throw new Error('no');
      return remove.call(this, key);
    };
    await attempt('deleteRecord', () => write.deleteRecord(7, new Set()));
    IDBObjectStore.prototype.delete = remove;
    // The species already exists: everything added before it has to go.
    const empty = { photos: [], records: [], sounds: [], encounters: [], lessons: [], taught: [],
      links: { recordPhotos: [], encounters: [] } };
    const full = { ...empty,
      photos: [{ corte: new Blob(), inteira: new Blob(), quadro: { x: 0, y: 0, z: 1 } }],
      records: [{ value: record, sound: new Blob(), photos: [{ link: { added: 0 } }] }],
      encounters: [{ value: { sci: 'A b', quando: 1, lugar: null, como: 'visto' },
        record: { added: 0 }, photo: null }],
      lessons: [{ sci: 'A b', quando: 1, origem: 'minha', x: new Float32Array(2) }],
    };
    await attempt('taught', () => importing.importBatch(
      { ...full, taught: [{ sci: 'Boana faber', estado: 'sabia' }] }));
    await attempt('sound of a record that has one', () => importing.importBatch(
      { ...full, sounds: [{ record: 1, sound: new Blob() }] }));
    await attempt('sound of no record', () => importing.importBatch(
      { ...full, sounds: [{ record: 500, sound: new Blob() }] }));
    await attempt('a link to nothing', () => importing.importBatch(
      { ...full, encounters: [{ ...full.encounters[0], record: { added: 3 } }] }));
    for (const [name, change] of [
      ['a record that is not there', { encounters: [{ ...full.encounters[0],
        record: { existing: 999 } }] }],
      ['a photo that is not there', { encounters: [{ ...full.encounters[0],
        photo: { existing: 999 } }] }],
      ['a record photo that is not there', { records: [{ value: record,
        photos: [{ link: { existing: 999 } }] }] }],
    ]) {
      await attempt(name, () => importing.importBatch({ ...full, ...change }));
    }
    return failed;`,
  );
  expect(failures).toEqual([
    'addRecord',
    'replaceRecord',
    'deleteRecord',
    'taught',
    'sound of a record that has one',
    'sound of no record',
    'a link to nothing',
    'a record that is not there',
    'a photo that is not there',
    'a record photo that is not there',
  ]);
  expect(await dumpStorage(page)).toEqual(before);
});

test('changeRecord keeps what it does not know, and does not bring a deleted one back', async ({
  page,
}) => {
  await openBlank(page);
  await fillStorage(page);
  const result = await withStorage<Record<string, unknown>>(
    page,
    `const record = await read.readRecord(5);
    record.novo = 1;
    record.achados[0].novo = 2;
    record.fotos[0].novo = 3;
    await write.changeRecord(5, () => record);
    // Two changes at once: each starts from what the other left.
    await Promise.all([
      write.changeRecord(5, (now) => ({ ...now, resumo: 'A b' })),
      write.changeRecord(5, (now) => ({ ...now, parece: 'C' })),
    ]);
    const gone = await write.changeRecord(500, (now) => ({ ...now, resumo: 'x' }));
    return { kept: await read.readRecord(5), gone, count: (await read.listRecords()).length };`,
  );
  expect(result.kept).toMatchObject({
    id: 5,
    novo: 1,
    resumo: 'A b',
    parece: 'C',
    achados: [{ novo: 2 }],
    fotos: [{ id: 2, novo: 3 }],
  });
  expect(result.gone).toBeNull();
  expect(result.count).toBe(STORED_DATA.records.length);
});

test('deleteRecord keeps the photo of an encounter and the one in keep', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  const result = await withStorage<Record<string, unknown>>(
    page,
    `const blank = () => ({ corte: new Blob(), inteira: new Blob(), quadro: {} });
    const [used, kept, loose] = [await write.addPhoto(blank()), await write.addPhoto(blank()),
      await write.addPhoto(blank())];
    const record = await write.addRecord({ quando: 1, origem: 'foto', duracao: 0, lugar: null,
      achados: [], fotos: [{ id: used }, { id: kept }, { id: loose }, { id: 'solta1' }] },
      new Blob());
    await write.addEncounter({ sci: 'A b', quando: 1, lugar: null, como: 'foto', foto: used });
    await write.deleteRecord(record.id, new Set([kept]));
    return {
      record: await read.readRecord(record.id), sound: await read.readSound(record.id),
      photos: [!!await read.readPhoto(used), !!await read.readPhoto(kept),
        !!await read.readPhoto(loose)],
    };`,
  );
  expect(result).toEqual({ photos: [true, true, false] });
});

test('deleteRecord keeps a photo that another record uses', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  const result = await withStorage<Record<string, unknown>>(
    page,
    `const blank = () => ({ corte: new Blob(), inteira: new Blob(), quadro: {} });
    const [shared, own] = [await write.addPhoto(blank()), await write.addPhoto(blank())];
    const record = (fotos) => ({ quando: 1, origem: 'foto', duracao: 0, lugar: null,
      achados: [], fotos });
    const doomed = await write.addRecord(record([{ id: shared }, { id: own }]));
    await write.addRecord(record([{ id: shared }]));
    await write.deleteRecord(doomed.id, new Set());
    return { photos: [!!await read.readPhoto(shared), !!await read.readPhoto(own)] };`,
  );
  expect(result).toEqual({ photos: [true, false] });
});

test('importBatch gives new numbers and follows the links', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  const result = await withStorage<Record<string, never>>(
    page,
    `const value = { quando: 5, origem: 'foto', duracao: 0, lugar: null, achados: [], id: 1 };
    const seen = { sci: 'A b', quando: 5, lugar: null, como: 'foto' };
    const ids = await importing.importBatch({
      photos: [{ corte: new Blob(), inteira: new Blob(), quadro: {} }],
      records: [{ value, photos: [{ link: { added: 0 } }, { link: null },
        { link: { existing: 2 } }] },
        { value: { ...value, fotos: [{ id: 1 }] }, photos: [] }],
      sounds: [],
      encounters: [
        { value: { ...seen, id: 1 }, record: { added: 0 }, photo: { added: 0 } },
        // The numbers of the other device, left in the value by mistake, do not come in.
        { value: { ...seen, gravacao: 1, foto: 1 }, record: null, photo: null },
      ],
      lessons: [], taught: [], links: { recordPhotos: [], encounters: [] },
    });
    const encounters = await read.listEncounters();
    return { ids, record: await read.readRecord(ids.records[0]),
      bare: await read.readRecord(ids.records[1]),
      encounters: ids.encounters.map((id) => encounters.find((one) => one.id === id)) };`,
  );
  const { ids, record, bare, encounters } = result as unknown as {
    ids: { photos: number[]; records: number[]; encounters: number[] };
    record: { fotos: { id: unknown }[] };
    bare: object;
    encounters: Record<string, unknown>[];
  };
  expect(ids).toEqual({ photos: [5], records: [11, 12], encounters: [7, 8] });
  expect(record.fotos).toEqual([{ id: 5 }, { id: expect.stringMatching(/^solta\d+$/) }, { id: 2 }]);
  expect(bare).not.toHaveProperty('fotos');
  expect(encounters[0]).toMatchObject({ gravacao: 11, foto: 5 });
  expect(Object.keys(encounters[1] ?? {}).sort()).toEqual(['como', 'id', 'lugar', 'quando', 'sci']);
});

test('a connection the browser closed is opened again, and writes once', async ({ page }) => {
  await openBlank(page);
  await page.evaluate(() => {
    const open = IDBFactory.prototype.open;
    const opened: IDBDatabase[] = [];
    Object.assign(window, { opened });
    IDBFactory.prototype.open = function (...args) {
      const request = open.apply(this, args);
      request.addEventListener('success', () => opened.push(request.result));
      return request;
    };
  });
  const result = await withStorage<unknown>(
    page,
    `const add = (sci) => write.addEncounter({ sci, quando: 1, lugar: null, como: 'visto' });
    await add('first');
    // Closed under the app, with no event: the transaction does not even start.
    window.opened.at(-1).close();
    await add('second');
    // The browser says it closed it: the connection is forgotten before anyone uses it. It is not
    // really closed here, so only the event can make the app open another.
    window.opened.at(-1).dispatchEvent(new Event('close'));
    await add('third');
    return { names: (await read.listEncounters()).map((one) => one.sci),
      connections: window.opened.length };`,
  );
  expect(result).toEqual({ names: ['first', 'second', 'third'], connections: 3 });
});

test('a blocked opening fails, and the next call opens again', async ({ page }) => {
  await openBlank(page);
  const result = await withStorage<unknown>(
    page,
    `// An old tab that does not leave when asked.
    const old = await new Promise((done) => {
      const request = indexedDB.open('coaxo', 2);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('fichas', { keyPath: 'id', autoIncrement: true });
        request.result.createObjectStore('sons');
        request.result.createObjectStore('licoes', { keyPath: 'id', autoIncrement: true });
        request.result.createObjectStore('ensinadas', { keyPath: 'sci' });
      };
      request.onsuccess = () => done(request.result);
    });
    const refused = await read.listRecords().then(() => null, (error) => error.message);
    old.close();
    return { refused, after: await read.listRecords() };`,
  );
  expect(result).toEqual({ refused: 'feche as outras abas do Coaxo', after: [] });
});

test('an opening that throws is forgotten, and the next call opens again', async ({ page }) => {
  await openBlank(page);
  const result = await withStorage<unknown>(
    page,
    `const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = () => { throw new DOMException('no', 'SecurityError'); };
    const refused = await read.listRecords().then(() => null, (error) => error.name);
    IDBFactory.prototype.open = open;
    return { refused, after: await read.listRecords() };`,
  );
  expect(result).toEqual({ refused: 'SecurityError', after: [] });
});

test('a database of a newer version is left alone, with one notice', async ({ page }) => {
  await openBlank(page);
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const request = indexedDB.open('coaxo', 4);
        request.onupgradeneeded = () => request.result.createObjectStore('outra');
        request.onsuccess = () => {
          request.result.close();
          done();
        };
      }),
  );
  await page.goto('/coaxo/');
  await expect(page.locator('#recado')).toHaveText(NEWER);
  expect(await readSchema(page)).toEqual({ version: 4, stores: [['outra', null, false, []]] });
});

test('opening and going through the app leaves the six stores as they were', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  const before = await dumpStorage(page);
  const preferences = () => page.evaluate(() => ({ ...localStorage }));
  const chosen = await preferences();

  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  for (const name of ['Por perto', 'Álbum', 'Registros', 'Descobrir']) {
    await tab(page, name).click();
  }
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
  await page.locator('#abrir-ajustes').click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  expect(await dumpStorage(page)).toEqual(before);
  expect(await preferences()).toEqual(chosen);
  await expect(page.locator('#recado')).toHaveText('');
});

test('importBatch fills only what is empty, or nothing at all', async ({ page }) => {
  await openBlank(page);
  await fillStorage(page);
  await withStorage(
    page,
    // A record whose photo never came, and an encounter whose links are broken.
    `const record = await read.readRecord(6);
    await write.changeRecord(6, () => ({ ...record, fotos: [{ id: 'solta1' }] }));`,
  );
  const before = await dumpStorage(page);
  const result = await withStorage<{ refused: string[]; filled: unknown }>(
    page,
    `const none = { photos: [], records: [], sounds: [], encounters: [], lessons: [], taught: [],
      links: { recordPhotos: [], encounters: [] } };
    const photo = { corte: new Blob(), inteira: new Blob(), quadro: { x: 0, y: 0, z: 1 } };
    const fill = (recordPhotos, encounters = []) => importing.importBatch(
      { ...none, photos: [photo], links: { recordPhotos, encounters } });
    const refused = [];
    const attempt = (name, run) => run().then(() => {}, () => refused.push(name));
    const good = { record: 6, index: 0, photo: { added: 0 } };
    await attempt('a photo that is there', () => fill([good, { ...good, record: 4 }]));
    await attempt('a record that is not', () => fill([{ ...good, record: 500 }]));
    await attempt('a photo beyond the list', () => fill([{ ...good, index: 3 }]));
    await attempt('a record that is linked', () => fill([good],
      [{ encounter: 1, record: { existing: 2 } }]));
    await attempt('a photo that is linked', () => fill([good],
      [{ encounter: 2, photo: { added: 0 } }]));
    await attempt('an encounter that is not', () => fill([good],
      [{ encounter: 500, record: { existing: 2 } }]));
    // The record of the 5th was deleted, and the 6th has a text.
    await fill([good], [
      { encounter: 5, record: { existing: 2 }, photo: { added: 0 } },
      { encounter: 6, record: { existing: 2 } },
    ]);
    const encounters = await read.listEncounters();
    return { refused, filled: {
      photo: (await read.readRecord(6)).fotos,
      encounters: encounters.filter((one) => one.id > 4)
        .map((one) => [one.sci, one.gravacao, one.foto ?? null]),
    } };`,
  );
  expect(result.refused).toEqual([
    'a photo that is there',
    'a record that is not',
    'a photo beyond the list',
    'a record that is linked',
    'a photo that is linked',
    'an encounter that is not',
  ]);
  expect(result.filled).toEqual({
    photo: [{ id: 5 }],
    encounters: [
      ['Rhinella marina', 2, 5],
      ['Boana boans', 2, null],
    ],
  });
  // Nothing else changed, and the refused ones changed nothing.
  const after = await dumpStorage(page);
  expect(after.sons).toBe(before.sons);
  expect(after.licoes).toBe(before.licoes);
});
