// The Álbum has the same HTML as abrir() of album.js, style classes aside, and its phase and
// achievements are the same.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { type AlbumActions, AlbumPage } from '@/album/AlbumPage';
import { albumModel, type Scope, type Show, type Sources } from '@/album/collection';
import type { Encounter } from '@/storage/types';
import { readLegacy } from '../lib/legacy-source';
import { legacyModel } from '../species/legacy-species';
import { bare } from './bare';
import { legacyAlbum } from './legacy-album';

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({}) }));

const data = <T>(name: string): T => JSON.parse(readLegacy(`dados/${name}.json`)) as T;

const world = data<Sources['world']>('mundo');
const others = data<Sources['others']>('outras');
const sheets = data<{ familias: Record<string, string[]> }>('fichas');

const PLACES = {
  Recife: { place: { nome: 'Recife, PE', lat: -8.05, lon: -34.9 }, country: 'BR' },
  Lisboa: { place: { nome: 'Lisboa', lat: 38.7, lon: -9.14 }, country: 'PT' },
  Nuuk: { place: { nome: 'Nuuk', lat: 64.18, lon: -51.7 }, country: 'GL' },
  'no place': { place: null, country: null },
};

const SITUATIONS = ['esperada', 'rara', 'longe', 'fora'];
const HOW = ['canto', 'foto', 'canto e foto', 'visto'];

let species: Record<string, unknown>[];

beforeAll(async () => {
  species = (await legacyModel()).species as unknown as Record<string, unknown>[];
});

/** What is expected at a place, made up: enough species of the country, some of them uncommon. */
function hereOf(country: string | null) {
  if (country !== 'BR' && country !== 'PT') {
    return [];
  }
  return world.especies
    .filter((row) => row[3].split(',').includes(country))
    .slice(0, 90)
    .map((row, i) => ({ sci: row[0], situacao: i % 9 === 0 ? 'rara' : 'esperada' }));
}

/** An album with `count` species: the first of the region and, past them, of anywhere. */
function encountersOf(count: number): Encounter[] {
  const names = [
    ...hereOf('BR')
      .slice(0, Math.ceil(count * 0.7))
      .map((one) => one.sci),
    'Xenopus laevis',
    'Pelophylax perezi',
    ...world.especies.map((row) => row[0]),
  ];
  const chosen = [...new Set(names)].slice(0, count);
  return chosen.flatMap((sci, i) =>
    Array.from({ length: i === 0 ? 11 : i % 3 === 0 ? 2 : 1 }, (_, k) => {
      const id = i * 20 + k + 1;
      return {
        id,
        sci,
        quando: new Date(2026, i % 12, 1 + k, i % 24).getTime(),
        lugar: i % 5 === 0 ? null : { nome: `Lugar ${i % 4}`, lat: -8, lon: -35 },
        como: HOW[(i + k) % 4] as string,
        situacao: SITUATIONS[i % 5],
        gravacao: i % 2 ? undefined : k + 1,
        foto: i % 2 ? id : undefined,
      } as Encounter;
    }),
  );
}

const nothing = () => undefined;
const actions: AlbumActions = {
  openSticker: nothing,
  choosePlace: nothing,
  chooseScope: nothing,
  chooseShow: nothing,
  openFamilies: nothing,
  exportAlbum: nothing,
  watchHeader: nothing,
};

async function compare(
  count: number,
  where: keyof typeof PLACES,
  scope: Scope,
  shows: Show[],
): Promise<void> {
  const { place, country } = PLACES[where];
  const encounters = encountersOf(count);
  const here = hereOf(country);
  const bySpecies = new Map<string, Encounter[]>();
  const sorted = [...encounters].sort((a, b) => a.quando - b.quando);
  for (const one of sorted) {
    bySpecies.set(one.sci, [...(bySpecies.get(one.sci) ?? []), one]);
  }
  const sources: Sources = {
    album: { encounters: sorted, bySpecies },
    species: new Map(species.map((one) => [one.sci as string, one])),
    world,
    others,
    country,
    here: here.map((one) => ({ sci: one.sci, situation: one.situacao as 'esperada' })),
  };
  const legacy = legacyAlbum({
    species,
    data: { mundo: world, outras: others, fichas: sheets },
    here,
    country,
    place,
    encounters,
    scope,
  });
  for (const show of shows) {
    const model = albumModel(sources, {
      scope,
      show,
      place,
      covers: {},
      familyTexts: sheets.familias,
    });
    const page = createElement(AlbumPage, { model, shown: model.families.length, actions });
    const html = bare(await legacy.screen(show));
    expect(bare(renderToStaticMarkup(page))).toBe(html);
  }
}

const SHOWS: Show[] = ['todas', 'coladas', 'faltam'];

describe('the Álbum', () => {
  it.each([0, 1, 4, 5, 12, 50, 100])(
    'with %i species has the phase and achievements of album.js',
    async (count) => {
      await compare(count, 'Recife', 'aqui', ['todas']);
    },
    60_000,
  );

  for (const where of Object.keys(PLACES) as (keyof typeof PLACES)[]) {
    it.each(['aqui', 'pais', 'minhas'] as Scope[])(
      `${where}, %s: every filter is as in album.js`,
      async (scope) => {
        await compare(0, where, scope, SHOWS);
        await compare(12, where, scope, SHOWS);
      },
      120_000,
    );
  }
});
