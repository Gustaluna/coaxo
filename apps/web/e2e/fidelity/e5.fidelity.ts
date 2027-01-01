// E5: "Aqui", "Por país", the message of the place, and the place in the species and group pages,
// beside the current app. The place is chosen in its sheet on both sides. Tapping "Guardar tudo
// daqui" is not compared (provisional until E6), nor the first screen with the model ready (E8).

import { type Page, test } from '@playwright/test';
import {
  GATHERED_MS,
  gatherLonger,
  LAUNCH_OPTIONS,
  openAll,
  openNearby,
  openSpecies,
  scrollTo,
  search,
  showEverything,
} from './gathered.ts';
import { compareScenes, type Scene, type Size } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

const HONOLULU = { latitude: 21.3, longitude: -157.85 };
const NUUK = { latitude: 64.17, longitude: -51.73 };

const sheetClosed = (page: Page) => page.locator('#folha').waitFor({ state: 'hidden' });

/** The message of both apps leaves by itself after 4.2 s. */
async function messageGone(page: Page) {
  await page.locator('#recado.mostra').waitFor();
  await page.locator('#recado.mostra').waitFor({ state: 'detached' });
}

/** Makes the next message stay, so that it is in the picture. */
async function holdMessage(page: Page) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      // recado() of app.js and useToast ask for exactly this time to hide the message.
      ms === 4200 ? 0 : wait(handler, ms, ...rest)) as typeof window.setTimeout;
  });
}

/**
 * Opens the sheet of the place and taps the first city found; does not wait for the message. The
 * tap is sent without moving the mouse: where it would stay, cards come under it, and on a wide
 * screen their ":hover" grows the photo at a time that changes from run to run.
 */
async function tapCity(page: Page, city: string) {
  await page.click('#abrir-lugar');
  await page.fill('#busca-cidade', city);
  await page.locator('#cidades button >> nth=0').dispatchEvent('click');
  await sheetClosed(page);
}

async function choosePlace(page: Page, city = 'Recife') {
  await tapCity(page, city);
  await messageGone(page);
}

async function choosePosition(page: Page, position: { latitude: number; longitude: number }) {
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(position);
  await page.click('#abrir-lugar');
  await page.click('[data-gps]');
  await messageGone(page);
}

// Longer than the window of 1 s in which the requests to iNaturalist are gathered.
const BATCH_MS = 1500;

/**
 * The cards are there, with their photos and play buttons. The list is long: scrolled without a
 * stop, as showEverything does, where one gathered request ends and the next begins changes from
 * run to run. Here each step waits for its own request to leave.
 */
async function cardsShown(page: Page) {
  // Out of the way of the cards, which scroll under it.
  await page.mouse.move(0, 0);
  const height = await page.locator('#tela-perto').evaluate((screen) => screen.scrollHeight);
  for (let top = 0; top <= height; top += 600) {
    await scrollTo(page, '#tela-perto', top);
    await page.waitForTimeout(BATCH_MS);
  }
  await scrollTo(page, '#tela-perto', 0);
  await page.waitForTimeout(GATHERED_MS);
}

/**
 * "Aqui" of a city, chosen with the model ready. As in E4, fotos.json is asked for first, by a
 * search: otherwise the cards race for it, and the order of their numbers in the request changes.
 */
async function openHere(page: Page, city = 'Recife') {
  await search(page, 'callimedusa atelopoides');
  await page.click('[data-filtro=aqui]');
  await choosePlace(page, city);
  await page.locator('#perto .bicho >> nth=0').waitFor();
  await page.waitForTimeout(BATCH_MS);
}

async function chooseGroup(page: Page, group: string) {
  await page.click(`[data-grupo="${group}"]`);
  await page.locator(`[data-grupo="${group}"][aria-pressed=true]`).waitFor();
  await page.mouse.move(0, 0);
}

const ready = (scene: Scene): Scene => ({ ...scene, model: 'ready' });

const here = (name: string, city: string): Scene => ({
  name: `here-${name}`,
  wholeScreen: true,
  steps: async (page) => {
    await openHere(page, city);
    await cardsShown(page);
  },
});

const hereRecife = here('recife', 'Recife');

const filtered = ['Perereca', 'Rã', 'Sapo', 'faltam'].map(
  (group): Scene => ({
    name: `here-filter-${group === 'Rã' ? 'ra' : group.toLowerCase()}`,
    wholeScreen: true,
    steps: async (page) => {
      await openHere(page);
      await chooseGroup(page, group);
      await cardsShown(page);
    },
  }),
);

