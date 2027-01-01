// E4: the list and search of all species and the page of each one, beside the current app.
// "Por país" is not compared: it is provisional until E5.

import { type Page, test } from '@playwright/test';
import {
  GATHERED_MS,
  LAUNCH_OPTIONS,
  openAll,
  openNearby,
  openSpecies,
  scrollTo,
  search,
  showEverything,
  speciesReady,
} from './gathered.ts';
import { compareScenes, type Scene, type Size } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

// The species of "P7: juntar e provar" in the spec, chosen to cover the cases.
const SPECIES = [
  'Dendropsophus elegans',
  'Phyllomedusa bicolor',
  'Boana faber',
  'Bufo bufo',
  'Leptodactylus luctator',
  'Rhinella marina',
  'Boana atlantica',
  'Adenomera saci',
  'Scinax pachycrus',
  'Hylodes pipilans',
];

const SEARCHES = [
  'cururu',
  'uranoscopa',
  'hylodes pipilans',
  'scinax pachycrus',
  'nada com este nome',
];

const slug = (text: string) => text.toLowerCase().replaceAll(' ', '-');

const wholeSpecies = (sci: string): Scene => ({
  name: `species-${slug(sci)}`,
  wholeScreen: true,
  steps: async (page) => {
    await openSpecies(page, sci);
    await showEverything(page);
  },
});

const states: Scene[] = (['focus', 'hover'] as const).flatMap((state) =>
  Object.entries({
    'filter-here': '[data-filtro=aqui]',
    'filter-country': '[data-filtro=pais]',
    'filter-all': '[data-filtro=todas]',
    field: '#busca',
    row: '#especies .linha >> nth=2',
  }).map(([name, selector]) => ({
    name: `${state}-${name}`,
    steps: async (page: Page) => {
      if (name === 'row') {
        await openAll(page);
      } else {
        await openNearby(page);
      }
      await page[state](selector);
    },
  })),
);

const nearby: Scene = { name: 'nearby', steps: openNearby };
const all: Scene = { name: 'all', steps: openAll };
const oneSpecies = wholeSpecies('Dendropsophus elegans');

compareScenes('e4', [
  nearby,
  all,
  {
    name: 'all-scrolled',
    steps: async (page) => {
      await openAll(page);
      await scrollTo(page, '#tela-perto', 2500);
      await page.waitForTimeout(GATHERED_MS);
    },
  },
  ...SEARCHES.map((text) => ({
    name: `search-${slug(text)}`,
    steps: (page: Page) => search(page, text),
  })),
  ...states,
  ...SPECIES.map(wholeSpecies),
  {
    name: 'map-world',
    steps: async (page) => {
      await openSpecies(page, 'Rhinella marina');
      await page.locator('#tela-especie [data-mundo]').scrollIntoViewIfNeeded();
      await page.click('#tela-especie [data-mundo]');
      await page.waitForTimeout(1500);
    },
  },
  {
    name: 'photo-enlarged',
    steps: async (page) => {
      await openSpecies(page, 'Phyllomedusa bicolor');
      await page.click('#tela-especie [data-foto="0"]');
      await page.locator('#folha img').waitFor();
    },
  },
  {
    name: 'song-app-playing',
    steps: async (page) => {
      await openSpecies(page, 'Dendropsophus elegans');
      await page.click('#tela-especie [data-canto-app="0"]');
      await page.locator('#tela-especie [data-canto-app="0"].tocando').waitFor();
    },
  },
  {
    name: 'song-internet-playing',
    steps: async (page) => {
      await openSpecies(page, 'Hylodes pipilans');
      await page.click('#tela-especie [data-canto="0"]');
      await page.locator('#tela-especie [data-canto="0"].tocando').waitFor();
    },
  },
  {
    ...wholeSpecies('Phyllomedusa bicolor'),
    name: 'no-webgl-species',
    webgl: false,
  },
  { name: 'offline-species', offline: true, wholeScreen: true, steps: oneSpecies.steps },
  {
    // The songs of the app play without internet.
    name: 'offline-song-playing',
    offline: true,
    steps: async (page) => {
      await openSpecies(page, 'Dendropsophus elegans');
      await page.click('#tela-especie [data-canto-app="0"]');
      await page.locator('#tela-especie [data-canto-app="0"].tocando').waitFor();
    },
  },
  { name: 'offline-search', offline: true, steps: (page) => search(page, 'boana') },
  {
    name: 'data-failed',
    steps: async (page) => {
      await page.route(/\/dados\/fichas\.json/, (route) => route.abort());
      await search(page, 'boana faber');
      await page.click('#especies [data-sci="Boana faber"]');
      await page.getByText('Não consegui abrir os dados desta espécie.').waitFor();
    },
  },
  {
    name: 'back-to-scrolled-list',
    steps: async (page) => {
      await openAll(page);
      await scrollTo(page, '#tela-perto', 2500);
      await page.waitForTimeout(GATHERED_MS);
      const row = await page.locator('#especies .linha').evaluateAll((rows) =>
        rows.findIndex((r) => {
          const box = r.getBoundingClientRect();
          return box.top > innerHeight / 3;
        }),
      );
      await page.locator('#especies .linha').nth(row).click();
      await speciesReady(page);
      await page.waitForTimeout(GATHERED_MS);
      await page.click('#tela-especie [data-voltar]');
      await page.locator('#tela-perto:not([hidden])').waitFor();
    },
  },
  {
    name: 'back-from-similar',
    steps: async (page) => {
      await openSpecies(page, 'Boana faber');
      const similar = page.locator(
        '#tela-especie h3:text("Cantos parecidos") + ul .linha >> nth=0',
      );
      await similar.scrollIntoViewIfNeeded();
      await similar.click();
      await speciesReady(page);
      await page.click('#tela-especie [data-voltar]');
      await speciesReady(page);
    },
  },
  { ...nearby, name: 'nearby-other-sizes', sizes: OTHER_SIZES },
  { ...all, name: 'all-other-sizes', sizes: OTHER_SIZES },
  { ...oneSpecies, name: 'species-other-sizes', sizes: OTHER_SIZES },
  { ...all, name: 'red-all', redLight: true },
  { ...oneSpecies, name: 'red-species', redLight: true },
  { name: 'motion-list', motion: true, steps: openAll },
  {
    name: 'motion-open-species',
    motion: true,
    steps: (page) => openSpecies(page, 'Bufo bufo'),
  },
]);
