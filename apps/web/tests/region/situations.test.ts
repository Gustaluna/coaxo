// situationsAt() and the order of "here" against situacoesEm() and daqui(), species by species,
// with the chances of the real lugar.onnx.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { toRegion } from '@/region/region';
import { type Situation, situationsAt } from '@/region/situations';
import { weekOfYear } from '@/region/week';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';
import { openLegacyPlaceModel } from '../model/legacy-place-model';
import { type LegacySpecies, legacyModel } from '../species/legacy-species';

type Chances = (number | null)[] | null;
type Point = { lat: number; lon: number };
type Item = { sci: string; situacao: Situation };

const data = (name: string) => JSON.parse(readLegacy(`dados/${name}.json`));

const legacySituations = new Function(
  'dados',
  `${sliceLegacy('catalogo.js', 'export const semAcento', '/* ------------------------------------------------------------------ mapa')}
   ${sliceLegacy('catalogo.js', '// Cada anel vem', '/* ----------------------------------------------- tudo sobre')}
   return situacoesEm;`.replace(/export /g, ''),
)(async (name: string) => data(name)) as (
  species: LegacySpecies[],
  place: Point,
  chances: Chances,
) => Promise<Situation[]>;

const legacyHere = new Function(
  'especies',
  'situacoes',
  'chances',
  `${sliceLegacy('app.js', 'const daqui = ()', '/* ----------------------------------------------------------------- telas')}
   return daqui();`,
) as (species: LegacySpecies[], situations: Situation[], chances: Chances) => Item[];

const WEEK_48 = new Date(2026, 11, 31);
const JUNE_15 = new Date(2026, 5, 15);

// "Medido no site atual" of the spec: name, point, date, expected and rare.
const CASES: [string, number, number, Date, number, number][] = [
  ['Recife', -8.05, -34.9, WEEK_48, 53, 13],
  ['Recife in June', -8.05, -34.9, JUNE_15, 52, 14],
  ['Manaus', -3.1, -60.02, WEEK_48, 37, 44],
  ['São Paulo', -23.55, -46.63, WEEK_48, 98, 60],
  ['Campinas', -22.9, -47.06, WEEK_48, 95, 60],
  ['Bogotá', 4.61, -74.08, WEEK_48, 13, 5],
  ['Lisboa', 38.72, -9.14, WEEK_48, 8, 3],
  ['Nairóbi', -1.29, 36.82, WEEK_48, 13, 5],
  ['Tóquio', 35.68, 139.69, WEEK_48, 4, 2],
  ['Townsville', -19.26, 146.8, WEEK_48, 21, 10],
  ['Honolulu', 21.3, -157.85, WEEK_48, 6, 0],
  ['Reykjavik', 64.15, -21.94, WEEK_48, 0, 0],
  ['Nuuk', 64.17, -51.73, WEEK_48, 0, 0],
  ['Middle of the Atlantic', -30, -20, WEEK_48, 13, 0],
  ['Antarctica', -77.8, 166.7, WEEK_48, 13, 0],
];

let species: AppSpecies[];
let legacy: LegacySpecies[];
let placeChances: Awaited<ReturnType<typeof openLegacyPlaceModel>>;

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    return new Response(readLegacy(url.replace('/coaxo/', '')));
  });
  species = await loadAppSpecies();
  legacy = (await legacyModel()).species;
  placeChances = await openLegacyPlaceModel(species.length);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

async function compare(name: string, point: Point, chances: Chances) {
  const place = { nome: name, ...point };
  const situations = await situationsAt(species, place, chances);
  const expected = await legacySituations(legacy, point, chances);
  expect(situations, name).toEqual(expected);
  const region = toRegion(place, species, situations, chances);
  expect(
    region.here.map((one): Item => ({ sci: one.species.sci, situacao: one.situation })),
    name,
  ).toEqual(legacyHere(legacy, expected, chances));
  return region;
}

describe('the situation of each species at a place', () => {
  it('starts from the same list as the current app', () => {
    expect(species.map((one) => one.sci)).toEqual(legacy.map((one) => one.sci));
  });

  it.each(CASES)('is that of the current app in %s', async (name, lat, lon, date, often, rare) => {
    const chances = await placeChances({ lat, lon, week: weekOfYear(date) });
    const region = await compare(name, { lat, lon }, chances);
    const count = (situation: Situation) =>
      region.here.filter((one) => one.situation === situation).length;
    expect([count('esperada'), count('rara')]).toEqual([often, rare]);
    expect(region.situations.size).toBe(species.length);
  });

  it('is that of the current app without chances', async () => {
    for (const [name, lat, lon] of CASES) {
      await compare(name, { lat, lon }, null);
    }
  }, 60_000);

  it('is that of the current app at 200 points drawn with a fixed seed', async () => {
    // mulberry32, as in e2e/fidelity/conditions.ts.
    let state = 20261231;
    const random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 200; i++) {
      const point = { lat: random() * 150 - 60, lon: random() * 360 - 180 };
      const week = 1 + Math.floor(random() * 48);
      await compare(`point ${i}`, point, await placeChances({ ...point, week }));
    }
  }, 300_000);

  it('puts what was taught on this device before the others', async () => {
    const taught = (species as AppSpecies[]).slice(0, 2).map((one, i) => ({
      ...one,
      ensinada: i === 1 ? ({ aqui: true } as NonNullable<AppSpecies['ensinada']>) : undefined,
    }));
    const place = { nome: 'x', lat: 0, lon: 0 };
    const region = toRegion(place, taught, ['esperada', 'rara'], [0.9, 0.001]);
    expect(region.here.map((one) => one.species.sci)).toEqual([taught[1]?.sci, taught[0]?.sci]);
  });
});
