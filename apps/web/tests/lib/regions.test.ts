import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { distanceKm, findRegion, loadOutlines, type Outline } from '@/lib/regions';
import { readLegacy, sliceLegacy } from './legacy-source';

type Ring = { p: Float32Array; caixa: number[] };
type Legacy = {
  abrirContornos(): Promise<{ paises: Map<string, Ring[]>; estados: Map<string, Ring[]> }>;
  ondeFica(lat: number, lon: number): Promise<{ pais: string | null; uf: string | null }>;
  km(a: number, b: number, c: number, d: number): number;
};

const map = JSON.parse(readLegacy('dados/mapa.json'));
const cities = JSON.parse(readLegacy('dados/cidades.json')) as [string, string, number, number][];

/** The outlines and km() of catalogo.js, run as written. */
function legacyMap(): Legacy {
  const source = sliceLegacy('catalogo.js', 'let contornos;', 'const GRAVADA_KM');
  return new Function(
    'dados',
    `${source.replace(/export /g, '')}return { abrirContornos, ondeFica, km };`,
  )(async () => map) as Legacy;
}

const asCurrent = (regions: Map<string, Outline[]>) =>
  [...regions].map(([code, rings]) => [
    code,
    rings.map(({ points, box }) => ({ p: points, caixa: box })),
  ]);

describe('regions', () => {
  const legacy = legacyMap();

  beforeAll(() => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(map)));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('opens the same outlines as abrirContornos', async () => {
    const mine = await loadOutlines();
    const current = await legacy.abrirContornos();
    expect(asCurrent(mine.countries)).toEqual([...current.paises]);
    expect(asCurrent(mine.states)).toEqual([...current.estados]);
  });

  it('finds the same country and state as ondeFica for every city', async () => {
    // Also points off the coast and in the middle of the ocean.
    const points = [
      ...cities.map(([, , lat, lon]) => [lat, lon]),
      [-8.05, -34.6],
      [-22.9, -41.5],
      [0, -30],
      [-85, 0],
    ] as [number, number][];
    let states = 0;
    for (const [lat, lon] of points) {
      const current = await legacy.ondeFica(lat, lon);
      expect(await findRegion(lat, lon), `${lat}, ${lon}`).toEqual({
        country: current.pais,
        state: current.uf,
      });
      states += current.uf ? 1 : 0;
    }
    expect(states).toBeGreaterThan(50);
  }, 60_000);

  it('measures the same distances as km()', () => {
    for (const [, , lat, lon] of cities) {
      expect(distanceKm(-8.05, -34.9, lat, lon)).toBe(legacy.km(-8.05, -34.9, lat, lon));
    }
  });
});