const toads = (name: string, position: typeof HONOLULU): Scene => ({
  name: `here-toads-${name}`,
  wholeScreen: true,
  steps: async (page) => {
    await openNearby(page);
    await choosePosition(page, position);
    await page.locator('[data-grupo="Sapo"]').waitFor();
    await chooseGroup(page, 'Sapo');
    await cardsShown(page);
  },
});

const states: Scene[] = (['focus', 'hover'] as const).flatMap((state) =>
  Object.entries({
    card: '#perto .foto-bicho >> nth=1',
    listen: '#perto .bola >> nth=0',
    filter: '[data-grupo=Sapo]',
    keep: '#guardar-fotos',
  }).map(([name, selector]) => ({
    name: `${state}-${name}`,
    steps: async (page: Page) => {
      await openHere(page);
      await page.locator('#perto .bola >> nth=0').waitFor();
      await page.waitForTimeout(GATHERED_MS);
      await page[state](selector);
    },
  })),
);

/** The page of a species with Recife chosen, to its end. */
const species = (name: string, sci: string): Scene => ({
  name: `species-${name}`,
  wholeScreen: true,
  steps: async (page) => {
    await openNearby(page);
    await choosePlace(page);
    await openSpecies(page, sci);
    await showEverything(page);
  },
});

async function openGroup(page: Page, group: string, state = 'pronto') {
  await page.click('nav [data-tela=ouvir]');
  await page.click('[data-grupos]');
  await page.locator(`#tela-grupos [data-palco=trio].${state}`).waitFor({ timeout: 90_000 });
  await page.click(`[data-aba-grupo=${group}]`);
  await page.locator(`#tela-grupos [data-palco=um].${state}`).waitFor({ timeout: 90_000 });
  await page.locator('#tela-grupos [data-ouvir-grupo]:not([hidden]) button').waitFor();
}

const groupPage = (group: string): Scene => ({
  name: `group-${group}`,
  wholeScreen: true,
  steps: async (page) => {
    await openNearby(page);
    await choosePlace(page);
    await openGroup(page, group);
    await showEverything(page, '#tela-grupos');
    await page.waitForTimeout(GATHERED_MS);
  },
});

const readyScenes: Scene[] = [
  hereRecife,
  here('manaus', 'Manaus'),
  here('lisboa', 'Lisboa'),
  ...filtered,
  toads('honolulu', HONOLULU),
  toads('nuuk', NUUK),
  ...states,
  {
    // From "Por perto": the first screen with the model ready is of E8.
    name: 'message-ready',
    steps: async (page) => {
      await openNearby(page);
      await holdMessage(page);
      await tapCity(page, 'Recife');
      await page.locator('#recado.mostra').waitFor();
      await page.locator('#perto .bicho >> nth=0').waitFor();
      await page.waitForTimeout(GATHERED_MS);
    },
  },
  {
    // No message, and the list goes back to the invitation.
    name: 'place-removed',
    steps: async (page) => {
      await openHere(page);
      await page.waitForTimeout(GATHERED_MS);
      await page.click('#abrir-lugar');
      await page.click('[data-sem-lugar]');
      await sheetClosed(page);
      await page.locator('#perto [data-abrir-lugar]').waitFor();
    },
  },
  {
    name: 'card-song-playing',
    steps: async (page) => {
      await openHere(page);
      await page.waitForTimeout(GATHERED_MS);
      await page.click('#perto .bola >> nth=0');
      await page.locator('#perto .bola.tocando').waitFor();
    },
  },
  {
    name: 'place-changed-on-all',
    steps: async (page) => {
      await openAll(page);
      await scrollTo(page, '#tela-perto', 2500);
      await page.waitForTimeout(GATHERED_MS);
      await choosePlace(page);
      await page.waitForTimeout(GATHERED_MS);
    },
  },
  {
    name: 'place-changed-on-search',
    steps: async (page) => {
      await search(page, 'boana');
      await choosePlace(page);
      await page.waitForTimeout(GATHERED_MS);
    },
  },
  {
    name: 'place-changed-on-species',
    steps: async (page) => {
      await openHere(page);
      await page.waitForTimeout(GATHERED_MS);
      await page.click('#perto .foto-bicho >> nth=0');
      await page.locator('#tela-especie:not([hidden]) .bloco >> nth=0').waitFor();
      await page.waitForTimeout(GATHERED_MS);
      await choosePlace(page, 'Manaus');
      await page.click('#tela-especie [data-voltar]');
      await page.locator('#tela-perto:not([hidden])').waitFor();
    },
  },
  species('expected', 'Boana faber'),
  species('rare', 'Rhinella marina'),
  species('far', 'Pipa pipa'),
  species('outside', 'Bufo bufo'),
  species('photo-only', 'Scinax pachycrus'),
  {
    name: 'map-world-you',
    steps: async (page) => {
      await openNearby(page);
      await choosePlace(page);
      await openSpecies(page, 'Rhinella marina');
      await page.locator('#tela-especie [data-mundo]').scrollIntoViewIfNeeded();
      await page.click('#tela-especie [data-mundo]');
      await page.waitForTimeout(1500);
    },
  },
  groupPage('sapo'),
  groupPage('ra'),
  groupPage('perereca'),
  { ...hereRecife, name: 'here-other-sizes', wholeScreen: false, sizes: OTHER_SIZES },
  { ...hereRecife, name: 'here-red', redLight: true, wholeScreen: false },
  { ...hereRecife, name: 'here-offline', offline: true, wholeScreen: false },
  {
    name: 'here-motion',
    motion: true,
    steps: async (page) => {
      await openNearby(page);
      // The frog of the first screen opens its eyes when the current app is ready: that screen
      // with the model ready is of E8. Only what moves from "Por perto" on is counted.
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        (
          window as unknown as { fidelityAnimations: Map<string, number> }
        ).fidelityAnimations.clear();
      });
      await choosePlace(page);
      await page.locator('#perto .bicho >> nth=0').waitFor();
      await cardsShown(page);
    },
  },
];

