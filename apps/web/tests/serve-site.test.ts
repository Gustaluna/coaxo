import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startSiteServer } from '../scripts/serve-site.ts';

let root: string;
let server: Server;
let port: number;

type Reply = {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
};

/** Sends the path exactly as written; fetch() would resolve ".." before sending it. */
function get(path: string, method = 'GET'): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ host: '127.0.0.1', port, path, method }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => {
        body += chunk;
      });
      response.on('end', () => {
        resolve({ status: response.statusCode ?? 0, headers: response.headers, body });
      });
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'serve-site-'));
  const siteDir = join(root, '_site');
  const files: Record<string, string> = {
    'index.html': 'home',
    'novo/index.html': 'new home',
    'app.js': 'js',
    'vendor/ort/ort.mjs': 'mjs',
    'vendor/ort/ort.wasm': 'wasm',
    'manifest.webmanifest': '{}',
    'estilo.css': 'css',
    'dados/a b.json': '{"a":1}',
    'fontes/a.woff2': 'font',
    'icones/icone.svg': '<svg/>',
    'modelo/ouvido.onnx': 'model',
    'vazio/a.txt': 'text',
  };
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(siteDir, path)), { recursive: true });
    await writeFile(join(siteDir, path), content);
  }
  await writeFile(join(root, 'secret.txt'), 'secret');
  server = await startSiteServer({ siteDir, port: 0 });
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  server.close();
  await rm(root, { recursive: true, force: true });
});

describe('serve-site', () => {
  it('listens only on 127.0.0.1', () => {
    expect((server.address() as AddressInfo).address).toBe('127.0.0.1');
  });

  it('serves the index of a folder', async () => {
    expect(await get('/coaxo/')).toMatchObject({ status: 200, body: 'home' });
    expect(await get('/coaxo/novo/')).toMatchObject({ status: 200, body: 'new home' });
  });

  it.each([
    ['index.html', 'text/html; charset=utf-8'],
    ['app.js', 'text/javascript; charset=utf-8'],
    ['vendor/ort/ort.mjs', 'text/javascript; charset=utf-8'],
    ['vendor/ort/ort.wasm', 'application/wasm'],
    ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
    ['estilo.css', 'text/css; charset=utf-8'],
    ['dados/a%20b.json', 'application/json; charset=utf-8'],
    ['fontes/a.woff2', 'font/woff2'],
    ['icones/icone.svg', 'image/svg+xml'],
    ['modelo/ouvido.onnx', 'application/octet-stream'],
  ])('serves %s as %s', async (path, type) => {
    const reply = await get(`/coaxo/${path}`);

    expect(reply.status).toBe(200);
    expect(reply.headers['content-type']).toBe(type);
  });

  it('ignores the query string', async () => {
    expect(await get('/coaxo/modelo/ouvido.onnx?v=3')).toMatchObject({
      status: 200,
      body: 'model',
    });
  });

  it('answers HEAD with the size and no body', async () => {
    const reply = await get('/coaxo/modelo/ouvido.onnx', 'HEAD');

    expect(reply).toMatchObject({ status: 200, body: '' });
    expect(reply.headers['content-length']).toBe('5');
  });

  it.each([
    ['/coaxo', '/coaxo/'],
    ['/coaxo/novo', '/coaxo/novo/'],
    ['/coaxo/novo?a=1', '/coaxo/novo/?a=1'],
  ])('redirects the folder %s to %s', async (from, to) => {
    const reply = await get(from);

    expect(reply.status).toBe(301);
    expect(reply.headers.location).toBe(to);
  });

  it.each([
    '/',
    '/index.html',
    '/coaxonovo/',
    '/coaxo/nada.js',
    '/coaxo/app.js/',
    '/coaxo/vazio/',
    '/coaxo/../secret.txt',
    '/coaxo/%2e%2e/secret.txt',
    '/coaxo/..%2fsecret.txt',
    '/coaxo/%2e%2e%5csecret.txt',
    '/coaxo/%00',
    '/coaxo/%zz',
    `/coaxo/${'a'.repeat(300)}`,
  ])('answers 404 to %s', async (path) => {
    const reply = await get(path);

    expect(reply.status).toBe(404);
    expect(reply.body).not.toContain('secret');
  });

  it('refuses methods other than GET and HEAD', async () => {
    expect((await get('/coaxo/', 'POST')).status).toBe(405);
  });
});
