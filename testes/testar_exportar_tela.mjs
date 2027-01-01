// Tests "export my album" in a real browser, with the real data layer: the screen, the downloaded
// file against the database, working offline and the update from 10.1.
// Usage: node testes/testar_exportar_tela.mjs [screenshots folder]
// Needs: npm i playwright && npx playwright install chromium
// BROWSER_ENGINE=webkit runs it on Safari's engine (no microphone there, so one check is skipped).
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const playwright = await import(process.env.PLAYWRIGHT || 'playwright');
const engine = process.env.BROWSER_ENGINE || 'chromium';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacy = path.join(root, 'apps', 'legacy');
const app = existsSync(legacy) ? legacy : path.join(root, 'app');
const shots = process.argv[2] && path.resolve(process.argv[2]);
if (shots) mkdirSync(shots, { recursive: true });
const ok = (text) => console.log('  ok  ' + text);
// the version being published, from the app itself
const [, version] = /const VERSAO = '([\d.]+),/.exec(readFileSync(path.join(app, 'app.js'), 'utf8'));
const cacheName = `coaxo-${version.replace('.', '-')}`;
const versionText = new RegExp(`Versão ${version.replace('.', '\\.')}, de `);

/* ------------------------------------------------------------ texts built from data */

const ui = await import(path.join(app, 'album-export-ui.js'));

assert.equal(ui.formatSize(0), 'menos de 1 MB');
assert.equal(ui.formatSize(999_999), 'menos de 1 MB');
assert.equal(ui.formatSize(1_000_000), '1 MB');
assert.equal(ui.formatSize(182_400_000), '182 MB');
assert.equal(ui.formatSize(999_700_000), '1,0 GB');
assert.equal(ui.formatSize(1_200_000_000), '1,2 GB');
ok('sizes in base 1000, with a decimal comma');

const none = {
  encontros: 0,
  registros: 0,
  gravacoes: 0,
  fotos: 0,
  cantosEnsinados: 0,
  especiesEnsinadas: 0,
};
assert.deepEqual(
  ui.summaryLines({
    encontros: 34,
    registros: 21,
    gravacoes: 18,
    fotos: 25,
    cantosEnsinados: 6,
    especiesEnsinadas: 2,
  }),
  [
    '34 encontros no álbum',
    '21 registros',
    '18 gravações',
    '25 fotos',
    '6 cantos ensinados, de 2 espécies',
  ],
);
assert.deepEqual(
  ui.summaryLines({
    encontros: 1,
    registros: 1,
    gravacoes: 1,
    fotos: 1,
    cantosEnsinados: 1,
    especiesEnsinadas: 1,
  }),
  [
    '1 encontro no álbum',
    '1 registro',
    '1 gravação',
    '1 foto',
    '1 canto ensinado, de 1 espécie',
  ],
);
assert.deepEqual(ui.summaryLines({ ...none, fotos: 2 }), ['2 fotos']);
assert.deepEqual(ui.summaryLines(none), ['As fotos escolhidas das suas figurinhas']);
ok('counts: singular, plural, zero lines hidden, only chosen photos');

const lost = (store, key, path_ = '') => ({ store, key, path: path_, reason: 'NotReadableError' });
assert.equal(ui.missingNotice([]), '');
assert.equal(
  ui.missingNotice([lost('sons', 1)]),
  'Não consegui ler 1 gravação. O resto está no arquivo.',
);
assert.equal(
  ui.missingNotice([lost('fotos', 2, 'corte'), lost('fotos', 2, 'inteira')]),
  'Não consegui ler 1 foto. O resto está no arquivo.',
);
assert.equal(
  ui.missingNotice([lost('licoes', 1), lost('fotos', 1), lost('fotos', 2), lost('sons', 3)]),
  'Não consegui ler 1 gravação, 2 fotos e 1 canto ensinado. O resto está no arquivo.',
);
assert.equal(
  ui.missingNotice([lost('sons', 1), lost('sons', 2), lost('licoes', 1), lost('licoes', 2)]),
  'Não consegui ler 2 gravações e 2 cantos ensinados. O resto está no arquivo.',
);
assert.equal(
  ui.missingNotice([lost('ensinadas', 'a')]),
  'Não consegui ler o que o app aprendeu de 1 espécie. O resto está no arquivo.',
);
assert.equal(
  ui.missingNotice([lost('ensinadas', 'a'), lost('ensinadas', 'b')]),
  'Não consegui ler o que o app aprendeu de 2 espécies. O resto está no arquivo.',
);
ok('notice of what could not be read, per store and combined');

