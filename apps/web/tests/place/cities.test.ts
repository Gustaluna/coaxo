import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Place } from '@/lib/place';
import { placeName, searchCities } from '@/place/cities';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

type Legacy = {
  buscarCidade(text: string): Promise<(Place & { chave: string })[]>;
  nomeDoPonto(lat: number, lon: number): Promise<string>;
};

const files: Record<string, unknown> = {
  cidades: JSON.parse(readLegacy('dados/cidades.json')),
  mundo: JSON.parse(readLegacy('dados/mundo.json')),
};
const cities = files.cidades as [string, string, number, number][];
const serve = async (url: string) =>
  new Response(JSON.stringify(files[url.slice(url.lastIndexOf('/') + 1, -'.json'.length)]));

/** buscarCidade() and nomeDoPonto() of lugar.js, run as written. */
function legacyPlaces(): Legacy {
  const lugar = readLegacy('lugar.js');
  const source = lugar.slice(lugar.indexOf('let lista;'));
  const accents = sliceLegacy('catalogo.js', 'export const semAcento', 'export const codigos');
  const km = sliceLegacy('catalogo.js', 'export const km', '// Junta três fontes');
  const code = `${accents}${km}${source}`.replace(/export /g, '');
  return new Function('dados', `${code}return { buscarCidade, nomeDoPonto };`)(
    async (name: string) => files[name],
  ) as Legacy;
}

describe('the places of the current app', () => {
  const legacy = legacyPlaces();

  beforeAll(() => {
    vi.stubGlobal('fetch', serve);
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  // Accent, capitals, one letter, middle of the name, the same name in two countries, spaces.
  const repeated = cities.find(
    ([name, where], i) => cities.findIndex(([n, w]) => n === name && w !== where) > i,
  )?.[0] as string;
  it.each([
    'reci',
    'RECIFE',
    'são',
    'sao pa',
    'Belém',
    'r',
    ' r ',
    '',
    '   ',
    'aulo',
    '  manaus  ',
    'santa',
    'zzzz',
    repeated,
  ])('finds the same cities as buscarCidade for "%s"', async (text) => {
    const current = (await legacy.buscarCidade(text)).map(({ nome, lat, lon }) => ({
      nome,
      lat,
      lon,
    }));
    const mine = await searchCities(text);
    expect(mine).toEqual(current);
    // The order of the fields is what goes into "coaxo-lugar".
    expect(JSON.stringify(mine)).toBe(JSON.stringify(current));
  });

  const offCities = cities
    .filter((_, i) => i % 40 === 0)
    .flatMap(([, , lat, lon]) => [
      [lat, lon],
      [lat + 0.3, lon],
      [lat, lon - 0.9],
    ]);
  it('names every point as nomeDoPonto does', async () => {
    const points = [
      ...offCities,
      // In the sea, and in the four hemispheres far from everything.
      [0, -30],
      [60, -150],
      [80, 100],
      [-60, -100],
      [-70, 120],
      [0, 0],
    ] as [number, number][];
    const kinds = new Set<string>();
    for (const [lat, lon] of points) {
      const current = await legacy.nomeDoPonto(lat, lon);
      expect(await placeName(lat, lon), `${lat}, ${lon}`).toBe(current);
      kinds.add(current.startsWith('Perto de') ? 'near' : current.includes('°') ? 'far' : 'city');
    }
    expect([...kinds].sort()).toEqual(['city', 'far', 'near']);
  }, 30_000);
});

describe('without the list of cities', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('gives the coordinates, and the search fails so the sheet finds nothing', async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    const fresh = await import('@/place/cities');
    await expect(fresh.placeName(-3.1, -60.02)).resolves.toBe('3.1° S, 60.0° O');
    await expect(fresh.searchCities('recife')).rejects.toThrow();

    // The next attempt downloads again.
    vi.stubGlobal('fetch', serve);
    await expect(fresh.placeName(-3.1, -60.02)).resolves.toBe('Manaus, AM');
  });
});
