import { describe, expect, it } from 'vitest';
import { APP_BASE, SHARED_FOLDERS, sharedUrl } from '@/lib/site-paths';

describe('site paths', () => {
  it('knows where the app lives and what it shares with the legacy app', () => {
    expect(APP_BASE).toBe('/coaxo/');
    expect(SHARED_FOLDERS).toEqual([
      'modelo',
      'dados',
      'cantos',
      'fotos',
      'fontes',
      'icones',
      'bichos3d',
      'vendor',
    ]);
  });

  it.each(SHARED_FOLDERS)('builds the public URL of a file in %s/', (folder) => {
    expect(sharedUrl(`${folder}/a.json?v=3`)).toBe(`/coaxo/${folder}/a.json?v=3`);
  });

  it.each(['', 'app.js', 'sw.js', 'manifest.webmanifest', 'modelo', 'modelox/a.onnx'])(
    'rejects "%s", outside the shared folders',
    (path) => {
      expect(() => sharedUrl(path)).toThrow('shared folder');
    },
  );

  it('rejects a path with a leading slash', () => {
    expect(() => sharedUrl('/fontes/alegreya.woff2')).toThrow('leading slash');
  });

  it('rejects a path that contains ".."', () => {
    expect(() => sharedUrl('fontes/../sw.js')).toThrow('..');
  });
});
