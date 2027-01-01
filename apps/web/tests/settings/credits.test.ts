import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPhotoCredits, loadSongCredits, parseSongCredits } from '@/settings/credits';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

const file = readLegacy('modelo/CREDITOS-cantos.txt');

describe('the credits of the songs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('are the lines of quemGravou()', () => {
    const line = sliceLegacy('app.js', 'const linhas = t.split', 'folhaDeCreditos(`<h2>');
    const legacy = new Function('t', 'limpo', `${line} return linhas;`)(
      file,
      (text: string) => text,
    ) as [string, string][];
    expect(legacy.length).toBeGreaterThan(180);
    expect(parseSongCredits(file).map(({ url, text }) => [url, text])).toEqual(legacy);
  });

  it.each([
    ['without the file', 404, 'no'],
    ['with an empty file', 200, ''],
  ])('fail %s', async (_case, status, body) => {
    vi.stubGlobal('fetch', async () => new Response(body, { status }));
    await expect(loadSongCredits()).rejects.toThrow();
  });
});

describe('the credits of the photos', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('are in the order of the scientific names, with license and page', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        'Rhinella marina': ['a', 1, 2, 7, 'Bia', 'cc-by'],
        'Boana boans': ['b', 1, 2, 9, 'Ana', 'cc0'],
      }),
    );
    expect(await loadPhotoCredits()).toEqual([
      {
        url: 'https://www.inaturalist.org/photos/9',
        sci: 'Boana boans',
        text: 'Ana, domínio público',
      },
      { url: 'https://www.inaturalist.org/photos/7', sci: 'Rhinella marina', text: 'Bia, CC BY' },
    ]);
  });
});
