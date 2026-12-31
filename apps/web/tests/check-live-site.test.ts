import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { type AddressInfo, getDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkLiveSite, main } from '../scripts/check-live-site.ts';

const SITE: Record<string, string> = {
  'index.html': '<h1>legacy</h1>',
  'app.js': 'const version = 1;',
  'modelo/ouvido.onnx': 'heavy-model-bytes',
  'cantos/Boana x#1.mp3': 'song',
  'novo/index.html': '<h1>new</h1>',
};

type Request = { method: string; path: string; headers: IncomingHttpHeaders };

let siteDir: string;
let server: Server;
let base: string;
let live: Map<string, string>;
let requests: Request[];
let open: number;
let peak: number;
let delay: number;
let sendLength: boolean;
/** For each path, what the first requests get: a dropped connection or an error status. */
let failures: Map<string, ('drop' | number)[]>;

async function writeSite(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(siteDir, path)), { recursive: true });
    await writeFile(join(siteDir, path), content);
  }
}

beforeEach(async () => {
  siteDir = await mkdtemp(join(tmpdir(), 'check-live-'));
  await writeSite(SITE);
  live = new Map(Object.entries(SITE));
  requests = [];
  open = 0;
  peak = 0;
  delay = 0;
  sendLength = true;
  failures = new Map();
  server = createServer((request, response) => {
    const url = decodeURIComponent(request.url ?? '');
    requests.push({ method: request.method ?? '', path: url, headers: request.headers });
    open += 1;
    peak = Math.max(peak, open);
    setTimeout(() => {
      open -= 1;
      const failure = failures.get(url)?.shift();
      if (failure === 'drop') {
        request.socket.destroy();
        return;
      }
      if (failure !== undefined) {
        response.writeHead(failure).end();
        return;
      }
      let path = url.replace(/^\/coaxo\//, '');
      if (path === '' || path.endsWith('/')) {
        path += 'index.html';
      }
      const body = live.get(path);
      if (body === undefined) {
        response.writeHead(404).end('not found');
        return;
      }
      if (sendLength) {
        response.setHeader('content-length', Buffer.byteLength(body));
      }
      response.writeHead(200);
      response.end(request.method === 'HEAD' ? undefined : body);
    }, delay);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/coaxo/`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(siteDir, { recursive: true, force: true });
});

// No waiting between attempts: the tests only care about how many there are.
const check = (full = false) => checkLiveSite({ siteDir, base, full, retryDelaysMs: [0, 0] });

const timesAsked = (path: string) => requests.filter((r) => r.path === `/coaxo/${path}`).length;

const methodOf = (path: string) => requests.find((r) => r.path === `/coaxo/${path}`)?.method;

describe('check live site', () => {
  it('finds no difference when the site matches', async () => {
    const result = await check();
    expect(result.differences).toEqual([]);
  });

  it('notices different content of the same size in a text file', async () => {
    live.set('app.js', 'const version = 2;');
    const result = await check();
    expect(result.differences).toEqual([{ path: 'app.js', problem: 'different content' }]);
  });

  it('notices a different size in a heavy file', async () => {
    live.set('modelo/ouvido.onnx', 'short');
    const result = await check();
    expect(result.differences).toEqual([
      { path: 'modelo/ouvido.onnx', problem: 'different size: local 17, live 5' },
    ]);
  });

  it('notices a missing file, both text and heavy', async () => {
    live.delete('app.js');
    live.delete('modelo/ouvido.onnx');
    const result = await check();
    expect(result.differences).toEqual([
      { path: 'app.js', problem: 'missing on the live site' },
      { path: 'modelo/ouvido.onnx', problem: 'missing on the live site' },
    ]);
  });

  it('downloads text files and only asks the size of the others', async () => {
    await check();
    expect(methodOf('app.js')).toBe('GET');
    expect(methodOf('modelo/ouvido.onnx')).toBe('HEAD');
    expect(methodOf('cantos/Boana x#1.mp3')).toBe('HEAD');
  });

  it('downloads and compares everything in full mode', async () => {
    live.set('modelo/ouvido.onnx', 'HEAVY-model-bytes');
    const result = await check(true);
    expect(result.differences).toEqual([
      { path: 'modelo/ouvido.onnx', problem: 'different content' },
    ]);
    expect(requests.every((r) => r.method === 'GET')).toBe(true);
  });

  it('also checks the two addresses that people open', async () => {
    await check();
    expect(methodOf('')).toBe('GET');
    expect(methodOf('novo/')).toBe('GET');
  });

  it('reports the new app when it was not published', async () => {
    live.delete('novo/index.html');
    const result = await check();
    expect(result.differences.map((d) => d.path)).toEqual(['novo/', 'novo/index.html']);
  });

  it('reports the new app when it was not assembled', async () => {
    await rm(join(siteDir, 'novo'), { recursive: true });
    const result = await check();
    expect(result.differences).toEqual([{ path: 'novo/', problem: 'missing in the local site' }]);
  });

  it('ignores files that start with a dot, which are not published', async () => {
    await writeSite({ '.DS_Store': 'x', '.hidden/a.js': 'x' });
    const result = await check();
    expect(result.differences).toEqual([]);
  });

  it('does not pass a size it could not learn', async () => {
    sendLength = false;
    const result = await check();
    expect(result.differences).toContainEqual({
      path: 'modelo/ouvido.onnx',
      problem: 'size not reported by the server',
    });
  });

  it('asks again when the first request drops and the second answers', async () => {
    failures.set('/coaxo/app.js', ['drop']);
    failures.set('/coaxo/modelo/ouvido.onnx', ['drop']);
    const result = await check();
    expect(result.differences).toEqual([]);
    expect(timesAsked('app.js')).toBe(2);
    expect(timesAsked('modelo/ouvido.onnx')).toBe(2);
  });

  it('asks again after a 503 or a 429', async () => {
    failures.set('/coaxo/app.js', [503, 429]);
    const result = await check();
    expect(result.differences).toEqual([]);
    expect(timesAsked('app.js')).toBe(3);
  });

  it('gives up after three attempts and reports what happened', async () => {
    failures.set('/coaxo/app.js', [503, 503, 503, 503]);
    const result = await check();
    expect(result.differences).toEqual([{ path: 'app.js', problem: 'HTTP 503' }]);
    expect(timesAsked('app.js')).toBe(3);
  });

  it('does not ask again about a missing file or a different one', async () => {
    live.delete('modelo/ouvido.onnx');
    live.set('app.js', 'const version = 2;');
    await check();
    expect(timesAsked('app.js')).toBe(1);
    expect(timesAsked('modelo/ouvido.onnx')).toBe(1);
  });

  it('gives each address of a host more than the 250 ms of Node to connect', () => {
    expect(getDefaultAutoSelectFamilyAttemptTimeout()).toBeGreaterThanOrEqual(5000);
  });

  it('names the error code when the failure has no message', async () => {
    const cause = Object.assign(new AggregateError([], ''), { code: 'ETIMEDOUT' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed', { cause }));
    const result = await check();
    expect(result.differences[0]?.problem).toBe('request failed: ETIMEDOUT');
  });

  it('refuses an empty local site', async () => {
    await rm(siteDir, { recursive: true });
    await mkdir(siteDir);
    await expect(check()).rejects.toThrow('run "npm run assemble"');
    expect(requests).toEqual([]);
  });

  it('keeps at most 8 requests open', async () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`f${i}.js`, `${i}`]));
    await writeSite(many);
    live = new Map(Object.entries({ ...SITE, ...many }));
    delay = 20;
    const result = await check();
    expect(result.differences).toEqual([]);
    expect(peak).toBe(8);
  });

  it('uses a generic client name and asks for uncompressed files', async () => {
    await check();
    expect(requests[0]?.headers['user-agent']).toBe('site-check');
    expect(requests[0]?.headers['accept-encoding']).toBe('identity');
  });
});

describe('command line', () => {
  let lines: string[];
  const run = (args: string[]) =>
    main(args, { siteDir, log: (line) => lines.push(line), retryDelaysMs: [0, 0] });

  beforeEach(() => {
    lines = [];
  });

  it('returns 0 when everything matches, with a base without the final slash', async () => {
    await expect(run(['--base', base.slice(0, -1)])).resolves.toBe(0);
    expect(lines.join('\n')).toContain('no difference');
  });

  it('returns 1 and lists the differences', async () => {
    live.delete('app.js');
    await expect(run(['--base', base])).resolves.toBe(1);
    expect(lines).toContain('app.js: missing on the live site');
  });

  it('accepts --full', async () => {
    await expect(run(['--base', base, '--full'])).resolves.toBe(0);
    expect(methodOf('modelo/ouvido.onnx')).toBe('GET');
  });

  it('returns 1 when the site cannot be reached', async () => {
    await expect(run(['--base', 'http://127.0.0.1:1/coaxo/'])).resolves.toBe(1);
    expect(lines.join('\n')).toContain('request failed');
  });

  it('returns 1 on an unknown argument without asking anything', async () => {
    await expect(run(['--ful'])).resolves.toBe(1);
    expect(requests).toEqual([]);
  });

  it('exits with 1 when run as a program with a wrong argument', async () => {
    const script = fileURLToPath(new URL('../scripts/check-live-site.ts', import.meta.url));
    await expect(promisify(execFile)(process.execPath, [script, '--nope'])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('--nope'),
    });
  });
});
