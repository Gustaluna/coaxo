// Joins apps/legacy and the exported new app into _site/. See "Programas" in the spec.

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, lstat, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';

export type AssembleOptions = {
  legacyDir: string;
  webDir: string;
  destDir: string;
};

/** What was taken from the legacy app. */
export type AssembleSummary = {
  files: number;
  bytes: number;
  /** Hash of the sorted "sha256  path" lines of every legacy file. */
  sha256: string;
};

const NEW_APP_FOLDER = 'novo';
// The new app must use the models and sounds of the legacy app, never ship copies of them.
const HEAVY_EXTENSIONS = new Set(['.onnx', '.wasm', '.bin', '.pac', '.mp3']);
// The spec says "1 MB" and "10 MB"; decimal megabytes were chosen, the stricter reading.
const MAX_FILE_BYTES = 1_000_000;
const MAX_TOTAL_BYTES = 10_000_000;

/** Lists the files under a folder, as sorted "/" paths, skipping names that start with a dot. */
async function listFiles(root: string, folder = ''): Promise<string[]> {
  const entries = await readdir(join(root, folder), { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listFiles(root, path)));
    } else if (entry.isFile()) {
      files.push(path);
    } else {
      throw new Error(`Only files and folders can be published: ${join(root, path)}`);
    }
  }
  return files.sort();
}

async function hashFile(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function copyTree(from: string, to: string): Promise<void> {
  for (const path of await listFiles(from)) {
    await mkdir(dirname(join(to, path)), { recursive: true });
    await copyFile(join(from, path), join(to, path));
  }
}

async function checkHeavyFiles(outDir: string): Promise<void> {
  const problems: string[] = [];
  let total = 0;
  for (const path of await listFiles(outDir)) {
    const { size } = await lstat(join(outDir, path));
    total += size;
    if (HEAVY_EXTENSIONS.has(extname(path).toLowerCase())) {
      problems.push(`${path}: models and sounds must come from the legacy app`);
    } else if (size > MAX_FILE_BYTES) {
      problems.push(`${path}: ${size} bytes, over 1 MB`);
    }
  }
  if (total > MAX_TOTAL_BYTES) {
    problems.push(`total: ${total} bytes, over 10 MB`);
  }
  if (problems.length > 0) {
    throw new Error(`The new app output is too heavy:\n${problems.join('\n')}`);
  }
}

/**
 * Compares every file of destDir, except novo/, with legacyDir.
 * Returns one line per difference; an empty list means they are identical.
 */
export async function compareWithLegacy(legacyDir: string, destDir: string): Promise<string[]> {
  const expected = await listFiles(legacyDir);
  const found = (await listFiles(destDir)).filter((path) => !path.startsWith(`${NEW_APP_FOLDER}/`));
  const expectedSet = new Set(expected);
  const foundSet = new Set(found);
  const differences = found
    .filter((path) => !expectedSet.has(path))
    .map((path) => `extra file: ${path}`);
  for (const path of expected) {
    if (!foundSet.has(path)) {
      differences.push(`missing file: ${path}`);
    } else if ((await hashFile(join(legacyDir, path))) !== (await hashFile(join(destDir, path)))) {
      differences.push(`different content: ${path}`);
    }
  }
  return differences;
}

async function summarize(root: string): Promise<AssembleSummary> {
  const files = await listFiles(root);
  const hash = createHash('sha256');
  let bytes = 0;
  for (const path of files) {
    bytes += (await lstat(join(root, path))).size;
    hash.update(`${await hashFile(join(root, path))}  ${path}\n`);
  }
  return { files: files.length, bytes, sha256: hash.digest('hex') };
}

/** Recreates destDir with the legacy app at its root and webDir/out in destDir/novo. */
export async function assembleSite(options: AssembleOptions): Promise<AssembleSummary> {
  const { legacyDir, webDir, destDir } = options;
  const outDir = join(webDir, 'out');
  // Removed first so that a failed run does not leave an older site behind.
  await rm(destDir, { recursive: true, force: true });
  if (!(await exists(join(outDir, 'index.html')))) {
    throw new Error(`Missing out/index.html in ${webDir}. Run "npm run build" first.`);
  }
  if (await exists(join(legacyDir, NEW_APP_FOLDER))) {
    throw new Error(`The legacy app has a "novo" entry, which the new app would overwrite.`);
  }
  await checkHeavyFiles(outDir);
  await copyTree(legacyDir, destDir);
  await copyTree(outDir, join(destDir, NEW_APP_FOLDER));
  const differences = await compareWithLegacy(legacyDir, destDir);
  if (differences.length > 0) {
    throw new Error(`The assembled site differs from the legacy app:\n${differences.join('\n')}`);
  }
  return summarize(legacyDir);
}

if (import.meta.main) {
  const webDir = resolve(import.meta.dirname, '..');
  try {
    const summary = await assembleSite({
      legacyDir: resolve(webDir, '../legacy'),
      webDir,
      destDir: resolve(webDir, '../../_site'),
    });
    console.log(
      `_site/ ready. Legacy app: ${summary.files} files, ${summary.bytes} bytes, sha256 ${summary.sha256}`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