/* ------------------------------------------------------------ server and browser */

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};

// A static server for one copy of the app. `root` may be swapped (a publication) and `stop` makes
// it unreachable (no internet). `partBytes` lowers the size limit of each part of the export.
async function serve({ partBytes } = {}) {
  const state = { root: app, requests: [], broken: new Set() };
  const server = createServer((request, response) => {
    let name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (name.endsWith('/')) name += 'index.html';
    state.requests.push(name);
    // a network failure, not an error page
    if (state.broken.has(name)) return request.socket.destroy();
    const file = path.join(state.root, name);
    if (!file.startsWith(state.root) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404);
      return response.end();
    }
    let body = readFileSync(file);
    if (partBytes && name === '/album-export.js') {
      const limit = /MAX_PART_BYTES = [\d_]+/;
      assert.match(body.toString(), limit);
      body = body.toString().replace(limit, `MAX_PART_BYTES = ${partBytes}`);
    }
    const type = types[path.extname(name)] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': type });
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  state.url = `http://127.0.0.1:${server.address().port}/`;
  state.stop = () => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  };
  return state;
}

const chromium = engine === 'chromium';
const browser = await playwright[engine].launch(
  chromium
    ? {
        channel: process.env.CANAL,
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
      }
    : {},
);
// WebKit only stores Blobs in IndexedDB with a profile on disk (a plain context is like private
// browsing), so each of its contexts gets its own temporary profile.
const profiles = [];
async function newContext(options) {
  if (chromium) return browser.newContext(options);
  profiles.push(mkdtempSync(path.join(tmpdir(), 'coaxo-profile-')));
  return playwright[engine].launchPersistentContext(profiles.at(-1), options);
}
const errors = [];

const ready = (page) =>
  page.waitForFunction(() => document.body.dataset.pronto, null, { timeout: 120_000 });

// share: 'none' (no support), 'yes', 'abort' or 'error'
async function open(options = {}) {
  const { share = 'none', place = false, server, offlineCapable = false } = options;
  const context = await newContext({
    viewport: options.viewport ?? { width: 390, height: 844 },
    serviceWorkers: offlineCapable ? 'allow' : 'block',
    permissions: chromium ? ['microphone'] : [],
  });
  await context.route(/^https:/, (route) => route.abort());
  await context.addInitScript(
    ({ share, place }) => {
      window.__shared = [];
      navigator.canShare = share === 'none' ? undefined : () => true;
      navigator.share = async ({ files }) => {
        if (share === 'abort') throw new DOMException('closed', 'AbortError');
        if (share === 'error') throw new DOMException('no', 'NotAllowedError');
        window.__shared.push(files[0].name);
      };
      if (place && !localStorage.getItem('coaxo-lugar')) {
        const recife = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
        localStorage.setItem('coaxo-lugar', JSON.stringify(recife));
      }
    },
    { share, place },
  );
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto((server ?? main).url);
  await ready(page);
  return page;
}

/* ------------------------------------------------------------ real data in the database */

const photos = ['boana_boans', 'lagarto', 'boana_boans'].map((name) =>
  readFileSync(path.join(root, 'testes', 'fotos', `${name}.jpg`)).toString('base64'),
);

