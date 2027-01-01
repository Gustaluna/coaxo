// Tests, in the real app, that an album which could not be read when the app opened does not make
// it delete a photo that is in use, paste the same encounter twice or leave one pointing nowhere.
// Usage: node testes/testar_album.mjs
// Needs: npm i playwright && npx playwright install chromium
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = path.join(root, 'apps', 'legacy');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };

const server = createServer((request, response) => {
  let name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(app, name);
  if (!file.startsWith(app) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404);
    return response.end();
  }
  const type = types[path.extname(name)] || 'application/octet-stream';
  response.writeHead(200, { 'content-type': type });
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: process.env.CANAL });

const ready = (page) =>
  page.waitForFunction(() => document.body.dataset.pronto, null, { timeout: 120_000 });

// One record with a sound, a photo and the encounter that uses both. Then the app is opened again
// with the first read of the album failing, as if the database were away only at that moment.
async function inApp(run) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route(/^https:/, (route) => route.abort());
  await context.addInitScript(() => {
    window.failAlbum = Number(sessionStorage.getItem('failAlbum') || 0);
    sessionStorage.removeItem('failAlbum');
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (stores, mode) {
      const album = [stores].flat().join() === 'encontros' && mode === 'readonly';
      if (album && window.failAlbum > 0) {
        window.failAlbum -= 1;
        throw new DOMException('away', 'UnknownError');
      }
      return transaction.call(this, stores, mode);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(url);
    await ready(page);
    const ids = await page.evaluate(async () => {
      const db = await import('./gravacoes.js');
      const picture = new Blob(['foto'], { type: 'image/jpeg' });
      const photo = await db.guardarFoto({ corte: picture, inteira: picture });
      const record = { quando: 1, origem: 'microfone', titulo: '', taxa: 32000, duracao: 3,
        lugar: null, duvida: [], anuro: true, fotos: [{ id: photo, olhar: {} }],
        achados: [{ sci: 'Boana boans', melhor: 0.99, vezes: 5, momentos: [[0, 3]],
          situacao: 'esperada', rivais: [] }] };
      const wav = new Blob([new Uint8Array(44 + 64000)], { type: 'audio/wav' });
      const { id } = await db.guardar({ ...record, fotos: [] }, wav);
      await db.guardarEncontro({ sci: 'Boana boans', quando: 1, lugar: null, como: 'canto',
        certeza: { pct: 91, texto: 'muito provável' }, gravacao: id, foto: photo });
      // the record keeps the photo without a look, so the screen needs no photo model
      await db.atualizar({ ...record, id, fotos: [{ id: photo }] });
      return { record: id, photo };
    });
    await page.evaluate(() => sessionStorage.setItem('failAlbum', '1'));
    await page.reload();
    await ready(page);
    const result = await run(page, ids);
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await context.close();
  }
}

const stored = (page) =>
  page.evaluate(async () => {
    const db = await import('./gravacoes.js');
    const all = await db.retrato();
    return {
      records: all.fichas.map((x) => x.key),
      photos: all.fotos.map((x) => x.key),
      encounters: all.encontros.map((x) => x.value.gravacao),
    };
  });

// A second album on the same page, as the app makes it, so its functions can be called.
const album = (page, call, data) =>
  page.evaluate(
    async ({ call, data }) => {
      const { criarAlbum } = await import('./album.js');
      window.failAlbum = data.failing ? Infinity : 1;
      const made = criarAlbum({ $: (id) => document.getElementById(id), folha: () => {},
        recado: () => {}, especies: () => [], indice: () => new Map(), prefs: {},
        lembrar: (name, otherwise) => otherwise, anotar: () => {}, renovar: () => {} });
      await made.pronto;
      const encounter = { sci: 'Boana boans', quando: 1, gravacao: data.record, como: 'canto' };
      if (call === 'colar') return made.colar(encounter);
      if (call === 'contar') return made.contar([encounter]);
      if (call === 'mudarRegistro') return made.mudarRegistro(data.record, data.to);
      return made.toque({ tirar: String(data.encounter) });
    },
    { call, data },
  );

// The record screen is drawn from what the app has; the photo itself is not looked at here.
async function openRecord(page, id) {
  await page.evaluate((record) => {
    history.pushState({ tela: 'gravacao', id: record, n: 1 }, '');
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, id);
  await page.locator('[data-apagar]').waitFor();
}

const remove = async (page) => {
  await page.click('[data-apagar]');
  await page.click('[data-apagar]');
  await page.waitForTimeout(500);
};

const cases = [
  [
    'deleting a record keeps the photo that its encounter uses',
    async (page, { record, photo }) => {
      await openRecord(page, record);
      await remove(page);
      assert.deepEqual(await stored(page), { records: [], photos: [photo], encounters: [record] });
    },
  ],
  [
    'with the album unreadable, nothing is deleted',
    async (page, { record, photo }) => {
      await openRecord(page, record);
      await page.evaluate(() => (window.failAlbum = Infinity));
      await remove(page);
      assert.deepEqual(await stored(page),
        { records: [record], photos: [photo], encounters: [record] });
    },
  ],
  [
    'a photo that another record also shows is kept',
    async (page, { record, photo }) => {
      const other = await page.evaluate(async (id) => {
        const db = await import('./gravacoes.js');
        return (await db.guardarFicha({ quando: 2, duracao: 0, achados: [], fotos: [{ id }] })).id;
      }, photo);
      await page.evaluate(async () => {
        const db = await import('./gravacoes.js');
        const [encounter] = await db.encontros();
        await db.guardarEncontro({ ...encounter, foto: null });
      });
      await openRecord(page, record);
      await remove(page);
      assert.deepEqual(await stored(page),
        { records: [other], photos: [photo], encounters: [record] });
    },
  ],
  [
    'pasting and counting again do not duplicate the encounter',
    async (page, { record }) => {
      assert.equal(await album(page, 'colar', { record }), false);
      assert.deepEqual(await album(page, 'contar', { record }), []);
      assert.deepEqual((await stored(page)).encounters, [record]);
    },
  ],
  [
    'with the album unreadable, nothing is pasted, counted, moved or removed',
    async (page, { record }) => {
      const data = { record, to: 99, encounter: 1, failing: true };
      assert.equal(await album(page, 'colar', data), false);
      assert.deepEqual(await album(page, 'contar', data), []);
      assert.equal(await album(page, 'mudarRegistro', data), false);
      await album(page, 'tirar', data);
      assert.deepEqual((await stored(page)).encounters, [record]);
    },
  ],
  [
    'encounters follow the record, even if the first read had failed',
    async (page, { record }) => {
      assert.equal(await album(page, 'mudarRegistro', { record, to: 99 }), true);
      assert.deepEqual((await stored(page)).encounters, [99]);
    },
  ],
];

let failures = 0;
try {
  for (const [name, run] of cases) {
    try {
      await inApp(run);
      console.log('  ok    ' + name);
    } catch (error) {
      failures += 1;
      console.log(`  FAIL  ${name}\n        ${error.message.replace(/\s+/g, ' ').slice(0, 300)}`);
    }
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
process.exitCode = failures ? 1 : 0;
