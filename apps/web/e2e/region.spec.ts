// The model of the place and the count of the place (part P1 of E5).

import { expect, type Page, test } from '@playwright/test';
import { openLegacyPlaceModel } from '../tests/model/legacy-place-model';
import { fakeAnswer } from './fake-internet';

const PLACE_MODEL = '**/modelo/lugar.onnx*';
// "Recife, PE" of the city search is at -34.88, not at the -34.9 of the table of the spec (which
// gives 53 and 13): the count here is the one of that point.
const IN_RECIFE = 'Em Recife, PE, em dezembro: 52 espécies esperadas e 14 incomuns.';
const PREPARING = 'Preparando a lista da sua região…';

const count = (page: Page) => page.locator('#conta');
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const ready = (page: Page) => page.locator('body[data-place-ready]').waitFor();

async function choosePlace(page: Page, city: string): Promise<void> {
  await page.locator('#abrir-lugar').click();
  // The search looks at the name of the city only.
  await page.locator('#busca-cidade').fill(city.split(',')[0] as string);
  await page.locator('#cidades button', { hasText: city }).first().click();
}

/** Holds lugar.onnx until the returned function is called. */
async function holdModel(page: Page): Promise<() => void> {
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route(PLACE_MODEL, async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

/** Waits until React answers, as openApp does in fidelity/conditions.ts. */
async function openApp(page: Page): Promise<void> {
  await page.goto('/coaxo/');
  await page.waitForFunction(() => {
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
}

let errors: string[];
let outside: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  outside = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    outside.push(route.request().url());
    return fakeAnswer(route);
  });
  // The week 48 of the numbers above.
  await page.clock.setFixedTime(new Date('2026-12-31T21:00:00-03:00'));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('the model in the worker gives the chances of the real one, without leaving the app', async ({
  page,
}) => {
  // Notes what the worker answers.
  await page.addInitScript(() => {
    const answers: unknown[] = [];
    Object.assign(window, { workerAnswers: answers });
    const Original = window.Worker;
    window.Worker = class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => answers.push(data));
      }
    };
  });
  await openApp(page);
  await ready(page);
  await choosePlace(page, 'Recife, PE');
  await tab(page, 'Por perto').click();
  await expect(count(page)).toHaveText(IN_RECIFE);

  const chances = await page.evaluate(() => {
    const { workerAnswers } = window as unknown as { workerAnswers: { value?: unknown }[] };
    return workerAnswers.map((answer) => answer.value).filter(Array.isArray)[0];
  });
  const place = await page.evaluate(() => JSON.parse(localStorage.getItem('coaxo-lugar') ?? ''));
  const expected = await openLegacyPlaceModel((chances as unknown[]).length);
  expect(chances).toEqual(await expected({ lat: place.lat, lon: place.lon, week: 48 }));
  expect(outside).toEqual([]);
});

test('a place chosen on "Por perto" makes the list again', async ({ page }) => {
  await openApp(page);
  await ready(page);
  await tab(page, 'Por perto').click();
  await expect(page.locator('#perto .vazio')).toContainText('Diga onde você está');
  await page.getByRole('button', { name: 'Escolher lugar' }).last().click();
  await page.locator('#busca-cidade').fill('recife');
  await page.locator('#cidades button', { hasText: 'Recife, PE' }).click();
  await expect(count(page)).toHaveText(IN_RECIFE);
  await expect(page.locator('#perto .bicho')).toHaveCount(66);
  await expect(page.locator('#guardar-fotos')).toBeVisible();

  await choosePlace(page, 'Manaus, AM');
  await expect(count(page)).toContainText('Em Manaus, AM');
});

test('a place chosen on a species leaves the old list until the tab', async ({ page }) => {
  await openApp(page);
  await ready(page);
  await tab(page, 'Por perto').click();
  await choosePlace(page, 'Recife, PE');
  await expect(count(page)).toHaveText(IN_RECIFE);

  await page.locator('#perto [data-sci]').first().click();
  await expect(page.locator('#tela-especie')).toBeVisible();
  await choosePlace(page, 'Manaus, AM');
  // Nothing marks the end of a count that changes nothing on screen.
  await page.waitForTimeout(1000);
  await page.goBack();
  await expect(count(page)).toHaveText(IN_RECIFE);

  await tab(page, 'Por perto').click();
  await expect(count(page)).toHaveText(IN_RECIFE);
  await tab(page, 'Descobrir').click();
  await tab(page, 'Por perto').click();
  await expect(count(page)).toContainText('Em Manaus, AM');
});

test('two places in a row leave the count of the second', async ({ page }) => {
  await openApp(page);
  await ready(page);
  await tab(page, 'Por perto').click();
  await choosePlace(page, 'Manaus, AM');
  await choosePlace(page, 'Recife, PE');
  await expect(count(page)).toHaveText(IN_RECIFE);
  await page.waitForTimeout(1000);
  await expect(count(page)).toHaveText(IN_RECIFE);
});

test('while the model opens: the invitation stays, and the last place counts', async ({ page }) => {
  const release = await holdModel(page);
  await openApp(page);
  await tab(page, 'Por perto').click();
  await choosePlace(page, 'Manaus, AM');
  // As the current app: the invitation stays until the count is done.
  await expect(page.locator('#perto .vazio')).toContainText('Diga onde você está');
  await choosePlace(page, 'Recife, PE');
  await tab(page, 'Descobrir').click();
  await tab(page, 'Por perto').click();
  await expect(count(page)).toHaveText(PREPARING);
  await expect(page.locator('#perto')).toBeEmpty();

  // Back from a species with nothing listed, the list is made again.
  release();
  await expect(count(page)).toHaveText(IN_RECIFE);
});

test('with lugar.onnx failing, no screen breaks and "Aqui" keeps preparing', async ({ page }) => {
  await page.route(PLACE_MODEL, (route) => route.abort());
  await openApp(page);
  await tab(page, 'Por perto').click();
  await choosePlace(page, 'Recife, PE');
  await tab(page, 'Descobrir').click();
  await tab(page, 'Por perto').click();
  await expect(count(page)).toHaveText(PREPARING);
  await page.locator('[data-filtro="todas"]').click();
  await expect(count(page)).toContainText('anuros do mundo');
  await page.locator('[data-filtro="pais"]').click();
  await expect(count(page)).toContainText('anuros registrados');
  await expect(page.locator('#pais')).toHaveValue('BR');
  await page.locator('#especies .linha').first().click();
  await expect(page.locator('#tela-especie h1')).toBeVisible();
  await choosePlace(page, 'Manaus, AM');
  await expect(page.locator('#recado')).toHaveText('Lugar escolhido: Manaus, AM.');
});
