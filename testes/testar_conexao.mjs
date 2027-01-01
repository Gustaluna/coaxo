// Tests, in a real browser, that gravacoes.js gets over a lost database connection: closed by the
// browser, blocked, or never opened. Only the data module is loaded, not the app.
// Usage: node testes/testar_conexao.mjs
// Needs: npm i playwright && npx playwright install chromium
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(root, 'apps', 'legacy', 'gravacoes.js'));

const server = createServer((request, response) => {
  const module = request.url === '/gravacoes.js';
  response.writeHead(200, { 'content-type': module ? 'text/javascript' : 'text/html' });
  response.end(module ? source : '<!doctype html><title>coaxo</title>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: process.env.CANAL });

// Each case gets an empty database. The page keeps every connection the module opens, so a case
// can close it the way the browser would, and counts the transactions.
async function inNewPage(run) {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.connections = [];
    window.transactions = 0;
    const open = indexedDB.open.bind(indexedDB);
    window.rawOpen = open;
    indexedDB.open = (...args) => {
      const request = open(...args);
      request.addEventListener('success', () => window.connections.push(request.result));
      return request;
    };
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      window.transactions += 1;
      return transaction.apply(this, args);
    };
  });
  const page = await context.newPage();
  await page.goto(url);
  try {
    return await page.evaluate(run);
  } finally {
    await context.close();
  }
}

const cases = [
  [
    'a connection closed without notice: the next write is saved, once',
    async () => {
      const db = await import('./gravacoes.js');
      await db.guardarFicha({ quando: 1 });
      window.connections[0].close();
      await db.guardar({ quando: 2 }, new Blob(['som']));
      return { records: (await db.listar()).length, connections: window.connections.length };
    },
    { records: 2, connections: 2 },
  ],
  [
    'the close event forgets the connection before anyone uses it',
    async () => {
      const db = await import('./gravacoes.js');
      await db.listar();
      window.connections[0].close();
      window.connections[0].dispatchEvent(new Event('close'));
      window.transactions = 0;
      await db.guardarFicha({ quando: 1 });
      return { transactions: window.transactions, connections: window.connections.length };
    },
    { transactions: 1, connections: 2 },
  ],
  [
    'indexedDB.open throwing is not kept: the next call opens',
    async () => {
      const db = await import('./gravacoes.js');
      const open = indexedDB.open;
      indexedDB.open = () => {
        throw new DOMException('denied', 'SecurityError');
      };
      const first = await db.guardarFicha({ quando: 1 }).then(() => 'saved', (e) => e.name);
      indexedDB.open = open;
      await db.guardarFicha({ quando: 2 });
      return { first, records: (await db.listar()).length };
    },
    { first: 'SecurityError', records: 1 },
  ],
  [
    'a blocked open is not kept, and its late connection is closed',
    async () => {
      const db = await import('./gravacoes.js');
      // An older version of the database, held open by someone who does not let it go.
      const old = await new Promise((resolve) => {
        const request = window.rawOpen('coaxo', 2);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('fichas', { keyPath: 'id', autoIncrement: true });
          request.result.createObjectStore('sons');
          request.result.createObjectStore('licoes', { keyPath: 'id', autoIncrement: true });
          request.result.createObjectStore('ensinadas', { keyPath: 'sci' });
        };
        request.onsuccess = () => resolve(request.result);
      });
      const first = await db.listar().then(() => 'listed', (e) => e.message);
      old.close();
      await db.guardarFicha({ quando: 1 });
      // Only a database with no connection left open can be deleted without waiting.
      window.connections.at(-1).close();
      const late = await new Promise((resolve) => {
        const request = indexedDB.deleteDatabase('coaxo');
        request.onblocked = () => resolve('left open');
        request.onsuccess = () => resolve('closed');
      });
      return { first, late };
    },
    { first: 'feche as outras abas do Coaxo', late: 'closed' },
  ],
  [
    'a transaction that already started is never repeated',
    async () => {
      const db = await import('./gravacoes.js');
      await db.listar();
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = () => {
        throw new DOMException('inside', 'InvalidStateError');
      };
      window.transactions = 0;
      const result = await db.guardarFicha({ quando: 1 }).then(() => 'saved', (e) => e.name);
      IDBObjectStore.prototype.add = add;
      return { result, transactions: window.transactions };
    },
    { result: 'InvalidStateError', transactions: 1 },
  ],
];

let failures = 0;
try {
  for (const [name, run, expected] of cases) {
    try {
      assert.deepEqual(await inNewPage(run), expected);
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
