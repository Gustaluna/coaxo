// "Por país" against listarPais() of app.js, run as it is, with the real data files.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { loadAppSpecies } from '@/lib/app-species';
import { loadPhotoSpecies } from '@/lib/photo-species';
import type { Place } from '@/lib/place';
import { findRegion } from '@/lib/regions';
import { loadWorld } from '@/lib/world';
import { CountryPicker } from '@/nearby/country/CountryPicker';
import {
  type CountryOption,
  countryOptions,
  firstCountry,
  listCountry,
} from '@/nearby/country/countries';
import type { NearbyItem, NearbyLists } from '@/nearby/search';
import { savePreference } from '@/preferences/preferences';
import { readLegacy, sliceLegacy } from '../../lib/legacy-source';
import { fetchLegacy } from '../../species/legacy-files';
import { type LegacySpecies, legacyModel } from '../../species/legacy-species';

type Preferences = { pais: string | null; lugar: Place | null };
type Run = { options: string; value: string; count: string; items: unknown[] };

const ICELAND: Place = { lat: 64.15, lon: -21.94, nome: 'Reykjavik' };
const LISBON: Place = { lat: 38.72, lon: -9.14, nome: 'Lisboa' };
const BOGOTA: Place = { lat: 4.61, lon: -74.08, nome: 'Bogotá' };
const MID_ATLANTIC: Place = { lat: -30, lon: -20, nome: 'Atlântico' };

let lists: NearbyLists;
let options: CountryOption[];
let legacySpecies: LegacySpecies[];

/**
 * A fresh page of the current app showing "Por país". With `choose`, the person then picks that
 * country in the <select>.
 */
async function runLegacy(preferences: Preferences, choose?: string): Promise<Run> {
  const build = new Function(
    'especies',
    'mundo',
    'foto',
    'prefs',
    'ondeFica',
    'choose',
    `let options = '';
     const select = { options: [], value: '',
       set innerHTML(html) { options = html; this.options = [...html.matchAll(/<option/g)];
         this.value = /value="(\\w+)"/.exec(html)[1]; } };
     const count = {}, elements = { pais: select, conta: count, especies: {} };
     const $ = id => elements[id];
     const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => \`&#\${c.charCodeAt(0)};\`);
     const milhar = n => n.toLocaleString('pt-BR'), dados = async () => mundo;
     const anotar = () => {}, listarEspecies = () => {};
     const indice = new Map(especies.map((e, i) => [e.sci, i]));
     const rotulo = i => especies[i].pop || especies[i].sci;
     const porNome = (a, b) => rotulo(a).localeCompare(rotulo(b), 'pt');
     const misto = x => typeof x === 'number' ? especies[x].sci : x;
     let pintura = 0, items = [];
     const encher = (ul, all, draw) => { items = all.map(draw); };
     ${sliceLegacy('app.js', 'async function listarPais', 'const ensino = criarEnsino')}
     const run = () => listarPais(misto, porNome, foto);
     return run()
       .then(() => { if (choose) { select.value = choose; return run(); } })
       .then(() => ({ options, value: select.value, count: count.textContent, items }));`,
  );
  const locate = async (lat: number, lon: number) => ({
    pais: (await findRegion(lat, lon)).country,
  });
  return build(
    legacySpecies,
    JSON.parse(readLegacy('dados/mundo.json')),
    lists.byPhoto,
    { ...preferences },
    locate,
    choose,
  );
}

const asLegacy = (item: NearbyItem) => ('family' in item ? [item.sci, item.family] : item.sci);

/** Entities decoded: React and the current app escape the same characters in different ways. */
const decode = (html: string) =>
  html
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&');

beforeAll(async () => {
  vi.stubGlobal('fetch', fetchLegacy);
  const [species, world, byPhoto] = await Promise.all([
    loadAppSpecies(),
    loadWorld(),
    loadPhotoSpecies(),
  ]);
  lists = { species, world, byPhoto };
  options = countryOptions(world);
  legacySpecies = (await legacyModel()).species;
});

test('the <select> has the options of the current app, in the same order', async () => {
  const legacy = await runLegacy({ pais: null, lugar: null });
  const html = renderToStaticMarkup(
    createElement(CountryPicker, { options, value: 'BR', onChange: () => undefined }),
  );
  const own = /<select[^>]*>(.*)<\/select>/.exec(html)?.[1] as string;
  expect(options.length).toBe(204);
  expect(decode(own.replace(/ selected=""/g, ''))).toBe(decode(legacy.options));
});

test('every country has the species, the order and the sentence of the current app', async () => {
  for (const { code } of options) {
    const legacy = await runLegacy({ pais: null, lugar: null }, code);
    const listed = listCountry(code, lists);
    expect(listed.items.map(asLegacy), code).toEqual(legacy.items);
    expect(listed.text, code).toBe(legacy.count);
  }
}, 120_000);

describe('the country it starts with', () => {
  const cases: [string, Preferences, string][] = [
    ['the one saved, over the place', { pais: 'PT', lugar: BOGOTA }, 'PT'],
    ['the one of the place', { pais: null, lugar: LISBON }, 'PT'],
    ['Brazil with nothing', { pais: null, lugar: null }, 'BR'],
    ['Brazil with a place in Iceland, not listed', { pais: null, lugar: ICELAND }, 'BR'],
    ['Brazil with a place in no country', { pais: null, lugar: MID_ATLANTIC }, 'BR'],
    ['Brazil when the saved one is not listed', { pais: 'IS', lugar: LISBON }, 'BR'],
  ];

  test.each(cases)('is %s', async (_, preferences, expected) => {
    savePreference('pais', preferences.pais);
    savePreference('lugar', preferences.lugar);
    expect(await firstCountry(options)).toBe(expected);
    expect((await runLegacy(preferences)).value).toBe(expected);
  });
});

// Here the new app differs on purpose: the current one stops and leaves the list without content.
test('without the outlines, it starts with Brazil', async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  const fresh = await import('@/nearby/country/countries');
  const preferences = await import('@/preferences/preferences');
  preferences.savePreference('pais', null);
  preferences.savePreference('lugar', LISBON);
  expect(await fresh.firstCountry(options)).toBe('BR');
  vi.stubGlobal('fetch', fetchLegacy);
});

// The data of today has no such case, so a made-up world holds the rule.
test('a species both native and introduced in a country counts once there', () => {
  const world = {
    familias: ['Hylidae'],
    situacoes: ['LC'],
    paises: { BR: 'Brasil' },
    especies: [['Aaa bbb', 0, 0, 'BR', 'BR', 0]],
  } as Parameters<typeof countryOptions>[0];
  expect(countryOptions(world)).toEqual([{ code: 'BR', name: 'Brasil', count: 1 }]);
});
