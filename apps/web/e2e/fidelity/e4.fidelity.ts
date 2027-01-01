// E4: the list and search of all species and the page of each one, beside the current app.
// "Por país" is not compared: it is provisional until E5.

import { type Page, test } from '@playwright/test';
import { compareScenes, type Scene, type Size } from './harness.ts';

// The options of the config, and three that make the browser draw the same picture every time:
// without them, small photos and the magnifier of the search field came out different from one run
// to the next, also between the current app and itself. The tolerance stays the same.
test.use({
  launchOptions: {
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-partial-raster',
      '--disable-checker-imaging',
      '--num-raster-threads=1',
    ],
  },
});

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

const scrollTo = (page: Page, selector: string, top: number) =>
  page
    .locator(selector)
    .evaluate((element, y) => element.scrollTo({ top: y, behavior: 'instant' }), top);

// Requests to iNaturalist that arrive within 80 ms of each other go out as one. Which lines fall
// inside that window changes from run to run, also in the current app: here the window is 1 s on
// both sides. The 80 ms themselves are checked by the unit tests of the photos.
async function gatherLonger(page: Page) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      wait(handler, ms === 80 ? 1000 : ms, ...rest)) as typeof window.setTimeout;
  });
}

/** Long enough for a gathered request to leave. */
const GATHERED_MS = 1500;

async function openNearby(page: Page) {
  await gatherLonger(page);
  await page.click('nav [data-tela=perto]');
  await page.locator('#tela-perto:not([hidden]) #busca').waitFor();
}

async function openAll(page: Page) {
  await openNearby(page);
  await page.click('[data-filtro=todas]');
  await page.locator('#especies .linha >> nth=20').waitFor();
  await page.waitForTimeout(GATHERED_MS);
}

async function search(page: Page, text: string) {
  await openNearby(page);
  await page.fill('#busca', text);
  await page.waitForFunction(() =>
    /encontrada|Nenhum anuro/.test(document.querySelector('#tela-perto')?.textContent ?? ''),
  );
  // The photos of the found lines are asked too: the request leaves before the screen is read.
  await page.waitForTimeout(GATHERED_MS);
}

/** Waits for what the page of a species fetches after it is drawn. */
async function speciesReady(page: Page) {
  const screen = page.locator('#tela-especie:not([hidden])');
  await screen.locator('.bloco >> nth=0').waitFor();
  await page.waitForFunction(() => {
    const root = document.querySelector('#tela-especie');
    const text = root?.textContent ?? '';
    return (
      !/Procurando (foto|mais exemplos)/.test(text) &&
      (root?.querySelector('[data-legenda] li') || /não está|sem mapa/i.test(text))
    );
  });
}

async function openSpecies(page: Page, sci: string) {
  // A species without a photo in the packs makes both apps load fotos.json before the page opens.
  // Without this, the photos of the page and of "Cantos parecidos" race for that file, and the
  // order of their numbers in the request changes from run to run, also in the current app.
  await search(page, 'callimedusa atelopoides');
  await page.waitForTimeout(GATHERED_MS);
  await page.fill('#busca', sci.toLowerCase());
  await page.locator(`#especies [data-sci="${sci}"]`).waitFor();
  await page.click(`#especies [data-sci="${sci}"]`);
  await speciesReady(page);
  await page.waitForTimeout(GATHERED_MS);
}

/** Opens every fold and passes by the whole page, so that what is lazy is there, then goes up. */
async function showEverything(page: Page) {
  await page.locator('#tela-especie').evaluate((screen) => {
    for (const details of screen.querySelectorAll('details')) {
      details.open = true;
    }
  });
  const height = await page.locator('#tela-especie').evaluate((screen) => screen.scrollHeight);
  for (let top = 0; top <= height; top += 300) {
    await scrollTo(page, '#tela-especie', top);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1500);
  await scrollTo(page, '#tela-especie', 0);
}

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