/** "Por país", with the photos of the first list already asked for. */
async function openCountries(page: Page, city?: string) {
  await openNearby(page);
  if (city) {
    await choosePlace(page, city);
  }
  await page.click('[data-filtro=pais]');
  await page.locator('#especies .linha >> nth=0').waitFor();
  // Otherwise the current app still asks for the photos of the list that was left.
  await page.waitForTimeout(GATHERED_MS);
}

const country = (name: string, code: string): Scene => ({
  name: `country-${name}`,
  steps: async (page) => {
    await openCountries(page);
    await page.selectOption('#pais', code);
    await page.waitForFunction(
      (code) => localStorage.getItem('coaxo-pais') === JSON.stringify(code),
      code,
    );
    await page.waitForTimeout(GATHERED_MS);
  },
});

const loadingScenes: Scene[] = [
  {
    // As the current app: the invitation stays until the model is ready.
    name: 'loading-place-on-nearby',
    steps: async (page) => {
      await openNearby(page);
      await choosePlace(page);
    },
  },
  {
    name: 'loading-preparing',
    steps: async (page) => {
      await openNearby(page);
      await choosePlace(page);
      await page.click('nav [data-tela=ouvir]');
      await page.click('nav [data-tela=perto]');
      await page.getByText('Preparando a lista da sua região…').waitFor();
    },
  },
  {
    name: 'loading-species',
    wholeScreen: true,
    steps: async (page) => {
      await openNearby(page);
      await choosePlace(page);
      await openSpecies(page, 'Boana faber');
      await showEverything(page);
    },
  },
  {
    name: 'loading-group',
    wholeScreen: true,
    steps: async (page) => {
      await gatherLonger(page);
      await choosePlace(page);
      await openGroup(page, 'sapo');
      await showEverything(page, '#tela-grupos');
    },
  },
  { name: 'country-brazil', steps: (page) => openCountries(page) },
  country('portugal', 'PT'),
  country('monaco', 'MC'),
  { name: 'country-of-the-place', steps: (page) => openCountries(page, 'Bogot') },
  {
    name: 'country-search-cleared',
    steps: async (page) => {
      await openCountries(page);
      await page.fill('#busca', 'cururu');
      await page.getByText(/encontradas/).waitFor();
      await page.waitForTimeout(GATHERED_MS);
      await page.fill('#busca', '');
      await page.getByText(/anuros registrados/).waitFor();
      await page.waitForTimeout(GATHERED_MS);
    },
  },
  {
    name: 'country-focus',
    steps: async (page) => {
      await openCountries(page);
      await page.focus('#pais');
    },
  },
  {
    name: 'country-scrolled',
    steps: async (page) => {
      await openCountries(page);
      await scrollTo(page, '#tela-perto', 2500);
      await page.waitForTimeout(GATHERED_MS);
    },
  },
];

compareScenes('e5', [...readyScenes.map(ready), ...loadingScenes]);
