// E3: the place at the top, its sheet, "Ajustes" and the two lists of credits, beside the current
// app.

import { type Browser, expect, type Page, test } from '@playwright/test';
import { APP_VERSION } from '../../src/lib/app-version.ts';
import { type Conditions, openApp, type Size } from './conditions.ts';
import { compareScenes, currentAddress, newAddress, type Scene } from './harness.ts';

const OTHER_SIZES: Size[] = [
  { width: 320, height: 568 },
  { width: 700, height: 900 },
  { width: 844, height: 390 },
];

// The longest name of a Brazilian city in dados/cidades.json that does not fit the button.
const LONG_NAME = 'Nossa Senhora do Socorro';
const RECIFE = { latitude: -8.05, longitude: -34.9 };

const SENSITIVITIES = ['baixa', 'normal', 'alta'];
const FOLDS = {
  percentage: 'A porcentagem e as bolinhas',
  count: 'Quantas espécies o app reconhece',
  sources: 'De onde vem tudo isto',
};
const LISTS = [
  { name: 'songs', button: '[data-quem-gravou]', file: /\/modelo\/CREDITOS-cantos\.txt/ },
  { name: 'photos', button: '[data-quem-fotografou]', file: /\/dados\/miniaturas\.json/ },
];

// GrowingList and encher() bring one more batch while the end of the list is this close.
const AHEAD_PX = 2400;
// Chosen value: a few batches down.
const SCROLLED_PX = 5000;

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

const sheetClosed = (page: Page) => page.locator('#folha').waitFor({ state: 'hidden' });

/** Searches a city in the sheet of the place and waits for the answer. */
async function searchCity(page: Page, text: string) {
  await page.fill('#busca-cidade', text);
  await page.locator('#cidades > *').first().waitFor();
}

/** Chooses a place as a person does, and waits for the message to leave by itself. */
async function choosePlace(page: Page, name = 'Recife') {
  await page.click('#abrir-lugar');
  await searchCity(page, name);
  await page.click('#cidades button >> nth=0');
  await sheetClosed(page);
  await page.locator('#recado.mostra').waitFor();
  await page.locator('#recado.mostra').waitFor({ state: 'detached' });
}

async function openPlace(page: Page) {
  await page.click('#abrir-lugar');
  await page.locator('#busca-cidade').waitFor();
}

async function openSettings(page: Page) {
  await page.click('#abrir-ajustes');
  await page.locator('#opcao-vermelha').waitFor();
  await addImportButton(page);
}

/**
 * "Importar um álbum", which the current app does not have: it gets the same button at the same
 * place, before anything is tapped, so that the rest of the sheet and its scroll are still compared.
 */
async function addImportButton(page: Page) {
  await page.evaluate(() => {
    const exported = document.querySelector('#folha [data-exportar]');
    if (exported && !document.querySelector('#folha [data-importar]')) {
      const imported = exported.cloneNode() as HTMLElement;
      imported.removeAttribute('data-exportar');
      imported.setAttribute('data-importar', '');
      imported.textContent = 'Importar um álbum';
      exported.after(imported);
    }
  });
}

/**
 * The number of the version is a difference allowed, so both sides get the same line. The true one
 * of the new app has its own test below.
 */
async function hideVersion(page: Page) {
  // Again: some scenes open the sheet by other ways than openSettings().
  await addImportButton(page);
  await page.evaluate(() => {
    const line = [...document.querySelectorAll('#folha p')].find((p) =>
      p.textContent?.startsWith('Versão '),
    );
    if (!line) {
      throw new Error('no line of the version');
    }
    line.textContent = 'Versão (a mesma dos dois lados)';
  });
}

const openFold = (page: Page, title: string) =>
  page.locator('#folha summary', { hasText: title }).click();

/**
 * Waits until the list stops growing: its end is out of reach. The batch comes with a frame after
 * the sheet is drawn, and the quiet time of "settle" may end before it, on either app.
 */
const listGrown = (page: Page) =>
  page.waitForFunction((ahead) => {
    const list = document.querySelector('#folha .creditos');
    const end = list?.querySelector('li.fim');
    if (!list?.querySelector('li')) {
      return false;
    }
    return !end || end.getBoundingClientRect().top - list.getBoundingClientRect().bottom > ahead;
  }, AHEAD_PX);

async function openList(page: Page, button: string) {
  await openSettings(page);
  await openFold(page, FOLDS.sources);
  await page.click(button);
  await listGrown(page);
}

async function openInstall(page: Page) {
  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => undefined,
    });
    dispatchEvent(offer);
  });
  await openSettings(page);
  await page.locator('[data-instalar]').waitFor();
  await hideVersion(page);
}

/** Turns "Luz vermelha" on by its own option and closes the sheet. */
async function turnRedLight(page: Page) {
  await openSettings(page);
  await page.check('#opcao-vermelha');
  await page.click('#folha [data-fechar]');
  await sheetClosed(page);
}

