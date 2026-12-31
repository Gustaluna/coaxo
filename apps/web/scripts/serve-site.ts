// Serves _site/ under /coaxo/, like GitHub Pages. Usage: serve-site.ts [--port 4173].

import { createReadStream, type Stats } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream';
import { parseArgs } from 'node:util';

const HOST = '127.0.0.1';
const BASE = '/coaxo';
const DEFAULT_PORT = 4173;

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

function notFound(response: ServerResponse): void {
  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('404 Not Found\n');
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
    notFound(response);
    return;
  }
  let file = join(siteDir, sitePath);
  let info = await statOrNull(file);
  if (info?.isDirectory()) {
    if (!pathname.endsWith('/')) {
      response.writeHead(301, { location: `${pathname}/${query}` });
      response.end();
      return;
    }
    file = join(file, 'index.html');
    info = await statOrNull(file);
  }
  if (!info?.isFile()) {
    notFound(response);
    return;
  }
  response.writeHead(200, {
    'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': info.size,
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  // pipeline closes the file if the browser gives up halfway; nothing else is left to do.
  pipeline(createReadStream(file), response, () => undefined);
}

/** Starts serving siteDir under /coaxo/ on 127.0.0.1. Port 0 picks a free one. */
export function startSiteServer(options: { siteDir: string; port: number }): Promise<Server> {
  const server = createServer((request, response) => {
    handle(options.siteDir, request, response).catch((error: unknown) => {
      console.error(error);
      response.destroy();
    });
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(options.port, HOST, () => done(server));
  });
}

function readPort(args: string[]): number {
  const { values } = parseArgs({ args, options: { port: { type: 'string' } } });
  if (values.port === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(values.port);
  if (!/^\d+$/.test(values.port) || port > 65535) {
    throw new Error(`Invalid port: ${values.port}`);
  }
  return port;
}

if (import.meta.main) {
  try {
    const siteDir = resolve(import.meta.dirname, '../../../_site');
    if (!(await statOrNull(siteDir))?.isDirectory()) {
      throw new Error('There is no _site/ folder yet. Run "npm run assemble" first.');
    }
    const port = readPort(process.argv.slice(2));
    await startSiteServer({ siteDir, port });
    console.log(`Serving _site/ at http://${HOST}:${port}${BASE}/`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
