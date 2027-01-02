// Prova que um evento close atrasado, da folha anterior, não cancela a análise de um arquivo de som,
// e que fechar a folha de verdade ainda cancela.
// Uso: node testes/testar_analise.mjs     (precisa de: npm i playwright && npx playwright install chromium)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'legacy');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };

const server = createServer(async (request, response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  try {
    const body = await readFile(path.join(app, name === '/' ? 'index.html' : name));
    response.writeHead(200, { 'content-type': types[path.extname(name === '/' ? 'index.html' : name)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: process.env.CANAL });

// Does `action` as soon as "Ouvindo o arquivo" shows up, in the middle of the analysis, and
// returns how the screen ends up.
async function analyse(action) {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'pt-BR' });
  const page = await context.newPage();
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector('body[data-pronto]', { timeout: 300000 });
    await page.evaluate((source) => {
      const sheet = document.querySelector('#folha');
      const observer = new MutationObserver(() => {
        if (!document.querySelector('#andamento')) return;
        observer.disconnect();
        window.started = true;
        new Function('sheet', source)(sheet);
      });
      observer.observe(sheet, { subtree: true, childList: true });
    }, action);
    await page.setInputFiles('#arquivo', path.join(app, 'modelo/exemplo.mp3'));
    await page.waitForFunction(() => window.started, null, { timeout: 120000 });
    const saved = await page.waitForSelector('#tela-gravacao:not([hidden]) h1', { timeout: 60000 }).then(() => true, () => false);
    const open = await page.evaluate(() => document.querySelector('#folha').open);
    return { saved, open };
  } finally {
    await context.close();
  }
}

const cases = [
  ['a late close event from the previous sheet does not stop the analysis', "sheet.dispatchEvent(new Event('close'));", { saved: true, open: false }],
  ['the Cancelar button stops the analysis', "sheet.querySelector('[data-fechar]').click();", { saved: false, open: false }],
  ['closing the sheet (Esc, back) stops the analysis', 'sheet.close();', { saved: false, open: false }],
  ['another sheet opened before the close event arrives does not undo the cancel', "sheet.close(); document.querySelector('#abrir-ajustes').click();", { saved: false, open: true }],
  ['a late close event before Cancelar does not disarm it', "sheet.dispatchEvent(new Event('close')); sheet.querySelector('[data-fechar]').click();", { saved: false, open: false }],
];

let failures = 0;
try {
  for (const [name, action, expected] of cases) {
    try {
      assert.deepEqual(await analyse(action), expected);
      console.log('  ok    ' + name);
    } catch (error) {
      failures += 1;
      console.log(`  FAIL  ${name}\n        ${error.message.replace(/\s+/g, ' ').slice(0, 300)}`);
    }
  }
} finally {
  await browser.close();
  server.close();
}
process.exitCode = failures ? 1 : 0;
