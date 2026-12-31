// E2: the frame, the first screen and "Sapo, rã ou perereca?", each state beside the current app.

import type { Page } from '@playwright/test';
import { compareScenes, type Scene, type Size } from './harness.ts';

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

const GROUPS = ['sapo', 'ra', 'perereca'];
// Each model has three parts to light (PARTES in grupos.js).
const PARTS = [0, 1, 2];

const HOME_BUTTONS = {
  place: '#abrir-lugar',
  settings: '#abrir-ajustes',
  groups: '[data-grupos]',
  photo: '#fotografar',
  more: '#mais',
  'tab-discover': 'nav [data-tela=ouvir]',
  'tab-nearby': 'nav [data-tela=perto]',
  'tab-album': 'nav [data-tela=album]',
  'tab-recordings': 'nav [data-tela=gravacoes]',
};

const toTop = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => element.scrollTo({ top: 0, behavior: 'instant' }));

const stage = (page: Page, mark: string, state = 'pronto') =>
  page.locator(`#tela-grupos [data-palco=${mark}].${state}`).waitFor({ timeout: 90_000 });

async function openGroups(page: Page, state = 'pronto') {
  await page.click('[data-grupos]');
  await stage(page, 'trio', state);
}

/** "O menor e o maior" is only built near the screen: goes there, chooses one and comes back up. */
async function openExtremes(page: Page, which: number, state = 'pronto') {
  await openGroups(page, state);
  await page.locator('#tela-grupos [data-palco=extremos]').scrollIntoViewIfNeeded();
  await stage(page, 'extremos', state);
  await page.click(`#tela-grupos [data-extremo="${which}"]`);
  await stage(page, 'extremos', state);
  await toTop(page, '#tela-grupos');
}

async function openGroup(page: Page, group: string, part?: number, state = 'pronto') {
  await openGroups(page, state);
  await page.click(`[data-aba-grupo=${group}]`);
  await stage(page, 'um', state);
  await page.locator('#tela-grupos [data-ouvir-grupo]:not([hidden]) button').waitFor();
  if (part !== undefined) {
    await page.click(`#tela-grupos [data-parte="${part}"]`);
  }
  await toTop(page, '#tela-grupos');
}

async function openSource(page: Page) {
  await openGroups(page);
  await page.click('#tela-grupos [data-ref] >> nth=0');
  await page.locator('#folha a.link').waitFor();
}

async function openSongTypes(page: Page) {
  await openGroups(page);
  await page.click('#tela-grupos [data-tipos-de-canto]');
  await page.locator('#folha .tipo').first().waitFor();
  await toTop(page, '#folha');
}

const home: Scene = { name: 'home', steps: async () => undefined };

const more: Scene = {
  name: 'home-more',
  steps: async (page) => {
    await page.click('#mais');
    await page.locator('#recado:not([hidden])').waitFor();
  },
};

const buttonStates: Scene[] = Object.entries(HOME_BUTTONS).flatMap(([name, selector]) => [
  { name: `home-focus-${name}`, steps: (page: Page) => page.focus(selector) },
  { name: `home-hover-${name}`, steps: (page: Page) => page.hover(selector) },
]);

const groupsAll = (which: number): Scene => ({
  name: `groups-all-extreme-${which}`,
  wholeScreen: true,
  steps: (page) => openExtremes(page, which),
});

const groupScenes: Scene[] = GROUPS.flatMap((group) =>
  [undefined, ...PARTS].map((part) => ({
    name: `groups-${group}-${part === undefined ? 'whole' : `part-${part}`}`,
    wholeScreen: true,
    steps: (page: Page) => openGroup(page, group, part),
  })),
);

compareScenes('e2', [
  home,
  more,
  ...buttonStates,
  ...[home, more, ...buttonStates].map((scene) => ({
    ...scene,
    name: `red-${scene.name}`,
    redLight: true,
  })),
  groupsAll(0),
  groupsAll(1),
  ...groupScenes,
  { name: 'sheet-source', steps: openSource },
  { name: 'sheet-song-types', wholeScreen: true, steps: openSongTypes },
  {
    name: 'song-playing',
    steps: async (page) => {
      await openGroup(page, 'sapo');
      await page.click('#tela-grupos [data-ouvir-grupo] button');
      await page.locator('#tela-grupos [data-ouvir-grupo] .tocando').waitFor();
    },
  },
  {
    name: 'sheet-song-playing',
    steps: async (page) => {
      await openSongTypes(page);
      await page.click('#folha [data-exemplo="0"]');
      await page.locator('#folha .tocando').waitFor();
    },
  },
  {
    name: 'no-webgl-all',
    webgl: false,
    wholeScreen: true,
    steps: (page) => openExtremes(page, 1, 'parado'),
  },
  {
    name: 'no-webgl-group',
    webgl: false,
    wholeScreen: true,
    steps: (page) => openGroup(page, 'sapo', 0, 'parado'),
  },
  {
    name: 'groups-data-failed',
    steps: async (page) => {
      await page.route(/\/dados\/grupos\.json/, (route) => route.abort());
      await page.click('[data-grupos]');
      await page.locator('#recado:not([hidden])').waitFor();
    },
  },
  { ...home, name: 'home-other-sizes', sizes: OTHER_SIZES },
  { ...groupsAll(0), name: 'groups-all-other-sizes', sizes: OTHER_SIZES },
  { ...home, name: 'motion-home', motion: true },
  { name: 'motion-screen-change', motion: true, steps: (page) => openGroups(page) },
  { name: 'motion-sheet', motion: true, steps: openSource },
]);
