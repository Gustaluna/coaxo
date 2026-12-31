import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
  bytes: Buffer;
};

/** Sends the path exactly as written; fetch() would resolve ".." before sending it. */
function get(
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
  target = port,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const options = { host: '127.0.0.1', port: target, path, method, headers };
    const outgoing = request(options, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
      response.on('end', () => {
        const bytes = Buffer.concat(chunks);
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: bytes.toString('utf8'),
          bytes,
        });
      });
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

const DIGITS = '0123456789';
// Over 1 MB, with a period that is not a power of two, so a shifted slice cannot match.
const BIG = Buffer.from(Array.from({ length: 1_500_000 }, (_, i) => i % 251));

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
    'cantos/digits.mp3': DIGITS,
    'base_anuros/a.wav': 'private',
    'dados/Base_Anuros.csv': 'private',
  };
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(siteDir, path)), { recursive: true });
    await writeFile(join(siteDir, path), content);
  }
  await writeFile(join(siteDir, 'cantos/big.mp3'), BIG);
  await writeFile(join(root, 'secret.txt'), 'secret');
  await mkdir(legacyDir);
  await writeFile(join(legacyDir, 'index.html'), 'legacy home');
  await mkdir(join(legacyDir, 'base_anuros'));
  await writeFile(join(legacyDir, 'base_anuros', 'a.wav'), 'private');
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

describe('X-Robots-Tag', () => {
  it.each([
    [200, '/coaxo/', 'GET', {}],
    [206, '/coaxo/cantos/digits.mp3', 'GET', { range: 'bytes=0-3' }],
    [301, '/coaxo/sobre', 'GET', {}],
    [404, '/coaxo/nada.js', 'GET', {}],
    [405, '/coaxo/', 'POST', {}],
    [416, '/coaxo/cantos/digits.mp3', 'GET', { range: 'bytes=10-' }],
  ])('is noindex on %i', async (status, path, method, headers) => {
    const reply = await get(path, method, headers as Record<string, string>);

    expect(reply.status).toBe(status);
    expect(reply.headers['x-robots-tag']).toBe('noindex');
  });

  it('is noindex on a 404 without 404.html', async () => {
    site.serveFrom(legacyDir);
    try {
      const reply = await get('/coaxo/nada.js');

      expect(reply).toMatchObject({ status: 404, body: '404 Not Found\n' });
      expect(reply.headers['x-robots-tag']).toBe('noindex');
    } finally {
      site.serveFrom(siteDir);
    }
  });

  it('is noindex on the current app, served with --site legacy', async () => {
    const { server: legacy } = await startSiteServer({
      siteDir: readOptions(['--site', 'legacy']).siteDir,
      port: 0,
    });
    try {
      const target = (legacy.address() as AddressInfo).port;
      const reply = await get('/coaxo/', 'GET', {}, target);

      expect(reply.status).toBe(200);
      expect(reply.headers['x-robots-tag']).toBe('noindex');
    } finally {
      legacy.close();
    }
  });
});

describe('Range', () => {
  const path = '/coaxo/cantos/digits.mp3';

  it('serves the whole file and says it accepts pieces', async () => {
    const reply = await get(path);

    expect(reply).toMatchObject({ status: 200, body: DIGITS });
    expect(reply.headers['accept-ranges']).toBe('bytes');
  });

  it.each([
    ['bytes=0-3', '0123', 'bytes 0-3/10'],
    ['bytes=4-4', '4', 'bytes 4-4/10'],
    ['bytes=7-', '789', 'bytes 7-9/10'],
    ['bytes=-4', '6789', 'bytes 6-9/10'],
    ['bytes=8-100', '89', 'bytes 8-9/10'],
    ['bytes=-100', DIGITS, 'bytes 0-9/10'],
  ])('answers 206 to %s', async (range, piece, contentRange) => {
    const reply = await get(path, 'GET', { range });

    expect(reply).toMatchObject({ status: 206, body: piece });
    expect(reply.headers['content-range']).toBe(contentRange);
    expect(reply.headers['content-length']).toBe(String(piece.length));
    expect(reply.headers['content-type']).toBe('audio/mpeg');
  });

  it.each(['bytes=10-', 'bytes=50-60', 'bytes=-0'])('answers 416 to %s', async (range) => {
    const reply = await get(path, 'GET', { range });

    expect(reply).toMatchObject({ status: 416, body: '' });
    expect(reply.headers['content-range']).toBe('bytes */10');
  });

  it.each([
    'bytes=0-1,4-5',
    'items=0-3',
    'bytes=10-5',
    'bytes=5-2',
    'bytes=-',
    'bytes=a-b',
    'bytes 0-3',
  ])('ignores %s and serves the whole file', async (range) => {
    const reply = await get(path, 'GET', { range });

    expect(reply).toMatchObject({ status: 200, body: DIGITS });
    expect(reply.headers['content-range']).toBeUndefined();
  });

  it('ignores Range on HEAD', async () => {
    const reply = await get(path, 'HEAD', { range: 'bytes=0-3' });

    expect(reply).toMatchObject({ status: 200, body: '' });
    expect(reply.headers['content-length']).toBe('10');
    expect(reply.headers['accept-ranges']).toBe('bytes');
    expect(reply.headers['content-range']).toBeUndefined();
  });

  it('sends the right piece of a file over 1 MB', async () => {
    const reply = await get('/coaxo/cantos/big.mp3', 'GET', { range: 'bytes=1000001-1400000' });

    expect(reply.status).toBe(206);
    expect(reply.headers['content-range']).toBe('bytes 1000001-1400000/1500000');
    expect(reply.bytes.equals(BIG.subarray(1_000_001, 1_400_001))).toBe(true);
  });
});

