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

/**
 * Runs the action and waits for its message, which then stays: on a loaded computer the 4.2 s of
 * both apps could end before the picture is taken.
 */
async function showToast(page: Page, action: () => Promise<unknown>) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      // recado() of app.js and useToast ask for exactly this time to hide the message.
      ms === 4200 ? 0 : wait(handler, ms, ...rest)) as typeof window.setTimeout;
  });
  await action();
  await page.locator('#recado.mostra').waitFor();
}

/** Scrolls the page, leaves by a tab and comes back with "back". */
async function returnScrolled(page: Page) {
  await openGroups(page);
  await page
    .locator('#tela-grupos')
    .evaluate((screen) => screen.scrollTo({ top: 1500, behavior: 'instant' }));
  await page.locator('body[data-rolou]').waitFor();
  await page.click('nav [data-tela=perto]');
  await page.locator('body[data-tela=perto]:not([data-rolou])').waitFor();
  await page.goBack();
  await stage(page, 'trio');
  await page.waitForFunction(() => document.querySelector('#tela-grupos')?.scrollTop === 1500);
}

const home: Scene = { name: 'home', steps: async () => undefined };

const more: Scene = {
  name: 'home-more',
  steps: async (page) => {
    await showToast(page, () => page.click('#mais'));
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
  { name: 'groups-back-scrolled', steps: returnScrolled },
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
      await showToast(page, () => page.click('[data-grupos]'));
    },
  },
  { ...home, name: 'home-other-sizes', sizes: OTHER_SIZES },
  { ...groupsAll(0), name: 'groups-all-other-sizes', sizes: OTHER_SIZES },
  { ...home, name: 'motion-home', motion: true },
  { name: 'motion-screen-change', motion: true, steps: (page) => openGroups(page) },
  { name: 'motion-sheet', motion: true, steps: openSource },
]);
