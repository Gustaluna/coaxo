// Builds _site/: the exported new app at the root, plus the shared folders and the manifest of
// apps/legacy, and the service worker with the list of what to keep. See "Programas" in the spec
// and "O arquivo sw.js" in the E6 spec.

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { Script } from 'node:vm';
import { SHARED_FOLDERS } from '../src/lib/site-paths.ts';

export type AssembleOptions = {
  legacyDir: string;
  webDir: string;
  destDir: string;
};

/** What was taken from the legacy app. */
export type AssembleSummary = {
  files: number;
  bytes: number;
  /** Hash of the sorted "sha256  path" lines of every shared file. */
  sha256: string;
};

const MANIFEST = 'manifest.webmanifest';
const WORKER = 'sw.js';
const WORKER_SOURCE = 'service-worker/worker.ts';
// The 404 page, the data files Next.js writes beside each page and TypeScript sources.
const NOT_KEPT = /^(404\.html$|404\/|_not-found\/)|\.(txt|ts)$/;
// What the current app keeps when installing, among what is shared (BASICO in its sw.js).
const KEPT_SHARED =
  /^(manifest\.webmanifest|(modelo|dados)\/[^/]+\.json|fontes\/[^/]+\.woff2|bichos3d\/.+|icones\/(icone\.svg|icone-192\.png)|vendor\/ort\/ort\.mjs)$/;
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