async function gpsAccepted(page: Page) {
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(RECIFE);
  await openPlace(page);
  await showToast(page, () => page.click('[data-gps]'));
  await sheetClosed(page);
}

async function gpsRefused(page: Page) {
  await openPlace(page);
  await showToast(page, () => page.click('[data-gps]'));
  await page.locator('[data-gps]:enabled').waitFor();
}

const settingsScene = (name: string, prepare: (page: Page) => Promise<unknown>): Scene => ({
  name,
  wholeScreen: true,
  steps: async (page) => {
    await openSettings(page);
    await prepare(page);
    await hideVersion(page);
    // How far a tap scrolls to reach its target varies with the load: every scene starts at the
    // top.
    await page
      .locator('#folha')
      .evaluate((sheet) => sheet.scrollTo({ top: 0, behavior: 'instant' }));
  },
});

/** The ring only shows on a focus from the keyboard: goes away with Tab and comes back. */
async function focusByKeyboard(page: Page, selector: string) {
  await page.focus(selector);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator(`${selector}:focus-visible`)).toHaveCount(1);
}

const headerStates = (
  name: string,
  prepare: (page: Page) => Promise<unknown>,
  selectors: Record<string, string>,
): Scene[] =>
  Object.entries(selectors).flatMap(([button, selector]) => [
    {
      name: `${name}-focus-${button}`,
      steps: async (page: Page) => {
        await prepare(page);
        await focusByKeyboard(page, selector);
      },
    },
    {
      name: `${name}-hover-${button}`,
      steps: async (page: Page) => {
        await prepare(page);
        await page.hover(selector);
      },
    },
  ]);

const HEADER = { place: '#abrir-lugar', settings: '#abrir-ajustes' };

const headerScenes: Scene[] = [
  { name: 'header-no-place', steps: async () => undefined },
  { name: 'header-place', steps: (page) => choosePlace(page) },
  { name: 'header-long-name', steps: (page) => choosePlace(page, LONG_NAME) },
  ...headerStates('header-place', (page) => choosePlace(page), HEADER),
  ...headerStates('header-long-name', (page) => choosePlace(page, LONG_NAME), HEADER),
];

const placeScenes: Scene[] = [
  { name: 'place-sheet', steps: openPlace },
  {
    name: 'place-sheet-saved',
    steps: async (page) => {
      await choosePlace(page);
      await openPlace(page);
    },
  },
  {
    name: 'place-sheet-cities',
    wholeScreen: true,
    steps: async (page) => {
      await openPlace(page);
      await searchCity(page, 'sao');
    },
  },
  {
    name: 'place-sheet-nothing-found',
    steps: async (page) => {
      await openPlace(page);
      await searchCity(page, 'xyzw');
    },
  },
  {
    name: 'place-sheet-erased',
    steps: async (page) => {
      await openPlace(page);
      await searchCity(page, 'reci');
      await page.fill('#busca-cidade', '');
      await page.locator('#cidades > *').first().waitFor({ state: 'detached' });
    },
  },
  {
    name: 'place-chosen',
    steps: async (page) => {
      await openPlace(page);
      await searchCity(page, 'Recife');
      await showToast(page, () => page.click('#cidades button >> nth=0'));
      await sheetClosed(page);
    },
  },
  {
    name: 'place-removed',
    steps: async (page) => {
      await choosePlace(page);
      await openPlace(page);
      await showToast(page, () => page.click('[data-sem-lugar]'));
      await sheetClosed(page);
    },
  },
  { name: 'place-gps-accepted', steps: gpsAccepted },
  { name: 'place-gps-refused', steps: gpsRefused },
];

const settingsScenes: Scene[] = [
  settingsScene('settings', async () => undefined),
  ...SENSITIVITIES.map((value) =>
    settingsScene(`settings-sensitivity-${value}`, async (page) => {
      // Normal is the one already chosen: goes away and comes back.
      if (value === 'normal') {
        await page.click('#folha [data-sens=alta]');
      }
      await page.click(`#folha [data-sens=${value}]`);
      await page.locator(`#folha [data-sens=${value}][aria-pressed=true]`).waitFor();
    }),
  ),
  settingsScene('settings-without-testing', (page) => page.uncheck('#opcao-teste')),
  ...Object.entries(FOLDS).map(([name, title]) =>
    settingsScene(`settings-fold-${name}`, (page) => openFold(page, title)),
  ),
  settingsScene('settings-all-folds', async (page) => {
    for (const title of Object.values(FOLDS)) {
      await openFold(page, title);
    }
  }),
  { name: 'settings-install', wholeScreen: true, steps: openInstall },
  {
    // The sheet scrolls, so Tab also stops on it: on a phone its corners change with the ring.
    name: 'settings-focus-sheet',
    steps: async (page) => {
      await openSettings(page);
      await openFold(page, FOLDS.sources);
      await expect(async () => {
        await page.keyboard.press('Tab');
        await expect(page.locator('#folha')).toBeFocused({ timeout: 100 });
      }).toPass();
      await hideVersion(page);
    },
  },
];

