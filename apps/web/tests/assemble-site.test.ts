import type * as fsPromises from 'node:fs/promises';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  truncate,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assembleSite, compareShared } from '../scripts/assemble-site.ts';
import { SHARED_FOLDERS } from '../src/lib/site-paths.ts';

// copyFile is watched so that a test can spoil a copy; everywhere else it is the real one.
vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof fsPromises>();
  return { ...real, copyFile: vi.fn(real.copyFile) };
});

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
  for (const folder of SHARED_FOLDERS) {
    await mkdir(join(legacyDir, folder), { recursive: true });
  }
  await put(join(legacyDir, 'index.html'), 'legacy home');
  await put(join(legacyDir, 'app.js'), 'legacy code');
  await put(join(legacyDir, 'sw.js'), 'legacy worker');
  await put(join(legacyDir, 'manifest.webmanifest'), 'manifest');
  await put(join(legacyDir, 'modelo', 'ouvido.onnx'), new Uint8Array([0, 1, 2, 255]));
  await put(join(webDir, 'out', 'index.html'), 'new home');
  await put(join(webDir, 'out', '_next', 'static', 'app.js'), 'script');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('assembleSite', () => {
  it('copies the new app to the root, beside the shared folders and the manifest', async () => {
    await assemble();

    expect(await readFile(join(destDir, 'index.html'), 'utf8')).toBe('new home');
    expect(await readFile(join(destDir, '_next', 'static', 'app.js'), 'utf8')).toBe('script');
    expect(await readFile(join(destDir, 'manifest.webmanifest'), 'utf8')).toBe('manifest');
    expect([...(await readFile(join(destDir, 'modelo', 'ouvido.onnx')))]).toEqual([0, 1, 2, 255]);
  });

  it('takes no code from the legacy app', async () => {
    await assemble();

    for (const name of ['app.js', 'sw.js']) {
      await expect(readFile(join(destDir, name))).rejects.toThrow('ENOENT');
    }
  });

  it('recreates the destination, dropping what was there before', async () => {
    await put(join(destDir, 'stale.txt'));

    await assemble();

    await expect(readFile(join(destDir, 'stale.txt'))).rejects.toThrow('ENOENT');
  });

  it('ignores files and folders whose name starts with a dot', async () => {
    await put(join(legacyDir, 'dados', '.DS_Store'));
    await put(join(legacyDir, 'dados', '.cache', 'a.txt'));
    await put(join(webDir, 'out', '.hidden'));

    const summary = await assemble();

    expect(summary.files).toBe(2);
    await expect(readFile(join(destDir, 'dados', '.DS_Store'))).rejects.toThrow('ENOENT');
    await expect(readFile(join(destDir, 'dados', '.cache', 'a.txt'))).rejects.toThrow('ENOENT');
    await expect(readFile(join(destDir, '.hidden'))).rejects.toThrow('ENOENT');
  });

  it('reports the number of files, bytes and a sha256 of the shared set', async () => {
    const first = await assemble();
    await put(join(legacyDir, 'app.js'), 'changed code');
    await put(join(webDir, 'out', 'index.html'), 'another home');
    const again = await assemble();
    await put(join(legacyDir, 'manifest.webmanifest'), 'manifesT');
    const changed = await assemble();

    expect(first.files).toBe(2);
    expect(first.bytes).toBe('manifest'.length + 4);
    expect(first.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(again.sha256).toBe(first.sha256);
    expect(changed.sha256).not.toBe(first.sha256);
  });

  it('fails when the new app was not built', async () => {
    await rm(join(webDir, 'out', 'index.html'));

    await expect(assemble()).rejects.toThrow('out/index.html');
  });

  it.each(SHARED_FOLDERS)('fails when the legacy app has no %s/ folder', async (folder) => {
    await rm(join(legacyDir, folder), { recursive: true });

    await expect(assemble()).rejects.toThrow(`${folder}/`);
  });

  it('fails when the legacy app has no manifest', async () => {
    await rm(join(legacyDir, 'manifest.webmanifest'));

    await expect(assemble()).rejects.toThrow('manifest.webmanifest');
  });

  it.each([...SHARED_FOLDERS, 'manifest.webmanifest', 'Fotos'])(
    'fails when the new app output has its own "%s"',
    async (name) => {
      await put(join(webDir, 'out', name, 'index.html'));

      await expect(assemble()).rejects.toThrow(`belong to the legacy app: ${name}`);
    },
  );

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

describe('the comparison after copying', () => {
  it('makes the assembly fail when a copy differs from the legacy app', async () => {
    // writeFile stands for a copy that went wrong.
    vi.mocked(copyFile).mockImplementation(async (_from, to) => writeFile(to, 'spoiled'));
    try {
      await expect(assemble()).rejects.toThrow(
        'differs from the legacy app:\ndifferent content: manifest.webmanifest',
      );
    } finally {
      vi.mocked(copyFile).mockReset();
    }
  });
});

describe('base_anuros', () => {
  // Paths are relative to the temporary tree, which only exists once the test runs.
  it.each([
    ['a file of the new app', 'file', 'web/out/base_anuros.csv', 'out/base_anuros.csv'],
    ['a folder of the new app', 'file', 'web/out/a/base_anuros/x', 'out/a/base_anuros'],
    ['an empty folder', 'folder', 'web/out/base_anuros', 'out/base_anuros'],
    ['another case', 'folder', 'web/out/Base_Anuros', 'out/Base_Anuros'],
    ['a shared folder', 'file', 'legacy/dados/base_anuros/x', 'apps/legacy/dados/base_anuros'],
    [
      'an empty shared folder',
      'folder',
      'legacy/cantos/base_anuros',
      'apps/legacy/cantos/base_anuros',
    ],
    ['a dot name', 'file', 'legacy/fotos/.base_anuros', 'apps/legacy/fotos/.base_anuros'],
    ['a dot folder', 'folder', 'legacy/dados/.a/base_anuros', 'apps/legacy/dados/.a/base_anuros'],
  ])('is refused in %s, before anything is copied', async (_case, kind, planted, reported) => {
    if (kind === 'file') {
      await put(join(root, planted));
    } else {
      await mkdir(join(root, planted), { recursive: true });
    }

    await expect(assemble()).rejects.toThrow(
      `Refusing to assemble: base_anuros must never be published\n${reported}`,
    );
    await expect(readdir(destDir)).rejects.toThrow('ENOENT');
  });
});

describe('compareShared', () => {
  beforeEach(async () => {
    await assemble();
  });

  it('finds no difference right after assembling, the new app aside', async () => {
    expect(await compareShared(legacyDir, destDir)).toEqual([]);
  });

  it('notices a single changed byte', async () => {
    await put(join(destDir, 'modelo', 'ouvido.onnx'), new Uint8Array([0, 1, 2, 254]));

    expect(await compareShared(legacyDir, destDir)).toEqual([
      'different content: modelo/ouvido.onnx',
    ]);
  });

  it('notices an extra file', async () => {
    await put(join(destDir, 'modelo', 'extra.txt'));

    expect(await compareShared(legacyDir, destDir)).toEqual(['extra file: modelo/extra.txt']);
  });

  it('notices a missing file', async () => {
    await rm(join(destDir, 'manifest.webmanifest'));

    expect(await compareShared(legacyDir, destDir)).toEqual(['missing file: manifest.webmanifest']);
  });
});
