// The whole drawing beside the current one: same calls on the canvas, same tiles, same answer.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadOutlines } from '@/lib/regions';
import type { AreasFile } from '@/map/cells';
import { cancelMap, drawMap } from '@/map/draw-map';
import type { Found } from '@/map/framing';
import { fetchLegacy } from '../species/legacy-files';
import { data, type LegacyOptions, legacyDrawMapSource } from './legacy-map';

let calls: unknown[] = [];
let tiles: FakeImage[] = [];

class FakeImage {
  onload?: () => void;
  onerror?: () => void;
  complete = true;
  naturalWidth = 512;
  src = '';
  constructor() {
    tiles.push(this);
  }
}

/** A canvas that writes down everything asked of it. */
function fakeCanvas(clientWidth: number, clientHeight: number, name: string) {
  const context = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) =>
      target[key] ??
      ((...args: unknown[]) => {
        calls.push([name, key, ...args.map((a) => (typeof a === 'object' ? 'image' : a))]);
      }),
    set: (_, key: string, value) => {
      calls.push([name, key, value]);
      return true;
    },
  });
  return {
    clientWidth,
    clientHeight,
    width: 0,
    height: 0,
    dataset: {} as Record<string, string>,
    getContext: () => context,
  };
}

type Canvas = ReturnType<typeof fakeCanvas>;
type Records = { especies: Record<string, number[]> };
type World = { especies: [string, number, number, string, string, number][] };

const records = data<Records>('registros');
const areas = data<AreasFile>('areas');
const world = data<World>('mundo');
const sheets = data<{ fichas: Record<string, { uf?: string[] }> }>('fichas');
const codes = (text?: string) => (text ? text.split(',') : []);

let legacyDrawMap: (canvas: Canvas, options: LegacyOptions) => Promise<unknown>;

beforeAll(async () => {
  vi.stubGlobal('fetch', fetchLegacy);
  vi.stubGlobal('devicePixelRatio', 2);
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
    run();
    return 0;
  });
  vi.stubGlobal('document', { createElement: () => fakeCanvas(0, 0, 'back') });
  const { countries, states } = await loadOutlines();
  const asLegacy = (regions: typeof countries) =>
    new Map(
      [...regions].map(([code, rings]) => [
        code,
        rings.map((ring) => ({ p: ring.points, caixa: ring.box })),
      ]),
    );
  const outlines = { paises: asLegacy(countries), estados: asLegacy(states) };
  legacyDrawMap = new Function(
    'abrirContornos',
    'dados',
    `${legacyDrawMapSource}; return desenharMapa;`,
  )(
    async () => outlines,
    async (name: string) => data(name),
  );
});

afterAll(() => vi.unstubAllGlobals());

async function run(draw: () => Promise<unknown>) {
  calls = [];
  tiles = [];
  const result = await draw();
  for (const tile of tiles) {
    tile.onload?.();
  }
  return { result, calls, tiles: tiles.map((tile) => tile.src) };
}

const unique = (list: string[]) => [...new Set(list)];

function sample(): string[] {
  const noArea = world.especies.map((row) => row[0]).filter((sci) => !areas.especies[sci]);
  const everyNth = (list: string[], n: number) => list.filter((_, i) => i % n === 0);
  return unique([
    'Boana faber',
    'Rhinella marina',
    'Boana atlantica',
    'Leptodactylus luctator',
    'Bufo bufo',
    ...everyNth(Object.keys(areas.especies), 40),
    ...everyNth(Object.keys(records.especies), 10),
    ...everyNth(noArea, 60),
  ]);
}

describe('drawMap', () => {
  it('draws what desenharMapa() draws', async () => {
    const place = { nome: 'Recife', lat: -8.05, lon: -34.9 };
    const found: Found[] = [[-8.05, -34.95]];
    const cases = [
      { size: [390, 304], view: false, extra: false },
      { size: [528, 380], view: true, extra: false },
      { size: [528, 380], view: false, extra: true },
    ];
    for (const sci of sample()) {
      const row = world.especies.find((one) => one[0] === sci);
      const countries = codes(row?.[3]);
      const introduced = codes(row?.[4]);
      const states = sheets.fichas[sci]?.uf || [];
      for (const { size, view, extra } of cases) {
        const [width, height] = size as [number, number];
        const old = await run(() =>
          legacyDrawMap(Object.assign(fakeCanvas(width, height, 'front'), { dataset: { sci } }), {
            sci,
            paises: countries,
            levada: introduced,
            ufs: states,
            gbif: 123,
            mundo: view,
            lugar: extra ? place : null,
            meus: extra ? found : [],
          }),
        );
        const now = await run(() =>
          drawMap(fakeCanvas(width, height, 'front') as unknown as HTMLCanvasElement, {
            sci,
            countries,
            introduced,
            states,
            gbif: 123,
            world: view,
            place: extra ? place : null,
            found: extra ? found : [],
          }),
        );
        const answer = old.result as { area: boolean; campo: number; vejoVoce: boolean };
        expect(now.result, sci).toEqual({
          area: answer.area,
          records: answer.campo,
          seesPlace: answer.vejoVoce,
        });
        expect(now.tiles, sci).toEqual(old.tiles);
        // Compared as text first: toEqual over thousands of calls is slow.
        if (JSON.stringify(now.calls) !== JSON.stringify(old.calls)) {
          expect(now.calls, sci).toEqual(old.calls);
        }
      }
    }
  }, 300_000);

  const canvas = () => fakeCanvas(390, 304, 'front') as unknown as HTMLCanvasElement;
  const options = { sci: 'Boana faber', countries: ['BR'], gbif: 123 };

  it('asks GBIF nothing without internet', async () => {
    const onPaint = vi.fn();
    for (const offline of [{ online: false }, {}]) {
      if (!('online' in offline)) {
        vi.stubGlobal('navigator', { onLine: false });
      }
      const drawn = await run(() => drawMap(canvas(), { ...options, ...offline, onPaint }));
      expect(drawn.tiles).toEqual([]);
    }
    vi.stubGlobal('navigator', { onLine: true });
    expect(onPaint).not.toHaveBeenCalled();
  });

  it('tells once that GBIF painted, and never for an older drawing', async () => {
    const element = canvas();
    const older = vi.fn();
    const newer = vi.fn();
    tiles = [];
    await drawMap(element, { ...options, onPaint: older });
    const oldTiles = tiles;
    tiles = [];
    await drawMap(element, { ...options, onPaint: newer });
    calls = [];
    for (const tile of oldTiles) {
      tile.onload?.();
    }
    expect(older).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
    for (const tile of tiles) {
      tile.onload?.();
    }
    expect(tiles.length).toBeGreaterThan(0);
    expect(newer).toHaveBeenCalledTimes(1);
  });

  it('gives up when another drawing or a cancel comes first', async () => {
    const element = canvas();
    const first = drawMap(element, options);
    const second = drawMap(element, options);
    expect(await first).toBeNull();
    expect(await second).not.toBeNull();
    const third = drawMap(element, options);
    cancelMap(element);
    expect(await third).toBeNull();
  });
});
