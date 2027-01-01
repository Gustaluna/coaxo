import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LICENSES, photoCredit, photoPage } from '@/lib/photo-credits';
import { readLegacy, sliceLegacy } from './legacy-source';

type Credits = {
  LICENCAS: Record<string, string>;
  credito(photo: { autor: string; lic: string }): string;
  paginaDaFoto(photo: { id: number }): string;
};

/** LICENCAS, credito and paginaDaFoto of fotos.js, run as written. */
function legacyCredits(): Credits {
  const source = [
    sliceLegacy('fotos.js', 'export const LICENCAS', 'const ABERTAS'),
    sliceLegacy('fotos.js', 'export const credito', 'let embutidas'),
  ].join('\n');
  return new Function(
    `${source.replace(/export /g, '')}return { LICENCAS, credito, paginaDaFoto };`,
  )() as Credits;
}

describe('photo credits', () => {
  const legacy = legacyCredits();

  it('has the licenses of the current app and writes the credit the same way', () => {
    expect(LICENSES).toEqual(legacy.LICENCAS);
    for (const lic of [...Object.keys(LICENSES), 'outra']) {
      const photo = { autor: 'Pessoa', lic };
      expect(photoCredit(photo)).toBe(legacy.credito(photo));
    }
    expect(photoPage(123)).toBe(legacy.paginaDaFoto({ id: 123 }));
  });
});

describe('loadPhotoSpecies', () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  let loadPhotoSpecies: typeof import('@/lib/photo-species').loadPhotoSpecies;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetchMock);
    ({ loadPhotoSpecies } = await import('@/lib/photo-species'));
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('gives the species of modelo/olho.json, downloading it once', async () => {
    const file = readLegacy('modelo/olho.json');
    fetchMock.mockImplementation(async () => new Response(file));
    const first = await loadPhotoSpecies();

    expect([...first]).toEqual(JSON.parse(file).sci);
    expect(await loadPhotoSpecies()).toBe(first);
    expect(fetchMock.mock.calls).toEqual([['/coaxo/modelo/olho.json']]);
  });

  it('gives an empty set after a failure, and tries again later', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response('{"sci":["Boana faber"]}'));

    expect(await loadPhotoSpecies()).toEqual(new Set());
    expect(await loadPhotoSpecies()).toEqual(new Set(['Boana faber']));
  });
});