/** The files of the legacy app that go into the site, as paths relative to it. */
async function listSharedFiles(root: string): Promise<string[]> {
  const files: string[] = [MANIFEST];
  for (const folder of SHARED_FOLDERS) {
    files.push(...(await listFiles(root, folder)));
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

async function statOrNull(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function copyFiles(from: string, to: string, paths: string[]): Promise<void> {
  for (const path of paths) {
    await mkdir(dirname(join(to, path)), { recursive: true });
    await copyFile(join(from, path), join(to, path));
  }
}

async function checkLegacy(legacyDir: string): Promise<void> {
  for (const folder of SHARED_FOLDERS) {
    if (!(await statOrNull(join(legacyDir, folder)))?.isDirectory()) {
      throw new Error(`Missing shared folder in ${legacyDir}: ${folder}/`);
    }
  }
  if (!(await statOrNull(join(legacyDir, MANIFEST)))?.isFile()) {
    throw new Error(`Missing ${MANIFEST} in ${legacyDir}`);
  }
}

/**
 * Lists what has base_anuros in its path under a folder. It walks on its own because listFiles
 * skips empty folders and dot names. It stops at the first match of each branch.
 */
async function findRecordingBase(root: string, folder: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    // Upper case also catches U+017F, which macOS reads as "s".
    if (entry.name.toUpperCase().includes('BASE_ANUROS')) {
      found.push(path);
    } else if (entry.isDirectory()) {
      found.push(...(await findRecordingBase(root, path)));
    }
  }
  return found.sort();
}

/** The recording base is for non-commercial use: not even its file names may be published. */
async function checkRecordingBase(legacyDir: string, outDir: string): Promise<void> {
  const found = (await findRecordingBase(outDir, '')).map((path) => `out/${path}`);
  for (const folder of SHARED_FOLDERS) {
    const paths = await findRecordingBase(legacyDir, folder);
    found.push(...paths.map((path) => `apps/legacy/${path}`));
  }
  if (found.length > 0) {
    throw new Error(
      `Refusing to assemble: base_anuros must never be published\n${found.join('\n')}`,
    );
  }
}

/** A page or file of the new app must not take the place of something shared. */
async function checkCollisions(outDir: string): Promise<void> {
  const reserved = new Set<string>([...SHARED_FOLDERS, MANIFEST, WORKER]);
  // Compared in lower case: on macOS "Fotos" and "fotos" are the same folder.
  const clashes = (await readdir(outDir)).filter((name) => reserved.has(name.toLowerCase()));
  if (clashes.length > 0) {
    throw new Error(
      `The new app output uses names that belong to the legacy app: ${clashes.sort().join(', ')}`,
    );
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
 * Compares the shared folders and the manifest of destDir with those of legacyDir.
 * Returns one line per difference; an empty list means they are identical.
 */
export async function compareShared(legacyDir: string, destDir: string): Promise<string[]> {
  const expected = await listSharedFiles(legacyDir);
  const found: string[] = [];
  if (await statOrNull(join(destDir, MANIFEST))) {
    found.push(MANIFEST);
  }
  for (const folder of SHARED_FOLDERS) {
    if (await statOrNull(join(destDir, folder))) {
      found.push(...(await listFiles(destDir, folder)));
    }
  }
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

async function summarize(root: string, files: string[]): Promise<AssembleSummary> {
  const hash = createHash('sha256');
  let bytes = 0;
  for (const path of files) {
    bytes += (await lstat(join(root, path))).size;
    hash.update(`${await hashFile(join(root, path))}  ${path}\n`);
  }
  return { files: files.length, bytes, sha256: hash.digest('hex') };
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

/** The "?v=" the app asks the models with. */
async function modelVersion(legacyDir: string, file: string): Promise<string> {
  const { versao } = await readJson<{ versao?: string | number }>(join(legacyDir, file));
  if (!versao) {
    throw new Error(`Missing "versao" in ${file}`);
  }
  return `?v=${versao}`;
}

/**
 * The text of sw.js for the new app of webDir/out beside what is shared with the legacy app. The
 * same files give the same text; version is the commit, or a hash of the lists when there is none.
 */
export async function buildWorker(
  legacyDir: string,
  webDir: string,
  version = process.env.NEXT_PUBLIC_BUILD_ID,
): Promise<string> {
  const outDir = join(webDir, 'out');
  const shared = await listSharedFiles(legacyDir);
  const pages = (await listFiles(outDir)).filter((path) => !NOT_KEPT.test(path));
  const kept = shared.filter((path) => KEPT_SHARED.test(path));

  const sound = await modelVersion(legacyDir, 'modelo/especies.json');
  const photo = await modelVersion(legacyDir, 'modelo/olho.json');
  const suffixes: Record<string, string> = {
    'modelo/ouvido.onnx': sound,
    'modelo/lugar.onnx': sound,
    'modelo/cabeca.bin': sound,
    'modelo/contraste.bin': sound,
    'modelo/olho.onnx': photo,
  };
  const heavy: Record<string, string> = {};
  for (const path of shared) {
    if (HEAVY_EXTENSIONS.has(extname(path))) {
      const hash = await hashFile(join(legacyDir, path));
      heavy[`${path}${suffixes[path] ?? ''}`] = hash.slice(0, 16);
    }
  }

  const photos = await readJson<Record<string, { id: number }>>(
    join(legacyDir, 'dados/fotos.json'),
  );
  const ids = [...new Set(Object.values(photos).map((entry) => entry.id))];
  const lists = {
    required: ['./', ...pages, ...kept],
    optional: [
      `modelo/contraste.bin${sound}`,
      ...ids.flatMap((id) => [`fotos/${id}m.webp`, `fotos/${id}.webp`]),
    ],
    heavy,
  };

  let name = version;
  if (!name) {
    // The contents count too: a build that only changes a text must be a new version.
    const hash = createHash('sha256').update(JSON.stringify(lists));
    for (const path of pages) {
      hash.update(await hashFile(join(outDir, path)));
    }
    for (const path of kept) {
      hash.update(await hashFile(join(legacyDir, path)));
    }
    name = `local-${hash.digest('hex').slice(0, 16)}`;
  }

  const source = await readFile(join(webDir, WORKER_SOURCE), 'utf8');
  const build = JSON.stringify({ version: name, ...lists });
  const text = `const BUILD = ${build};\n${stripTypeScriptTypes(source)}`;
  checkClassicScript(text);
  return text;
}

/**
 * The current app registers a classic script, and the new one has to be taken as its update: with
 * an import or an export it would not open, and every device would stay on the old app.
 */
function checkClassicScript(text: string): void {
  const message = `${WORKER_SOURCE} must have no import nor export`;
  // A static import or an export does not compile as a script; a dynamic import does.
  try {
    new Script(text);
  } catch (error) {
    throw new Error(`${message}: ${(error as Error).message}`);
  }
  if (/\bimport\s*\(/.test(text)) {
    throw new Error(message);
  }
}

/** Recreates destDir with webDir/out at its root, beside what is shared with the legacy app. */
export async function assembleSite(options: AssembleOptions): Promise<AssembleSummary> {
  const { legacyDir, webDir, destDir } = options;
  const outDir = join(webDir, 'out');
  // Removed first so that a failed run does not leave an older site behind.
  await rm(destDir, { recursive: true, force: true });
  if (!(await statOrNull(join(outDir, 'index.html')))) {
    throw new Error(`Missing out/index.html in ${webDir}. Run "npm run build" first.`);
  }
  await checkLegacy(legacyDir);
  await checkRecordingBase(legacyDir, outDir);
  await checkCollisions(outDir);
  await checkHeavyFiles(outDir);
  const worker = await buildWorker(legacyDir, webDir);
  const shared = await listSharedFiles(legacyDir);
  await copyFiles(outDir, destDir, await listFiles(outDir));
  await copyFiles(legacyDir, destDir, shared);
  await writeFile(join(destDir, WORKER), worker);
  const differences = await compareShared(legacyDir, destDir);
  if (differences.length > 0) {
    throw new Error(`The assembled site differs from the legacy app:\n${differences.join('\n')}`);
  }
  return summarize(legacyDir, shared);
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
      `_site/ ready. Shared with the legacy app: ${summary.files} files, ${summary.bytes} bytes, sha256 ${summary.sha256}`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
