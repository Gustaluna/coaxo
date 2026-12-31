// Tests the "export my album" screen in a real browser, with fake data in place of the data layer.
// Usage: node testes/testar_exportar_tela.mjs [screenshots folder]
// Needs: npm i playwright && npx playwright install chromium
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacy = path.join(root, 'apps', 'legacy');
const app = existsSync(legacy) ? legacy : path.join(root, 'app');
const shots = process.argv[2] && path.resolve(process.argv[2]);
if (shots) mkdirSync(shots, { recursive: true });
const ok = (text) => console.log('  ok  ' + text);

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

/* ------------------------------------------------------------ the fake data layer (T2) */

// Controlled by window.__fake, which each test sets before touching a button.
const fakeExport = `
const fake = () => window.__fake;
export const readPreferences = () => ({});
export const summarize = () => fake().summary;
export async function prepareExport({ appVersion, onProgress, signal }) {
  fake().calls.push({ appVersion });
  onProgress(0.25);
  if (fake().mode === 'fail') throw new Error('boom');
  if (fake().mode === 'hang') {
    await new Promise((_, reject) => signal.addEventListener('abort', () => {
      fake().aborted = true;
      reject(new DOMException('cancelled', 'AbortError'));
    }));
  }
  onProgress(1);
  const parts = fake().parts.map(([name, bytes]) => ({
    name,
    bytes,
    build: () => {
      fake().built.push(name);
      return new Blob(['fake zip ' + name], { type: 'application/zip' });
    },
  }));
  return { parts, counts: {}, missing: fake().missing };
}
`;
const fakeSnapshot = `
export async function retrato() {
  if (window.__fake.readFails) throw new Error('locked');
  return {};
}
`;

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
const server = createServer((request, response) => {
  let name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(app, name);
  const send = (body) => {
    const type = types[path.extname(name)] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': type });
    response.end(body);
  };
  if (name === '/album-export.js') return send(fakeExport);
  if (!file.startsWith(app) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404);
    return response.end();
  }
  if (name === '/gravacoes.js') {
    const real = readFileSync(file, 'utf8');
    return send(real.includes('function retrato') ? real : real + fakeSnapshot);
  }
  send(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  channel: process.env.CANAL,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const errors = [];

const full = {
  encontros: 34,
  registros: 21,
  gravacoes: 18,
  fotos: 25,
  cantosEnsinados: 6,
  especiesEnsinadas: 2,
  capas: 0,
  estimatedBytes: 182_000_000,
  estimatedParts: 1,
  isEmpty: false,
};
const onePart = [['coaxo-album-2026-12-31.zip', 182_000_000]];
const threeParts = [498, 487, 215].map((mb, i) => [
  `coaxo-album-2026-12-31-parte-${i + 1}-de-3.zip`,
  mb * 1_000_000,
]);

// share: 'none' (no support), 'yes', 'abort' or 'error'
async function open({ share = 'none', place = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
    permissions: ['microphone'],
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
      if (place) {
        const recife = { nome: 'Recife', lat: -8.05, lon: -34.9 };
        localStorage.setItem('coaxo-lugar', JSON.stringify(recife));
      }
    },
    { share, place },
  );
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => document.body.dataset.pronto, null, { timeout: 120_000 });
  return page;
}
const setFake = (page, over = {}) =>
  page.evaluate(
    (value) => {
      window.__fake = { calls: [], built: [], missing: [], readFails: false, ...value };
    },
    { summary: full, parts: onePart, mode: 'ok', ...over },
  );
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