// Writes through the app's own functions: two sound records, one of them with a photo, one photo
// only record, a deleted record that leaves its sticker behind, lessons of three species and the
// three states of what was taught.
const seed = (page) =>
  page.evaluate(async (images) => {
    const db = await import('./gravacoes.js');
    const jpeg = (i) =>
      new Blob([Uint8Array.from(atob(images[i]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
    const bytes = (size, type) =>
      new Blob([Uint8Array.from({ length: size }, (_, i) => (i * 7 + size) % 256)], { type });
    const floats = (start) => Float32Array.from({ length: 1280 }, (_, i) => Math.sin(start + i));
    const when = Date.UTC(2026, 11, 20, 22, 0);
    const place = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
    const addPhoto = (i, extra = {}) =>
      db.guardarFoto({ corte: jpeg(i), inteira: jpeg(i), quadro: { x: 0.5, y: 0.5, z: 1 },
        ...extra });
    const inRecord = await addPhoto(0);
    const cover = await addPhoto(1, {
      de: { id: 1, autor: 'Autora inventada', lic: 'cc-by' },
    });
    await addPhoto(2);
    const record = { quando: when, origem: 'microfone', titulo: '', taxa: 32000, duracao: 3,
      lugar: place, achados: [], duvida: [], anuro: true };
    const withPhoto = { ...record, fotos: [{ id: inRecord }] };
    const first = await db.guardar(withPhoto, bytes(9000, 'audio/wav'));
    await db.guardar({ ...record, quando: when + 1000 }, bytes(5000, 'audio/wav'));
    await db.guardarFicha({ ...record, quando: when + 2000, origem: 'foto', duracao: 0,
      fotos: [] });
    const gone = await db.guardar({ ...record, quando: when + 3000 }, bytes(100, 'audio/wav'));
    await db.apagar(gone.id);
    const seen = { lugar: place, como: 'canto', certeza: { pct: 91, texto: 'muito provável' },
      situacao: 'esperada', foto: null };
    await db.guardarEncontro({ ...seen, sci: 'Boana boans', quando: when, gravacao: first.id });
    await db.guardarEncontro({ ...seen, sci: 'Boana faber', quando: when + 3000,
      gravacao: gone.id });
    await db.guardarEncontro({ ...seen, sci: 'Scinax x-signatus', quando: when + 4000,
      como: 'foto', gravacao: null, foto: inRecord });
    const species = ['Boana boans', 'Boana boans', 'Boana faber', 'Scinax x-signatus'];
    for (const [i, sci] of species.entries()) {
      await db.guardarLicao({ sci, quando: when + i, origem: 'arquivo', credito: 'eu',
        lugar: place, certeza: 'sei', x: floats(i) });
    }
    const taught = (sci, estado) => ({ sci, estado, quando: when, gravacoes: 1, am: 1,
      teste: { acertou: 1, de: 1, contra: 10, falsos: 0 }, parecidas: [], pontos: [], creditos: [],
      ficha: { sci, pop: '', en: '', fam: 'Hylidae', grupo: 'perereca', pa: 'BR', intro: '' } });
    await db.guardarEnsinada({ ...taught('Boana boans', 'sabe'), pesos: floats(9), vies: -40 });
    await db.guardarEnsinada(taught('Boana faber', 'sabia'));
    await db.guardarEnsinada(taught('Scinax x-signatus', 'ainda nao'));
    localStorage.setItem('coaxo-capas', JSON.stringify({ 'Boana boans': cover,
      'Boana faber': 'app' }));
    localStorage.setItem('coaxo-lugar', JSON.stringify(place));
    localStorage.setItem('coaxo-vermelha', 'false');
    localStorage.setItem('coaxo-fotos', JSON.stringify('Recife, PE'));
  }, photos);

// Sounds only, all of the same size: enough to drive parts and progress.
const seedSounds = (page, howMany, size) =>
  page.evaluate(
    async ({ howMany, size }) => {
      const db = await import('./gravacoes.js');
      for (let n = 0; n < howMany; n++) {
        const wav = new Blob([new Uint8Array(size).fill(n + 1)], { type: 'audio/wav' });
        await db.guardar({ quando: n, origem: 'microfone', titulo: '', duracao: 3 }, wav);
      }
    },
    { howMany, size },
  );

// The whole database and localStorage, with every Blob and Float32Array replaced by its hash.
// It opens the database by itself, so it works on any version of the app.
const contents = (page) =>
  page.evaluate(async () => {
    const hash = async (buffer) =>
      Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
    const plain = async (value) => {
      if (value instanceof Blob) {
        return { blob: await hash(await value.arrayBuffer()), size: value.size };
      }
      if (value instanceof Float32Array) {
        return { floats: await hash(value.slice().buffer), length: value.length };
      }
      if (Array.isArray(value)) return Promise.all(value.map(plain));
      if (value === null || typeof value !== 'object') return value;
      const out = {};
      for (const [key, entry] of Object.entries(value)) {
        if (entry !== undefined) out[key] = await plain(entry);
      }
      return out;
    };
    const done = (request) =>
      new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const database = await done(indexedDB.open('coaxo'));
    const stores = {};
    for (const name of ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas']) {
      const store = database.transaction(name).objectStore(name);
      const [keys, values] = await Promise.all([done(store.getAllKeys()), done(store.getAll())]);
      stores[name] = await Promise.all(
        keys.map(async (key, i) => ({ key, value: await plain(values[i]) })),
      );
    }
    database.close();
    const storage = Object.fromEntries(Object.entries(localStorage));
    return { version: database.version, stores, storage };
  });

/* ------------------------------------------------------------ reading a downloaded file */

const work = mkdtempSync(path.join(tmpdir(), 'coaxo-screen-'));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Checks the archive with Python's zipfile, then reads its entries.
function unzip(file) {
  const code = `
import base64, json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    print(json.dumps([[n, base64.b64encode(z.read(n)).decode()] for n in z.namelist()]))
`;
  const out = execFileSync('python3', ['-I', '-c', code, file], { maxBuffer: 1 << 28 });
  return new Map(JSON.parse(out).map(([name, data]) => [name, Buffer.from(data, 'base64')]));
}

// Puts the media of the archive back into the records, in the same shape `contents` returns.
function restore(value, entries) {
  if (Array.isArray(value)) return value.map((item) => restore(item, entries));
  if (value === null || typeof value !== 'object') return value;
  if (value.$file) {
    const bytes = entries.get(value.$file);
    assert.ok(bytes, `missing entry ${value.$file}`);
    return value.array
      ? { floats: sha(bytes), length: value.length }
      : { blob: sha(bytes), size: bytes.length };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, restore(item, entries)]),
  );
}

let downloads = 0;
async function save(page, name) {
  const waiting = page.waitForEvent('download');
  await button(page, name).click();
  const download = await waiting;
  downloads += 1;
  const file = path.join(work, `download-${downloads}.zip`);
  await download.saveAs(file);
  return { file, name: download.suggestedFilename() };
}

/* ------------------------------------------------------------ helpers of the sheet */

const sheet = (page) => page.locator('#conteudo-folha');
const text = async (page) => (await sheet(page).innerText()).replace(/\n+/g, '\n').trim();
const button = (page, name) => sheet(page).getByRole('button', { name, exact: true });
const shot = async (page, name) => {
  if (!shots) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shots, name + '.png') });
};
const fromSettings = async (page) => {
  await page.click('#abrir-ajustes');
  await button(page, 'Exportar meu álbum').click();
};
// "Fechar" is the last button of every export sheet but the progress one
const closesLast = async (page) =>
  assert.equal((await sheet(page).locator('button').allTextContents()).at(-1), 'Fechar');
