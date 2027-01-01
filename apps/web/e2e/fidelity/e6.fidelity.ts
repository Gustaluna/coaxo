// E6: "Guardar tudo daqui para usar sem internet" beside the current app: before, while it keeps,
// at the end and when it fails, with focus and with the mouse. The service workers are blocked
// here: the button and the requests are compared, not the caches.

import { type Page, type Route, test } from '@playwright/test';
import { GATHERED_MS, LAUNCH_OPTIONS, search } from './gathered.ts';
import { compareScenes, type Scene } from './harness.ts';

test.use({ launchOptions: LAUNCH_OPTIONS });

const ASK = 'Guardar tudo daqui para usar sem internet';
const KEPT = 'Guardado para usar sem internet';
const FAILED = 'Não consegui guardar agora';

const button = (page: Page) => page.locator('#guardar-fotos');

const says = (page: Page, text: string | RegExp) =>
  button(page).filter({ hasText: text }).waitFor({ timeout: 120_000 });

/** "Aqui" of Recife with the button on the screen, as openHere of E5. */
async function openHere(page: Page) {
  // fotos.json first: otherwise the cards race for it and the order of the requests changes.
  await search(page, 'callimedusa atelopoides');
  await page.click('[data-filtro=aqui]');
  await page.click('#abrir-lugar');
  await page.fill('#busca-cidade', 'Recife');
  // Without moving the mouse: cards would come under it.
  await page.locator('#cidades button >> nth=0').dispatchEvent('click');
  await page.locator('#perto .bicho >> nth=0').waitFor();
  await page.locator('#recado.mostra').waitFor();
  await page.locator('#recado.mostra').waitFor({ state: 'detached' });
  await button(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(GATHERED_MS);
  await says(page, ASK);
}

/** Taps without moving the mouse. */
const tap = (page: Page) => button(page).dispatchEvent('click');

type Answer = (route: Route) => unknown;

const never = (): Answer => () => undefined;

/** Lets the first requests through and holds the others, so that the text stops at one step. */
const holdAfter = (first: number) => (): Answer => {
  let seen = 0;
  return (route) => {
    seen += 1;
    // fallback() and not continue(): the route of the harness still answers.
    return seen > first ? undefined : route.fallback();
  };
};

// answer is made anew on each side: the two apps run at once and must not share a count.
const during = (name: string, address: string, answer: () => Answer, text: RegExp) => ({
  name: `keep-during-${name}`,
  steps: async (page: Page) => {
    await openHere(page);
    await page.route(address, answer());
    await tap(page);
    await says(page, text);
    await page.waitForTimeout(GATHERED_MS);
  },
});

const end = async (page: Page) => {
  await openHere(page);
  await tap(page);
  await says(page, KEPT);
  await page.waitForTimeout(GATHERED_MS);
};

const failure = async (page: Page) => {
  await openHere(page);
  await page.route('**/modelo/olho.onnx*', (route) => route.abort());
  await tap(page);
  await says(page, FAILED);
};

const states = Object.entries({ before: openHere, end, failure }).flatMap(([name, steps]) =>
  (['focus', 'hover'] as const).map((state) => ({
    name: `keep-${name}-${state}`,
    steps: async (page: Page) => {
      await steps(page);
      await page[state]('#guardar-fotos');
    },
  })),
);

const scenes: Scene[] = [
  { name: 'keep-before', steps: openHere },
  // The model of the photos has not arrived: the button is off, with the same text.
  during('model', '**/modelo/olho.onnx*', never, /^Guardar tudo/),
  // Two groups of six songs arrive.
  during('songs', '**/cantos/*.mp3', holdAfter(12), /^Guardando: [1-3]\d%$/),
  during('photos', 'https://inaturalist-open-data.s3.amazonaws.com/**', never, /^Guardando: 40%$/),
  {
    name: 'keep-during-hover',
    steps: async (page) => {
      await during('model', '**/modelo/olho.onnx*', never, /^Guardar tudo/).steps(page);
      await page.hover('#guardar-fotos');
    },
  },
  { name: 'keep-end', steps: end },
  { name: 'keep-failure', steps: failure },
  ...states,
];

compareScenes(
  'e6',
  scenes.map((scene) => ({ ...scene, model: 'ready' })),
);