describe('base_anuros', () => {
  it.each([
    '/coaxo/base_anuros/a.wav',
    '/coaxo/base_anuros',
    '/coaxo/BASE_ANUROS/a.wav',
    '/coaxo/dados/Base_Anuros.csv',
    '/coaxo/base%5fanuros/a.wav',
    // U+017F, which macOS treats as an "s" in file names.
    '/coaxo/base_anuro%C5%BF/a.wav',
  ])('is never served: %s', async (path) => {
    const reply = await get(path);

    expect(reply.status).toBe(404);
    expect(reply.body).not.toContain('private');
  });

  it('is never served from the current app either', async () => {
    site.serveFrom(legacyDir);
    try {
      expect((await get('/coaxo/base_anuros/a.wav')).status).toBe(404);
    } finally {
      site.serveFrom(siteDir);
    }
  });
});

describe('symbolic links', () => {
  let linked: string;

  // A site of its own, with links that lead out of it, into the recording base and nowhere odd.
  beforeAll(async () => {
    linked = join(root, 'linked');
    const outside = join(root, 'outside');
    for (const folder of [linked, join(linked, 'base_anuros'), join(outside, 'base_anuros')]) {
      await mkdir(folder, { recursive: true });
    }
    await writeFile(join(linked, 'app.js'), 'js');
    await writeFile(join(linked, 'base_anuros', 'a.wav'), 'private');
    await writeFile(join(outside, 'base_anuros', 'a.wav'), 'private');
    await writeFile(join(outside, 'index.html'), 'private');
    const links = {
      'file.wav': join(outside, 'base_anuros', 'a.wav'),
      'other.html': join(outside, 'index.html'),
      folder: outside,
      'inner.wav': join(linked, 'base_anuros', 'a.wav'),
      'inner-folder': join(linked, 'base_anuros'),
      '404.html': join(outside, 'index.html'),
      'alias.js': join(linked, 'app.js'),
    };
    for (const [name, target] of Object.entries(links)) {
      await symlink(target, join(linked, name));
    }
  });

  beforeEach(() => {
    site.serveFrom(linked);
  });

  afterEach(() => {
    site.serveFrom(siteDir);
  });

  it.each([
    '/coaxo/file.wav',
    '/coaxo/other.html',
    '/coaxo/folder',
    '/coaxo/folder/',
    '/coaxo/folder/index.html',
    '/coaxo/folder/base_anuro%C5%BF/a.wav',
    '/coaxo/inner.wav',
    '/coaxo/inner-folder/a.wav',
    '/coaxo/nada.js',
  ])('answers 404 to %s', async (path) => {
    const reply = await get(path);

    expect(reply).toMatchObject({ status: 404, body: '404 Not Found\n' });
  });

  it('still serves a link that stays inside the site', async () => {
    expect(await get('/coaxo/alias.js')).toMatchObject({ status: 200, body: 'js' });
  });

  it('serves a site whose own folder is reached through a link', async () => {
    const shortcut = join(root, 'shortcut');
    await symlink(linked, shortcut);
    site.serveFrom(shortcut);

    expect(await get('/coaxo/app.js')).toMatchObject({ status: 200, body: 'js' });
  });
});

describe('command line', () => {
  // A copy of the program in an empty tree, where neither site exists.
  it.each([
    [[], 'There is no _site/ folder yet. Run "npm run assemble" first.'],
    [['--site', 'legacy'], 'There is no apps/legacy/ folder.'],
  ])('says which folder is missing with %j', async (args, message) => {
    const script = join(root, 'empty', 'apps', 'web', 'scripts', 'serve-site.ts');
    await mkdir(dirname(script), { recursive: true });
    await copyFile(join(import.meta.dirname, '../scripts/serve-site.ts'), script);

    const stderr = await new Promise<string>((resolve) => {
      execFile(process.execPath, [script, ...args], (_error, _stdout, output) => resolve(output));
    });

    expect(stderr.trim()).toBe(message);
  });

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