const closeSheet = async (page) => {
  await page.evaluate(() => document.getElementById('folha').close());
  await page.waitForTimeout(50);
};
const notice = (page) => page.locator('#recado').textContent();
const SHARE_FAILED = 'Não consegui compartilhar. Use Salvar o arquivo.';
// on screen and not covered by the sheet or cut off by its scrolling
const inSight = (locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return element.contains(hit) && box.top >= 0 && box.bottom <= innerHeight;
  });
const today = () => {
  const now = new Date();
  const two = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

const main = await serve();

try {
  /* ---------------------------------------------- one file, from Settings */
  let page = await open();
  await seed(page);
  const before = await contents(page);
  await page.click('#abrir-ajustes');
  assert.match(await sheet(page).innerText(), versionText);
  const order = await sheet(page)
    .locator('button')
    .evaluateAll((all) => all.map((b) => b.textContent));
  assert.equal(order[order.indexOf('O que eu ensinei') + 1], 'Exportar meu álbum');
  await button(page, 'O que eu ensinei').click();
  // the same list the sheet counts as "de 3 espécies"
  await sheet(page).locator('li.ensinada').first().waitFor();
  assert.equal(await sheet(page).locator('li.ensinada').count(), 3);
  await closeSheet(page);
  await page.evaluate(() => {
    window.__snapshots = 0;
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (stores, ...rest) {
      if (Array.isArray(stores) && stores.length === 6) window.__snapshots += 1;
      return transaction.call(this, stores, ...rest);
    };
  });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').waitFor();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__snapshots), 1, 'one tap opens once');
  const first = await text(page);
  assert.equal(
    first,
    [
      'Exportar meu álbum',
      'Vai tudo o que está guardado neste navegador:',
      '3 encontros no álbum',
      '3 registros',
      '2 gravações',
      '3 fotos',
      '4 cantos ensinados, de 3 espécies',
      'Tamanho: menos de 1 MB.',
      'O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem ter vozes.'
        + ' Guarde com você e não publique.',
      'Se você usa o Coaxo instalado e também no navegador, exporte nos dois.',
      'Preparar o arquivo',
      'Fechar',
    ].join('\n'),
  );
  await shot(page, '1-abre');
  ok('Settings button opens the sheet; the counts match the database');

  await page.evaluate(() => {
    window.__built = 0;
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      if (blob.type === 'application/zip') window.__built += 1;
      return create(blob);
    };
  });
  await button(page, 'Preparar o arquivo').click();
  await button(page, /^Salvar o arquivo/).waitFor();
  assert.match(await text(page), /^O arquivo está pronto/);
  assert.equal(await button(page, 'Compartilhar').count(), 0);
  assert.equal(await page.evaluate(() => window.__built), 0);
  const saved = await save(page, 'Salvar o arquivo (menos de 1 MB)');
  assert.equal(saved.name, `coaxo-album-${today()}.zip`);
  await button(page, 'Salvar de novo (menos de 1 MB)').waitFor();
  assert.match(
    await text(page),
    /Confira se o arquivo apareceu nos seus downloads antes de apagar qualquer coisa daqui\./,
  );
  assert.equal(await sheet(page).locator('.cheio').count(), 0);
  await save(page, 'Salvar de novo (menos de 1 MB)');
  assert.equal(await page.evaluate(() => window.__built), 1);
  await shot(page, '2-pronto');
  ok('one file: built only on tap, downloads, label changes, hint appears');

  const entries = unzip(saved.file);
  const backup = JSON.parse(entries.get('backup.json'));
  assert.equal([...entries.keys()][0], 'backup.json');
  assert.equal(backup.format, 'coaxo-backup');
  assert.equal(backup.version, 1);
  assert.deepEqual(backup.source, { app: 'legacy', appVersion: version, databaseVersion: 3 });
  assert.equal(before.version, 3);
  assert.deepEqual(backup.missing, []);
  for (const [store, records] of Object.entries(before.stores)) {
    assert.deepEqual(restore(backup.stores[store], entries), records, `store ${store}`);
    assert.equal(backup.counts[store], records.length);
  }
  const preferences = Object.fromEntries(
    Object.entries(before.storage)
      .filter(([key]) => key.startsWith('coaxo-') && key !== 'coaxo-fotos')
      .map(([key, value]) => [key.slice('coaxo-'.length), JSON.parse(value)]),
  );
  assert.deepEqual(backup.preferences, preferences);
  assert.deepEqual(Object.keys(preferences).sort(), ['capas', 'lugar', 'vermelha']);
  const media = [...entries.keys()].filter((n) => n !== 'backup.json' && n !== 'README.txt');
  assert.deepEqual(Object.keys(backup.files).sort(), media.sort());
  const madeBy = new RegExp(`pela versão ${version.replace('.', '\\.')} do Coaxo`);
  assert.match(entries.get('README.txt').toString(), madeBy);
  ok('the downloaded file matches the database item by item, including `capas`');

  assert.deepEqual(await contents(page), before);
  ok('database and localStorage are identical after exporting');

  await closesLast(page);
  await page.evaluate(() => {
    window.__revoked = 0;
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (address) => {
      window.__revoked += 1;
      revoke(address);
    };
  });
  await button(page, 'Fechar').click();
  await page.waitForTimeout(100);
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').waitFor();
  assert.equal(await text(page), first);
  assert.equal(await page.evaluate(() => window.__revoked), 0);
  ok('closing the ready sheet keeps the download; opening again starts at the first sheet');
  await page.context().close();

  /* ---------------------------------------------- several parts and sharing */
  // the real limit is 500 MB: lowered here so that small sounds fill three parts
  const small = await serve({ partBytes: 3_000_000 });
  page = await open({ share: 'yes', server: small });
  await seedSounds(page, 6, 1_300_000);
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').waitFor();
  assert.match(await text(page), /Tamanho: cerca de 8 MB, em 3 arquivos\./);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Salvar a parte 1 de 3 (3 MB)').waitFor();
  let now = await text(page);
  assert.match(now, /^São 3 arquivos, 8 MB ao todo\nSalve todos: cada um leva uma parte/);
  assert.equal(await button(page, 'Compartilhar').count(), 3);
  const filled = () => sheet(page).locator('.cheio').allTextContents();
  assert.deepEqual(await filled(), ['Salvar a parte 1 de 3 (3 MB)']);
  await shot(page, '3-partes');
  await closesLast(page);
  const second = await save(page, 'Salvar a parte 2 de 3 (3 MB)');
  assert.equal(second.name, `coaxo-album-${today()}-parte-2-de-3.zip`);
  await button(page, 'Salvar de novo a parte 2 de 3 (3 MB)').waitFor();
  assert.equal(ui.formatSize(statSync(second.file).size), '3 MB');
  assert.deepEqual(await filled(), ['Salvar a parte 1 de 3 (3 MB)']);
  const one = await save(page, 'Salvar a parte 1 de 3 (3 MB)');
  await button(page, 'Salvar de novo a parte 1 de 3 (3 MB)').waitFor();
  assert.deepEqual(await filled(), ['Salvar a parte 3 de 3 (3 MB)']);
  await button(page, 'Compartilhar').nth(2).click();
  assert.deepEqual(await page.evaluate(() => window.__shared), [
    `coaxo-album-${today()}-parte-3-de-3.zip`,
  ]);
  assert.equal(await button(page, 'Salvar a parte 3 de 3 (3 MB)').count(), 1);
  const three = await save(page, 'Salvar a parte 3 de 3 (3 MB)');
  const sounds = [];
  const ids = new Set();
  for (const [i, part] of [one, second, three].entries()) {
    const inside = unzip(part.file);
    const json = JSON.parse(inside.get('backup.json'));
    assert.deepEqual(json.part, { number: i + 1, total: 3 });
    assert.equal(json.stores.sons.length, 6);
    ids.add(json.exportId);
    sounds.push(...[...inside.keys()].filter((n) => n.startsWith('sons/')));
  }
  assert.equal(ids.size, 1);
  assert.equal(new Set(sounds).size, 6);
  assert.equal(sounds.length, 6);
  ok('parts: sizes before saving, one filled button, sharing keeps the Save label');
  await page.context().close();

  /* ---------------------------------------------- share closed or failing */
  for (const share of ['abort', 'error']) {
    page = await open({ share });
    await seedSounds(page, 1, 1000);
    await fromSettings(page);
    await button(page, 'Preparar o arquivo').click();
    await button(page, 'Compartilhar').click();
    await page.waitForTimeout(200);
    const warning = sheet(page).getByRole('alert');
    assert.equal(await warning.count(), share === 'error' ? 1 : 0);
    if (share === 'error') {
      assert.equal(await warning.textContent(), SHARE_FAILED);
      assert.ok(await inSight(warning), 'the warning is in sight');
      await shot(page, '4-compartilhar-falhou');
    }
    assert.equal(await button(page, 'Compartilhar').count(), 1);
    await page.context().close();
  }
  // a short screen with three parts: the sheet scrolls
  page = await open({ share: 'error', server: small, viewport: { width: 360, height: 640 } });
  await seedSounds(page, 6, 1_300_000);
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Salvar a parte 1 de 3 (3 MB)').waitFor();
  for (const index of [0, 2, 2]) {
    await button(page, 'Compartilhar').nth(index).click();
    await page.waitForTimeout(200);
    const warning = sheet(page).getByRole('alert');
    assert.equal(await warning.count(), 1);
    assert.ok(await inSight(warning), `the warning of part ${index + 1} is in sight`);
  }
  await shot(page, '4b-compartilhar-falhou-pequena');
  await page.context().close();
  ok('sharing: closing the system sheet changes nothing; another failure warns in the sheet');

  /* ---------------------------------------------- errors, empty, cancel */
  page = await open();
  await fromSettings(page);
  await sheet(page).getByText('Ainda não há nada para exportar.').waitFor();
  assert.equal(
    await text(page),
    'Exportar meu álbum\nAinda não há nada para exportar.'
      + ' Grave um canto ou tire uma foto primeiro.\nFechar',
  );
  await button(page, 'Fechar').click();
  ok('nothing stored: message and only "Fechar"');

  await seedSounds(page, 4, 1000);
  // faults are injected in the browser, under the real data layer
  await page.evaluate(() => {
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (window.__locked) throw new DOMException('locked', 'InvalidStateError');
      return transaction.apply(this, args);
    };
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function () {
      window.__reads = (window.__reads || 0) + 1;
      if (window.__holdAt && window.__reads === window.__holdAt) {
        await new Promise((resolve) => (window.__release = resolve));
      }
      return read.call(this);
    };
    window.__locked = true;
  });
  await fromSettings(page);
  await sheet(page).getByText('Não consegui ler o que está guardado.').waitFor();
  assert.match(await text(page), /Feche as outras abas do Coaxo e tente de novo\./);
  assert.equal(await button(page, 'Preparar o arquivo').count(), 0);
  await closesLast(page);
  await closeSheet(page);
  await page.evaluate(() => (window.__locked = false));
  ok('reading fails: message, no file offered');

  // holds the second sound, so the first of four is done
  const cancel = async (close) => {
    await page.evaluate(() => {
      window.__reads = 0;
      window.__holdAt = 2;
      window.__release = null;
    });
    await fromSettings(page);
    await button(page, 'Preparar o arquivo').click();
    await page.waitForFunction(() => window.__release);
    assert.equal(await text(page), 'Preparando o arquivo\nDeixe esta tela aberta.\nCancelar');
    assert.equal(await sheet(page).locator('progress').evaluate((p) => p.value), 0.25);
    if (close === 'button') {
      await shot(page, '5-preparando');
      await button(page, 'Cancelar').click();
    } else {
      await page.mouse.click(10, 10);
    }
    await page.waitForTimeout(100);
    await page.evaluate(() => window.__release());
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__reads), 2, 'no reading after cancelling');
    assert.equal(await page.evaluate(() => document.getElementById('folha').open), false);
    await page.evaluate(() => (window.__holdAt = 0));
  };
  await cancel('button');
  ok('progress, and "Cancelar" stops the reading');
  await cancel('outside');
  ok('closing the sheet also stops the reading');

  await page.evaluate(() => {
    window.__uuid = crypto.randomUUID;
    crypto.randomUUID = () => {
      throw new Error('boom');
    };
  });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Tentar de novo').waitFor();
  assert.match(await text(page), /^Não consegui preparar o arquivo\./);
  await closesLast(page);
  assert.equal(await sheet(page).getByRole('button', { name: /Salvar/ }).count(), 0);
  await page.evaluate(() => {
    crypto.randomUUID = window.__uuid;
    window.__reads = 0;
  });
  await button(page, 'Tentar de novo').evaluate((element) => {
    element.click();
    element.click();
  });
  await button(page, /^Salvar o arquivo/).waitFor();
  await page.waitForTimeout(300);
  // four sounds, backup.json and README.txt
  assert.equal(await page.evaluate(() => window.__reads), 6, 'a double tap prepares once');
  await closeSheet(page);
  ok('preparing fails: no file offered, "Tentar de novo" works');

  if (chromium) {
    await page.click('#botao');
    await page.waitForFunction(
      () => document.getElementById('tela-ouvir').dataset.estado === 'ouvindo',
    );
    await fromSettings(page);
    await page.waitForFunction(() => document.getElementById('recado').textContent);
    assert.equal(await notice(page), 'Pare a escuta antes de exportar.');
    assert.equal(await page.evaluate(() => document.getElementById('folha').open), false);
    ok('while listening: warns and does not open');
  }
  await page.context().close();

  /* ---------------------------------------------- media that cannot be read */
  page = await open();
  await seed(page);
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    // the CRC pass reads slices: the 5000 byte sound fails, everything else is read
    Blob.prototype.arrayBuffer = async function () {
      if (this.size === 5000) throw new DOMException('gone', 'NotReadableError');
      return read.call(this);
    };
  });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, /^Salvar o arquivo/).waitFor();
  assert.match(await text(page), /Não consegui ler 1 gravação\. O resto está no arquivo\./);
  ok('an unreadable sound is reported and the file is still offered');
  await page.context().close();

  /* ---------------------------------------------- the invitation at the end of the Album */
  for (const place of [false, true]) {
    page = await open({ place });
    const invite = page.locator('#tela-album .guardar-copia');
    const check = async () => {
      await invite.waitFor({ state: 'attached', timeout: 60_000 });
      await page.waitForTimeout(300);
      assert.equal(await invite.count(), 1);
      assert.ok(
        await page.evaluate(() =>
          document.getElementById('tela-album').lastElementChild.matches('.guardar-copia'),
        ),
      );
    };
    await page.click('nav button[data-tela=album]');
    await check();
    assert.equal(
      (await invite.innerText()).replace(/\n+/g, '\n').trim(),
      'Seu álbum fica só neste aparelho.\nGuarde uma cópia dele num arquivo.\n'
        + 'Exportar meu álbum',
    );
    if (place) {
      for (const choice of ['pais', 'minhas', 'aqui']) {
        await page.click(`#tela-album [data-escopo=${choice}]`);
        await page.waitForSelector(`#tela-album [data-escopo=${choice}][aria-pressed=true]`);
        await check();
      }
      for (const filter of ['coladas', 'faltam', 'todas']) {
        await page.click(`#tela-album [data-mostrar=${filter}]`);
        await page.waitForSelector(`#tela-album [data-mostrar=${filter}][aria-pressed=true]`);
        await check();
      }
    }
    await page.click('nav button[data-tela=perto]');
    await page.click('nav button[data-tela=album]');
    await check();
    await invite.scrollIntoViewIfNeeded();
    await shot(page, place ? '6-album-com-lugar' : '7-album-sem-lugar');
    await invite.getByRole('button', { name: 'Exportar meu álbum' }).click();
    // nothing stored here: the same sheet, with its empty message
    await sheet(page).getByText('Ainda não há nada para exportar.').waitFor();
    await closeSheet(page);
    await seedSounds(page, 1, 1000);
    await invite.getByRole('button', { name: 'Exportar meu álbum' }).click();
    await button(page, 'Preparar o arquivo').waitFor();
    await page.context().close();
  }
  ok('Album: invitation is last, appears once, in every view, and opens the same sheet');

  /* ---------------------------------------------- without internet */
  const installed = (page) =>
    page.waitForFunction(
      () => navigator.serviceWorker.controller,
      null,
      { timeout: 180_000 },
    );
  const exportAll = async (page) => {
    await fromSettings(page);
    await button(page, 'Preparar o arquivo').click();
    await button(page, /^Salvar o arquivo/).waitFor();
    const file = await save(page, /^Salvar o arquivo/);
    const inside = unzip(file.file);
    return { inside, backup: JSON.parse(inside.get('backup.json')) };
  };

  const offline = await serve();
  page = await open({ server: offline, offlineCapable: true });
  await installed(page);
  await seed(page);
  const stored = await contents(page);
  // From here on there is only what the service worker installed: one visit, so the models (cached
  // as the second visit asks for them, already in 10.1) are not there and the export must not care.
  await offline.stop();
  await page.reload();
  const alone = await exportAll(page);
  assert.deepEqual(restore(alone.backup.stores.sons, alone.inside), stored.stores.sons);
  ok('without internet, right after installing: the app opens and exports');
  await page.context().close();

  /* ---------------------------------------------- from 10.1 to this one */
  // afcbce9 is the published 10.1
  const oldTar = path.join(work, 'old.tar');
  const oldRoot = path.join(work, 'old');
  mkdirSync(oldRoot);
  execFileSync('git', ['-C', root, 'archive', '-o', oldTar, 'afcbce9', 'app']);
  execFileSync('tar', ['-xf', oldTar, '-C', oldRoot]);

  const site = await serve();
  site.root = path.join(oldRoot, 'app');
  page = await open({ server: site, offlineCapable: true });
  await installed(page);
  await page.reload();
  await ready(page);
  await seed(page);
  const old = await contents(page);
  const names = () => page.evaluate(async () => (await caches.keys()).sort());
  assert.ok((await names()).includes('coaxo-10-1'));

  site.root = app;
  site.requests.length = 0;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.waitForFunction(
    async (current) => {
      const all = await caches.keys();
      return all.includes(current) && !all.includes('coaxo-10-1');
    },
    cacheName,
    { timeout: 180_000 },
  );
  await page.reload();
  await ready(page);
  await page.click('#abrir-ajustes');
  assert.match(await sheet(page).innerText(), versionText);
  await closeSheet(page);
  assert.deepEqual(await contents(page), old);
  assert.deepEqual(site.requests.filter((n) => n.endsWith('.onnx')), []);
  const moved = await exportAll(page);
  for (const [store, records] of Object.entries(old.stores)) {
    assert.deepEqual(restore(moved.backup.stores[store], moved.inside), records, store);
  }
  await site.stop();
  await page.reload();
  await ready(page);
  await exportAll(page);
  ok(`from 10.1 to ${version}: nothing lost, models not downloaded again, exports offline too`);
  await page.context().close();
  await small.stop();

  /* ------------------------- the new screen fails to download on the first visit of the update */
  const flaky = await serve();
  flaky.root = path.join(oldRoot, 'app');
  page = await open({ server: flaky, offlineCapable: true });
  await installed(page);
  await page.reload();
  await ready(page);
  // still under the 10.1 service worker: the new one cannot install
  flaky.root = app;
  flaky.broken = new Set(['/sw.js', '/album-export-ui.js']);
  await page.reload();
  await ready(page);
  await flaky.stop();
  await page.reload();
  await ready(page);
  await page.click('#abrir-ajustes');
  assert.match(await sheet(page).innerText(), versionText);
  await button(page, 'Exportar meu álbum').click();
  await page.waitForFunction(() => document.getElementById('recado').textContent);
  assert.equal(
    await notice(page),
    'Não consegui abrir a exportação. Confira a internet, feche o app e abra de novo.',
  );
  // the toast only shows with no sheet over it
  assert.equal(await page.evaluate(() => document.getElementById('folha').open), false);
  assert.ok(await page.locator('#recado.mostra').isVisible());
  ok('a failed download of the export screen leaves the app opening, online and offline');
  await page.context().close();

  assert.deepEqual(errors, []);
  ok('no errors on the page');
} finally {
  await browser.close();
  await main.stop();
  for (const folder of [work, ...profiles]) rmSync(folder, { recursive: true, force: true });
}