const listScenes: Scene[] = LISTS.flatMap(({ name, button, file }) => [
  { name: `credits-${name}`, steps: (page: Page) => openList(page, button) },
  {
    // The sheet is closed before the file arrives: the list opens it again.
    name: `credits-${name}-late`,
    steps: async (page: Page) => {
      const held = Promise.withResolvers<void>();
      await page.route(file, async (route) => {
        await held.promise;
        await route.fallback();
      });
      await openSettings(page);
      await openFold(page, FOLDS.sources);
      await page.click(button);
      await page.keyboard.press('Escape');
      await sheetClosed(page);
      held.resolve();
      await listGrown(page);
    },
  },
  {
    name: `credits-${name}-scrolled`,
    steps: async (page: Page) => {
      await openList(page, button);
      await page.locator('#folha .creditos').evaluate((list, top) => {
        list.scrollTop = top;
      }, SCROLLED_PX);
      await listGrown(page);
    },
  },
  {
    name: `credits-${name}-failed`,
    steps: async (page: Page) => {
      await page.route(file, (route) => route.abort());
      await openSettings(page);
      await openFold(page, FOLDS.sources);
      await showToast(page, () => page.click(button));
      await hideVersion(page);
    },
  },
]);

const redScenes: Scene[] = [
  {
    name: 'red-header',
    steps: async (page) => {
      await choosePlace(page);
      await turnRedLight(page);
    },
  },
  {
    name: 'red-place-sheet',
    steps: async (page) => {
      await turnRedLight(page);
      await openPlace(page);
      await searchCity(page, 'reci');
    },
  },
  settingsScene('red-settings', async (page) => {
    await page.check('#opcao-vermelha');
    await openFold(page, FOLDS.percentage);
  }),
];

const otherSizeScenes: Scene[] = [
  {
    name: 'other-sizes-header',
    sizes: OTHER_SIZES,
    steps: (page) => choosePlace(page, LONG_NAME),
  },
  {
    name: 'other-sizes-place-sheet',
    sizes: OTHER_SIZES,
    wholeScreen: true,
    steps: async (page) => {
      await choosePlace(page);
      await openPlace(page);
      await searchCity(page, 'sao');
    },
  },
  {
    ...settingsScene('other-sizes-settings', (page) => openFold(page, FOLDS.percentage)),
    sizes: OTHER_SIZES,
  },
  ...LISTS.map(({ name, button }) => ({
    name: `other-sizes-credits-${name}`,
    sizes: OTHER_SIZES,
    steps: (page: Page) => openList(page, button),
  })),
];

compareScenes('e3', [
  ...headerScenes,
  ...placeScenes,
  ...settingsScenes,
  ...listScenes,
  ...redScenes,
  ...otherSizeScenes,
]);

const PHONE: Omit<Conditions, 'model'> = {
  size: { width: 390, height: 844 },
  motion: false,
  redLight: false,
  webgl: true,
  offline: false,
};

test('e3: the new app shows its own version', async ({ browser }) => {
  const app = await openApp(browser, newAddress, { ...PHONE, model: 'loading' });
  await openSettings(app.page);
  await expect(app.page.locator('#folha p', { hasText: 'Versão' })).toHaveText(
    `Versão ${APP_VERSION}`,
  );
  await app.context.close();
});

/** The text of the fold of the count, once it is filled. */
async function countText(page: Page): Promise<string> {
  await openSettings(page);
  await openFold(page, FOLDS.count);
  await expect(page.locator('#quantas .explica p')).toHaveCount(3);
  const text = await page.locator('#quantas .explica').innerText();
  await page.click('#folha [data-fechar]');
  await sheetClosed(page);
  return text;
}

/** The current app counts once its model opens; the new one, until E8, gets the mark by hand. */
async function openCounting(browser: Browser, url: string): Promise<Page> {
  const model = url === currentAddress ? 'ready' : 'loading';
  const { page } = await openApp(browser, url, { ...PHONE, model });
  await page.evaluate(() => {
    document.body.dataset.pronto ??= '1';
  });
  return page;
}

test('e3: the count of species is the one of the current app', async ({ browser }) => {
  const [current, next] = await Promise.all([
    openCounting(browser, currentAddress),
    openCounting(browser, newAddress),
  ]);
  expect(await countText(next), 'with no place').toBe(await countText(current));

  for (const page of [current, next]) {
    await choosePlace(page, 'Bogotá');
  }
  const withPlace = await countText(current);
  expect(withPlace).toContain('Colômbia');
  expect(await countText(next), 'with a place in Colombia').toBe(withPlace);

  await Promise.all([current.context().close(), next.context().close()]);
});
