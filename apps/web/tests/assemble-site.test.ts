import { mkdir, mkdtemp, readFile, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assembleSite, compareWithLegacy } from '../scripts/assemble-site.ts';

let root: string;
let legacyDir: string;
let webDir: string;
let destDir: string;

async function put(path: string, content: string | Uint8Array = 'x'): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

/** Creates a file of the given size without writing its content. */
async function putSized(path: string, size: number): Promise<void> {
  await put(path, '');
  await truncate(path, size);
}

const assemble = () => assembleSite({ legacyDir, webDir, destDir });

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'assemble-site-'));
  legacyDir = join(root, 'legacy');
  webDir = join(root, 'web');
  destDir = join(root, '_site');
  await put(join(legacyDir, 'index.html'), 'legacy home');
  await put(join(legacyDir, 'modelo', 'ouvido.onnx'), new Uint8Array([0, 1, 2, 255]));
  await put(join(webDir, 'out', 'index.html'), 'new home');
  await put(join(webDir, 'out', '_next', 'static', 'app.js'), 'script');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('assembleSite', () => {
  it('copies the legacy app to the root and the new app to novo/', async () => {
    await assemble();

    expect(await readFile(join(destDir, 'index.html'), 'utf8')).toBe('legacy home');
    expect([...(await readFile(join(destDir, 'modelo', 'ouvido.onnx')))]).toEqual([0, 1, 2, 255]);
    expect(await readFile(join(destDir, 'novo', 'index.html'), 'utf8')).toBe('new home');
    expect(await readFile(join(destDir, 'novo', '_next', 'static', 'app.js'), 'utf8')).toBe(
      'script',
    );
  });

  it('recreates the destination, dropping what was there before', async () => {
    await put(join(destDir, 'stale.txt'));

    await assemble();

    await expect(readFile(join(destDir, 'stale.txt'))).rejects.toThrow('ENOENT');
  });

  it('ignores files and folders whose name starts with a dot', async () => {
    await put(join(legacyDir, '.DS_Store'));
    await put(join(legacyDir, '.cache', 'a.txt'));
    await put(join(webDir, 'out', '.hidden'));

    const summary = await assemble();

    expect(summary.files).toBe(2);
    await expect(readFile(join(destDir, '.DS_Store'))).rejects.toThrow('ENOENT');
    await expect(readFile(join(destDir, '.cache', 'a.txt'))).rejects.toThrow('ENOENT');
    await expect(readFile(join(destDir, 'novo', '.hidden'))).rejects.toThrow('ENOENT');
  });

  it('reports the number of files, bytes and a sha256 of the legacy set', async () => {
    const first = await assemble();
    const again = await assemble();
    await put(join(legacyDir, 'index.html'), 'legacy homf');
    const changed = await assemble();

    expect(first.files).toBe(2);
    expect(first.bytes).toBe('legacy home'.length + 4);
    expect(first.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(again.sha256).toBe(first.sha256);
    expect(changed.sha256).not.toBe(first.sha256);
  });

  it('fails when the new app was not built', async () => {
    await rm(join(webDir, 'out', 'index.html'));

    await expect(assemble()).rejects.toThrow('out/index.html');
  });

  it('fails when the legacy app already has a "novo" entry', async () => {
    await put(join(legacyDir, 'novo', 'a.txt'));

    await expect(assemble()).rejects.toThrow('"novo"');
  });

  it.each(['onnx', 'wasm', 'bin', 'pac', 'mp3', 'MP3'])(
    'fails when the new app output has a .%s file',
    async (extension) => {
      await put(join(webDir, 'out', '_next', `heavy.${extension}`));

      await expect(assemble()).rejects.toThrow(`_next/heavy.${extension}`);
    },
  );

  it('fails when a file of the new app is larger than 1 MB', async () => {
    await putSized(join(webDir, 'out', 'big.js'), 1_000_001);

    await expect(assemble()).rejects.toThrow('big.js');
  });

  it('accepts a file of exactly 1 MB', async () => {
    await putSized(join(webDir, 'out', 'big.js'), 1_000_000);

    await expect(assemble()).resolves.toBeDefined();
  });

  it('fails when the new app is larger than 10 MB in total', async () => {
    for (let i = 0; i < 11; i++) {
      await putSized(join(webDir, 'out', `chunk-${i}.js`), 1_000_000);
    }

    await expect(assemble()).rejects.toThrow('10 MB');
  });
});

describe('compareWithLegacy', () => {
  beforeEach(async () => {
    await assemble();
  });

  it('finds no difference right after assembling, novo/ aside', async () => {
    expect(await compareWithLegacy(legacyDir, destDir)).toEqual([]);
  });

  it('notices a single changed byte', async () => {
    await put(join(destDir, 'modelo', 'ouvido.onnx'), new Uint8Array([0, 1, 2, 254]));

    expect(await compareWithLegacy(legacyDir, destDir)).toEqual([
      'different content: modelo/ouvido.onnx',
    ]);
  });

  it('notices an extra file', async () => {
    await put(join(destDir, 'modelo', 'extra.txt'));

    expect(await compareWithLegacy(legacyDir, destDir)).toEqual(['extra file: modelo/extra.txt']);
  });

  it('notices a missing file', async () => {
    await rm(join(destDir, 'index.html'));

    expect(await compareWithLegacy(legacyDir, destDir)).toEqual(['missing file: index.html']);
  });
});
