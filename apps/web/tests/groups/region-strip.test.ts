// "Sapos em (lugar)" against umGrupo() of grupos.js, with the count of the real lugar.onnx.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Group } from '@/groups/group-of';
import { RegionStrip } from '@/groups/RegionStrip';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { type Region, toRegion } from '@/region/region';
import { situationsAt } from '@/region/situations';
import { readLegacy } from '../lib/legacy-source';
import { openLegacyPlaceModel } from '../model/legacy-place-model';

// What the component reads, set by each test.
const now = vi.hoisted(() => ({ place: null as unknown, region: null as unknown }));

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));
vi.mock('@/preferences/preferences', () => ({
  readPreferences: () => ({ lugar: now.place }),
}));
vi.mock('@/region/region', async (original) => ({
  ...(await original<typeof import('@/region/region')>()),
  readRegion: () => now.region,
}));
// The portrait has tests of its own: both sides get the same placeholder.
vi.mock('@/species/Portrait', () => ({
  Portrait: ({ sci }: { sci: string }) =>
    createElement('span', { className: 'mini', 'data-mini': sci }),
}));

const GROUPS: Group[] = ['sapo', 'ra', 'perereca'];
const PLACES: Place[] = [
  { nome: 'Recife, PE', lat: -8.05, lon: -34.88 },
  { nome: 'Lisboa, Portugal', lat: 38.72, lon: -9.14 },
];

let species: AppSpecies[];
let regions: Region[];

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    return new Response(readLegacy(url.replace('/coaxo/', '')));
  });
  species = await loadAppSpecies();
  const chances = await openLegacyPlaceModel(species.length);
  regions = await Promise.all(
    PLACES.map(async (place) => {
      const found = await chances({ lat: place.lat, lon: place.lon, week: 48 });
      return toRegion(place, species, await situationsAt(species, place, found), found);
    }),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

/** The block that umGrupo() writes for the species of the place. */
function legacyStrip(group: Group, region: Region): string {
  const source = readLegacy('grupos.js')
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
    // The function is inside criarGrupos(), which only gives out abrir().
    .replace('return { abrir', 'return { umGrupo, abrir');
  const app = {
    especies: () => species,
    indice: () => new Map(species.map((one, i) => [one.sci, i])),
    daqui: () => region.here.map((one) => ({ sci: one.species.sci, situacao: one.situation })),
    prefs: { lugar: region.place },
    retrato: (sci: string) => `<span class="mini" data-mini="${sci}"></span>`,
    nomeCurto: (sci: string) => species.find((one) => one.sci === sci)?.pop || `<i>${sci}</i>`,
  };
  const create = new Function('FIGURAS', 'palco', `${source}\nreturn criarGrupos;`)(
    new Proxy({}, { get: () => () => '' }),
    () => '',
  ) as (dependencies: unknown) => {
    umGrupo(group: Group, world: unknown): string;
  };
  const page = create(app).umGrupo(group, JSON.parse(readLegacy('dados/mundo.json')));
  const start = page.indexOf('<ul class="regiao">');
  if (start < 0) {
    return '';
  }
  const title = page.slice(page.lastIndexOf('<h2>', start), start);
  return title + page.slice(start, page.indexOf('</ul>', start));
}

function newStrip(group: Group, region: Region | null, place: Place | null): string {
  now.region = region;
  now.place = place;
  return renderToStaticMarkup(createElement(RegionStrip, { group }));
}

/** Without what only one of the two has: style classes, "type" and the end of the block. */
const comparable = (html: string) =>
  html
    .replace(/^<section[^>]*>/, '')
    .replace(/<\/ul><\/section>$/, '')
    .replace(/ type="button"/g, '')
    .replace(/<ul class="[^"]*regiao">/, '<ul class="regiao">')
    .replace(/&#x27;/g, "'");

describe.each([0, 1])('the strip of the place %s', (i) => {
  it.each(GROUPS)('has the species of grupos.js, in the same order: %s', (group) => {
    const region = regions[i] as Region;
    const current = legacyStrip(group, region);

    expect(comparable(newStrip(group, region, region.place))).toBe(current);
  });
});

it('compares more than empty blocks', () => {
  const recife = regions[0] as Region;
  for (const group of GROUPS) {
    expect(legacyStrip(group, recife).match(/<li>/g)?.length).toBeGreaterThan(0);
  }
});

it('shows nothing without a place or without a count', () => {
  const recife = regions[0] as Region;
  expect(newStrip('sapo', recife, null)).toBe('');
  expect(newStrip('sapo', null, recife.place)).toBe('');
});
