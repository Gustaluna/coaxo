// Compares the published site with _site/.
// Usage: check-live-site.ts [--base https://gustaluna.github.io/coaxo/] [--full].

import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';

export type CheckOptions = {
  siteDir: string;
  base: string;
  full: boolean;
};

export type Difference = { path: string; problem: string };

export type CheckResult = { checked: number; differences: Difference[] };

export type MainOptions = {
  siteDir?: string;
  log?: (line: string) => void;
  logError?: (line: string) => void;
};

/** An address to ask for, relative to the base, and the local file it must match. */
type Target = { path: string; file: string; byContent: boolean };

const DEFAULT_BASE = 'https://gustaluna.github.io/coaxo/';
const DEFAULT_SITE_DIR = join(import.meta.dirname, '../../../_site');
const TEXT_FILE = /\.(html|js|mjs|css|json|webmanifest|txt)$/;
const MAX_REQUESTS = 8;
// Chosen, not measured: enough for the largest model on a slow connection.
const TIMEOUT_MS = 120_000;
// A generic name, with nothing about who runs the check. Without "identity" the server may
// compress the answer, and the size in the headers would not be the size of the file.
const HEADERS = { 'user-agent': 'site-check', 'accept-encoding': 'identity' };

/** Files of the site as URL-style paths. Dot files are skipped: they are never published. */
async function listFiles(siteDir: string): Promise<string[]> {
  const entries = await readdir(siteDir, { recursive: true, withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(siteDir, join(entry.parentPath, entry.name)).split(sep))
    .filter((parts) => !parts.some((part) => part.startsWith('.')))
    .map((parts) => parts.join('/'))
    .sort();
}

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

/** Returns what is wrong with one address, or null when it matches the local file. */
async function compare(target: Target, { siteDir, base }: CheckOptions): Promise<string | null> {
  const local = join(siteDir, target.file);
  const url = new URL(target.path.split('/').map(encodeURIComponent).join('/'), base);
  const response = await fetch(url, {
    method: target.byContent ? 'GET' : 'HEAD',
    headers: HEADERS,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return response.status === 404 ? 'missing on the live site' : `HTTP ${response.status}`;
  }
  if (target.byContent) {
    const live = new Uint8Array(await response.arrayBuffer());
    return sha256(live) === sha256(await readFile(local)) ? null : 'different content';
  }
  const length = response.headers.get('content-length');
  if (length === null) {
    return 'size not reported by the server';
  }
  const { size } = await stat(local);
  return Number(length) === size ? null : `different size: local ${size}, live ${length}`;
}

/**
 * Receives the assembled site and the published address; returns what differs.
 * Files that exist only on the live site cannot be found: the server does not list them.
 */
export async function checkLiveSite(options: CheckOptions): Promise<CheckResult> {
  const files = await listFiles(options.siteDir);
  if (files.length === 0) {
    throw new Error(`No files in ${options.siteDir}: run "npm run assemble" first.`);
  }
  const base = options.base.endsWith('/') ? options.base : `${options.base}/`;
  const differences: Difference[] = [];
  const targets: Target[] = files.map((file) => ({
    path: file,
    file,
    byContent: options.full || TEXT_FILE.test(file),
  }));
  // The two addresses that people open: the current app and the new one.
  for (const path of ['', 'novo/']) {
    const file = `${path}index.html`;
    if (files.includes(file)) {
      targets.push({ path, file, byContent: true });
    } else {
      differences.push({ path: path || './', problem: 'missing in the local site' });
    }
  }

  const queue = targets.values();
  const work = async () => {
    // The workers share one iterator, so each target is taken only once.
    for (const target of queue) {
      let problem: string | null;
      try {
        problem = await compare(target, { ...options, base });
      } catch (error) {
        const { message, cause } = error as Error;
        problem = `request failed: ${cause instanceof Error ? cause.message : message}`;
      }
      if (problem !== null) {
        differences.push({ path: target.path || './', problem });
      }
    }
  };
  await Promise.all(Array.from({ length: MAX_REQUESTS }, work));

  differences.sort((a, b) => (a.path < b.path ? -1 : 1));
  return { checked: targets.length, differences };
}

/** Receives the command line arguments and returns the exit code: 0 when nothing differs. */
export async function main(args: string[], options: MainOptions = {}): Promise<number> {
  const { siteDir = DEFAULT_SITE_DIR, log = console.log, logError = console.error } = options;
  try {
    const { values } = parseArgs({
      args,
      options: {
        base: { type: 'string', default: DEFAULT_BASE },
        full: { type: 'boolean', default: false },
      },
    });
    const { checked, differences } = await checkLiveSite({ siteDir, ...values });
    for (const { path, problem } of differences) {
      log(`${path}: ${problem}`);
    }
    const summary =
      differences.length === 0 ? 'no difference' : `${differences.length} differences`;
    log(`Checked ${checked} addresses on ${values.base}: ${summary}.`);
    return differences.length === 0 ? 0 : 1;
  } catch (error) {
    logError((error as Error).message);
    return 1;
  }
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
