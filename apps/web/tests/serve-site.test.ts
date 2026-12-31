import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readOptions, type SiteServer, startSiteServer } from '../scripts/serve-site.ts';

let root: string;
let site: SiteServer;
let server: Server;
let siteDir: string;
let legacyDir: string;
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
  siteDir = join(root, '_site');
  legacyDir = join(root, 'legacy');
  const files: Record<string, string> = {
    'index.html': 'home',
    '404.html': 'not here',
    'sobre/index.html': 'about',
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
  await mkdir(legacyDir);
  await writeFile(join(legacyDir, 'index.html'), 'legacy home');
  site = await startSiteServer({ siteDir, port: 0 });
  server = site.server;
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
    expect(await get('/coaxo/sobre/')).toMatchObject({ status: 200, body: 'about' });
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
    ['/coaxo/sobre', '/coaxo/sobre/'],
    ['/coaxo/sobre?a=1', '/coaxo/sobre/?a=1'],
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
    expect(reply.body).toBe('not here');
    expect(reply.headers['content-type']).toBe('text/html; charset=utf-8');
  });

  it('answers HEAD of a missing file with 404 and no body', async () => {
    expect(await get('/coaxo/nada.js', 'HEAD')).toMatchObject({ status: 404, body: '' });
  });

  it('swaps the folder on the same port, with a plain 404 when there is no 404.html', async () => {
    site.serveFrom(legacyDir);
    try {
      expect(await get('/coaxo/')).toMatchObject({ status: 200, body: 'legacy home' });
      expect(await get('/coaxo/app.js')).toMatchObject({ status: 404, body: '404 Not Found\n' });
    } finally {
      site.serveFrom(siteDir);
    }
    expect(await get('/coaxo/')).toMatchObject({ status: 200, body: 'home' });
  });

  it('refuses methods other than GET and HEAD', async () => {
    expect((await get('/coaxo/', 'POST')).status).toBe(405);
  });
});

describe('command line', () => {
  it('serves _site/ on port 4173 by default', () => {
    expect(readOptions([])).toEqual({ siteDir: expect.stringMatching(/_site$/), port: 4173 });
  });

  it('serves the current app with --site legacy, on the port asked for', () => {
    expect(readOptions(['--site', 'legacy', '--port', '4174'])).toEqual({
      siteDir: expect.stringMatching(/apps[/\\]legacy$/),
      port: 4174,
    });
  });

  it.each([
    [['--site', 'old'], 'Invalid site'],
    [['--port', '70000'], 'Invalid port'],
    [['--port', 'abc'], 'Invalid port'],
  ])('refuses %j', (args, message) => {
    expect(() => readOptions(args)).toThrow(message);
  });
});
