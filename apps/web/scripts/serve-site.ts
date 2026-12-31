// Serves a site under /coaxo/, like GitHub Pages.
// Usage: serve-site.ts [--site new|legacy] [--port 4173].

import { createReadStream, type Stats } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { parseArgs } from 'node:util';

const HOST = '127.0.0.1';
const BASE = '/coaxo';
const DEFAULT_PORT = 4173;
const SITE_DIRS = {
  new: resolve(import.meta.dirname, '../../../_site'),
  legacy: resolve(import.meta.dirname, '../../legacy'),
};

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** The recording base is for non-commercial use and must never leave the computer. */
function namesRecordingBase(path: string): boolean {
  // Upper case also catches U+017F, which macOS reads as "s".
  return path.toUpperCase().includes('BASE_ANUROS');
}

/** Turns a raw URL path into a path inside the site, or null if it must not be served. */
function toSitePath(pathname: string): string | null {
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) {
    return null;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname.slice(BASE.length));
  } catch {
    // A malformed escape such as "%zz" names no file.
    return null;
  }
  // Names starting with a dot are never published, which also rules out "..".
  const unsafe =
    namesRecordingBase(decoded) ||
    decoded.includes('\0') ||
    decoded.includes('\\') ||
    decoded.split('/').some((segment) => segment.startsWith('.'));
  return unsafe ? null : decoded;
}

async function statOrNull(path: string): Promise<Stats | null> {
  try {
    return await stat(path);
  } catch {
    // Missing, too long or below a file: all of them are a 404 to the visitor.
    return null;
  }
}

type Piece = { start: number; end: number };

/**
 * Reads a Range header against a file of the given size. Returns the inclusive piece to send,
 * 'unsatisfiable' for a 416, or null to send the whole file: no header, several pieces, another
 * unit or malformed text.
 */
function readRange(header: string | undefined, size: number): Piece | 'unsatisfiable' | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) {
    return null;
  }
  const [, first = '', last = ''] = match;
  if (first === '') {
    if (last === '') {
      return null;
    }
    // "-n" asks for the last n bytes.
    const length = Math.min(Number(last), size);
    return length === 0 ? 'unsatisfiable' : { start: size - length, end: size - 1 };
  }
  const start = Number(first);
  if (last !== '' && Number(last) < start) {
    return null;
  }
  if (start >= size) {
    return 'unsatisfiable';
  }
  const end = last === '' ? size - 1 : Math.min(Number(last), size - 1);
  return { start, end };
}

/** Says whether an existing path, links resolved, is inside the site and may be served. */
async function staysInSite(siteDir: string, path: string): Promise<boolean> {
  const inside = relative(await realpath(siteDir), await realpath(path));
  return (
    inside !== '..' &&
    !inside.startsWith(`..${sep}`) &&
    !isAbsolute(inside) &&
    !namesRecordingBase(inside)
  );
}

/** Answers 404 with the 404.html at the root of the site, when it has one. */
async function notFound(siteDir: string, response: ServerResponse): Promise<void> {
  const page = join(siteDir, '404.html');
  const info = await statOrNull(page);
  if (!info?.isFile() || !(await staysInSite(siteDir, page))) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('404 Not Found\n');
    return;
  }
  response.writeHead(404, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': info.size,
  });
  if (response.req.method === 'HEAD') {
    response.end();
    return;
  }
  pipeline(createReadStream(page), response, () => undefined);
}

async function handle(
  siteDir: string,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' });
    response.end();
    return;
  }
  // The URL class is avoided on purpose: it would resolve ".." before we could refuse it.
  const url = request.url ?? '/';
  const queryStart = url.indexOf('?');
  const pathname = queryStart === -1 ? url : url.slice(0, queryStart);
  const query = queryStart === -1 ? '' : url.slice(queryStart);

  const sitePath = toSitePath(pathname);
  if (sitePath === null) {
    await notFound(siteDir, response);
    return;
  }
  let file = join(siteDir, sitePath);
  let info = await statOrNull(file);
  if (info?.isDirectory() && (await staysInSite(siteDir, file))) {
    if (!pathname.endsWith('/')) {
      response.writeHead(301, { location: `${pathname}/${query}` });
      response.end();
      return;
    }
    file = join(file, 'index.html');
    info = await statOrNull(file);
  }
  if (!info?.isFile() || !(await staysInSite(siteDir, file))) {
    await notFound(siteDir, response);
    return;
  }
  // Safari on the iPhone asks for audio in pieces, and GitHub Pages serves them.
  const range = request.method === 'GET' ? readRange(request.headers.range, info.size) : null;
  if (range === 'unsatisfiable') {
    response.writeHead(416, { 'content-range': `bytes */${info.size}` });
    response.end();
    return;
  }
  const headers = {
    'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'accept-ranges': 'bytes',
  };
  if (range) {
    response.writeHead(206, {
      ...headers,
      'content-range': `bytes ${range.start}-${range.end}/${info.size}`,
      'content-length': range.end - range.start + 1,
    });
  } else {
    response.writeHead(200, { ...headers, 'content-length': info.size });
  }
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  // pipeline closes the file if the browser gives up halfway; nothing else is left to do.
  pipeline(createReadStream(file, range ?? {}), response, () => undefined);
}

export type SiteServer = {
  server: Server;
  /** Changes the folder being served, keeping the same port: the same origin for the browser. */
  serveFrom: (siteDir: string) => void;
};

/** Starts serving siteDir under /coaxo/ on 127.0.0.1. Port 0 picks a free one. */
export function startSiteServer(options: { siteDir: string; port: number }): Promise<SiteServer> {
  let { siteDir } = options;
  const server = createServer((request, response) => {
    // Set here so that every answer carries it: the test address must stay out of search engines.
    response.setHeader('x-robots-tag', 'noindex');
    handle(siteDir, request, response).catch((error: unknown) => {
      console.error(error);
      response.destroy();
    });
  });
  const serveFrom = (next: string) => {
    siteDir = next;
  };
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(options.port, HOST, () => done({ server, serveFrom }));
  });
}

/** Receives the command line arguments and returns which folder to serve and on which port. */
export function readOptions(args: string[]): { siteDir: string; port: number } {
  const { values } = parseArgs({
    args,
    options: { site: { type: 'string', default: 'new' }, port: { type: 'string' } },
  });
  if (values.site !== 'new' && values.site !== 'legacy') {
    throw new Error(`Invalid site: ${values.site}. Use "new" or "legacy".`);
  }
  const siteDir = SITE_DIRS[values.site];
  if (values.port === undefined) {
    return { siteDir, port: DEFAULT_PORT };
  }
  const port = Number(values.port);
  if (!/^\d+$/.test(values.port) || port > 65535) {
    throw new Error(`Invalid port: ${values.port}`);
  }
  return { siteDir, port };
}

if (import.meta.main) {
  try {
    const { siteDir, port } = readOptions(process.argv.slice(2));
    if (!(await statOrNull(siteDir))?.isDirectory()) {
      throw new Error(
        siteDir === SITE_DIRS.legacy
          ? 'There is no apps/legacy/ folder.'
          : 'There is no _site/ folder yet. Run "npm run assemble" first.',
      );
    }
    await startSiteServer({ siteDir, port });
    console.log(`Serving ${siteDir} at http://${HOST}:${port}${BASE}/`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