try {
  /* ---------------------------------------------- one file, from Settings */
  let page = await open();
  await setFake(page);
  await page.click('#abrir-ajustes');
  const order = await sheet(page)
    .locator('button')
    .evaluateAll((all) => all.map((b) => b.textContent));
  assert.equal(order[order.indexOf('O que eu ensinei') + 1], 'Exportar meu álbum');
  await button(page, 'Exportar meu álbum').click();
  await button(page, 'Preparar o arquivo').waitFor();
  const first = await text(page);
  assert.equal(
    first,
    [
      'Exportar meu álbum',
      'Vai tudo o que está guardado neste navegador:',
      '34 encontros no álbum',
      '21 registros',
      '18 gravações',
      '25 fotos',
      '6 cantos ensinados, de 2 espécies',
      'Tamanho: cerca de 182 MB.',
      'O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem ter vozes.'
        + ' Guarde com você e não publique.',
      'Se você usa o Coaxo instalado e também no navegador, exporte nos dois.',
      'Preparar o arquivo',
      'Fechar',
    ].join('\n'),
  );
  await shot(page, '1-abre');
  ok('Settings button sits below "O que eu ensinei" and opens the sheet with the spec text');

  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Salvar o arquivo (182 MB)').waitFor();
  assert.match(await text(page), /^O arquivo está pronto/);
  assert.equal(await button(page, 'Compartilhar').count(), 0);
  assert.deepEqual(await page.evaluate(() => window.__fake.built), []);
  const version = await page.evaluate(() => window.__fake.calls[0].appVersion);
  assert.match(version, /^\d+\.\d+$/);
  let waiting = page.waitForEvent('download');
  await button(page, 'Salvar o arquivo (182 MB)').click();
  let download = await waiting;
  assert.equal(download.suggestedFilename(), onePart[0][0]);
  assert.equal(readFileSync(await download.path(), 'utf8'), 'fake zip ' + onePart[0][0]);
  await button(page, 'Salvar de novo (182 MB)').waitFor();
  assert.match(
    await text(page),
    /Confira se o arquivo apareceu nos seus downloads antes de apagar qualquer coisa daqui\./,
  );
  assert.equal(await sheet(page).locator('.cheio').count(), 0);
  waiting = page.waitForEvent('download');
  await button(page, 'Salvar de novo (182 MB)').click();
  await waiting;
  assert.deepEqual(await page.evaluate(() => window.__fake.built), [onePart[0][0]]);
  await shot(page, '2-pronto');
  ok('one file: built only on tap, downloads, label changes, hint appears');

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
  page = await open({ share: 'yes' });
  await setFake(page, {
    summary: { ...full, estimatedBytes: 1_200_000_000, estimatedParts: 3 },
    parts: threeParts,
    missing: [
      { store: 'sons', key: 9, path: '', reason: 'NotReadableError' },
      { store: 'fotos', key: 1, path: 'corte', reason: 'NotReadableError' },
    ],
  });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').waitFor();
  assert.match(await text(page), /Tamanho: cerca de 1,2 GB, em 3 arquivos\./);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Salvar a parte 1 de 3 (498 MB)').waitFor();
  let now = await text(page);
  assert.match(now, /^São 3 arquivos, 1,2 GB ao todo\nSalve todos: cada um leva uma parte/);
  assert.match(now, /Não consegui ler 1 gravação e 1 foto\. O resto está no arquivo\./);
  assert.equal(await button(page, 'Compartilhar').count(), 3);
  const filled = () => sheet(page).locator('.cheio').allTextContents();
  assert.deepEqual(await filled(), ['Salvar a parte 1 de 3 (498 MB)']);
  await shot(page, '3-partes');
  await closesLast(page);
  waiting = page.waitForEvent('download');
  await button(page, 'Salvar a parte 2 de 3 (487 MB)').click();
  download = await waiting;
  assert.equal(download.suggestedFilename(), threeParts[1][0]);
  await button(page, 'Salvar de novo a parte 2 de 3 (487 MB)').waitFor();
  assert.deepEqual(await filled(), ['Salvar a parte 1 de 3 (498 MB)']);
  waiting = page.waitForEvent('download');
  await button(page, 'Salvar a parte 1 de 3 (498 MB)').click();
  await waiting;
  await button(page, 'Salvar de novo a parte 1 de 3 (498 MB)').waitFor();
  assert.deepEqual(await filled(), ['Salvar a parte 3 de 3 (215 MB)']);
  await button(page, 'Compartilhar').nth(2).click();
  assert.deepEqual(await page.evaluate(() => window.__shared), [threeParts[2][0]]);
  assert.equal(await button(page, 'Salvar a parte 3 de 3 (215 MB)').count(), 1);
  ok('parts: sizes before saving, one filled button, sharing keeps the Save label');
  await page.context().close();

  /* ---------------------------------------------- share closed or failing */
  for (const share of ['abort', 'error']) {
    page = await open({ share });
    await setFake(page);
    await fromSettings(page);
    await button(page, 'Preparar o arquivo').click();
    await button(page, 'Compartilhar').click();
    await page.waitForTimeout(200);
    const notice = await page.locator('#recado').textContent();
    const expected = 'Não consegui compartilhar. Use Salvar o arquivo.';
    assert.equal(notice, share === 'error' ? expected : '');
    assert.equal(await button(page, 'Compartilhar').count(), 1);
    if (share === 'error') await shot(page, '4-compartilhar-falhou');
    await page.context().close();
  }
  ok('sharing: closing the system sheet changes nothing; another failure warns');

  /* ---------------------------------------------- errors, empty, cancel */
  page = await open();
  await setFake(page, { summary: { ...full, isEmpty: true } });
  await fromSettings(page);
  await sheet(page).getByText('Ainda não há nada para exportar.').waitFor();
  assert.equal(
    await text(page),
    'Exportar meu álbum\nAinda não há nada para exportar.'
      + ' Grave um canto ou tire uma foto primeiro.\nFechar',
  );
  await button(page, 'Fechar').click();
  ok('nothing stored: message and only "Fechar"');

  await setFake(page, { readFails: true });
  await fromSettings(page);
  await sheet(page).getByText('Não consegui ler o que está guardado.').waitFor();
  assert.match(await text(page), /Feche as outras abas do Coaxo e tente de novo\./);
  assert.equal(await button(page, 'Preparar o arquivo').count(), 0);
  await closesLast(page);
  await closeSheet(page);
  ok('reading fails: message, no file offered');

  await setFake(page, { mode: 'hang' });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Cancelar').waitFor();
  assert.equal(await text(page), 'Preparando o arquivo\nDeixe esta tela aberta.\nCancelar');
  assert.equal(await sheet(page).locator('progress').evaluate((p) => p.value), 0.25);
  await shot(page, '5-preparando');
  await button(page, 'Cancelar').click();
  await page.waitForFunction(() => window.__fake.aborted);
  assert.equal(await page.evaluate(() => document.getElementById('folha').open), false);
  ok('progress, and "Cancelar" aborts');

  await setFake(page, { mode: 'hang' });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Cancelar').waitFor();
  await page.mouse.click(10, 10);
  await page.waitForFunction(() => window.__fake.aborted);
  ok('closing the sheet also aborts');

  await setFake(page, { mode: 'fail' });
  await fromSettings(page);
  await button(page, 'Preparar o arquivo').click();
  await button(page, 'Tentar de novo').waitFor();
  assert.match(await text(page), /^Não consegui preparar o arquivo\./);
  await closesLast(page);
  assert.equal(await sheet(page).getByRole('button', { name: /Salvar/ }).count(), 0);
  await page.evaluate(() => (window.__fake.mode = 'ok'));
  await button(page, 'Tentar de novo').click();
  await button(page, 'Salvar o arquivo (182 MB)').waitFor();
  await closeSheet(page);
  ok('preparing fails: no file offered, "Tentar de novo" works');

  await page.click('#botao');
  await page.waitForFunction(
    () => document.getElementById('tela-ouvir').dataset.estado === 'ouvindo',
  );
  await setFake(page);
  await fromSettings(page);
  await page.waitForFunction(() => document.getElementById('recado').textContent);
  assert.equal(await page.locator('#recado').textContent(), 'Pare a escuta antes de exportar.');
  assert.equal(await page.evaluate(() => document.getElementById('folha').open), false);
  ok('while listening: warns and does not open');
  await page.context().close();

  /* ---------------------------------------------- the invitation at the end of the Album */
  for (const place of [false, true]) {
    page = await open({ place });
    await setFake(page);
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
    await button(page, 'Preparar o arquivo').waitFor();
    assert.equal(await text(page), first);
    await page.context().close();
  }
  ok('Album: invitation is last, appears once, in every view, and opens the same sheet');

  assert.deepEqual(errors, []);
  ok('no errors on the page');
} finally {
  await browser.close();
  server.close();
}
