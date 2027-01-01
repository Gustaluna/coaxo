// The sheet of the place: city search and GPS. Runs over _site/, like the other tests here.

import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';
const MANAUS = { latitude: -3.1, longitude: -60.02 };
const FAILED = 'Não consegui sua localização. Busque a cidade mais perto.';

/** Waits until React answers, as openApp does in fidelity/conditions.ts. */
async function openApp(page: Page): Promise<void> {
  await page.goto(NEW_APP);
  await page.waitForFunction(() => {
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
}

async function openSheet(page: Page): Promise<void> {
  await openApp(page);
  await page.locator('#abrir-lugar').click();
}

/** Leaves lugar.onnx unanswered, so the model of the place stays opening. */
async function holdModel(page: Page): Promise<void> {
  await page.route('**/modelo/lugar.onnx*', () => undefined);
}

const stored = (page: Page) => page.evaluate(() => localStorage.getItem('coaxo-lugar'));

test.describe('with the model opening', () => {
  test.beforeEach(async ({ page }) => {
    await holdModel(page);
  });

  test('a city can be searched, chosen and removed', async ({ page }) => {
    await openSheet(page);
    const sheet = page.locator('#folha');
    const field = page.locator('#busca-cidade');
    const found = page.locator('#cidades button');
    await expect(sheet.locator('[data-sem-lugar]')).toHaveCount(0);

    await field.fill('r');
    await expect(page.locator('#cidades')).toHaveText(
      'Não achei. Tente uma cidade maior por perto.',
    );
    await field.fill('');
    await expect(page.locator('#cidades')).toBeEmpty();

    // The stretch 48 of testes/testar_app.mjs.
    await field.fill('reci');
    await found.first().click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('#nome-lugar')).toHaveText('Recife, PE');
    await expect(page.locator('#recado')).toHaveText('Lugar escolhido: Recife, PE.');
    expect(await stored(page)).toMatch(/^\{"nome":"Recife, PE","lat":-?[\d.]+,"lon":-?[\d.]+\}$/);

    // Opening again starts with an empty field.
    await page.locator('#abrir-lugar').click();
    await expect(field).toHaveValue('');
    await expect(found).toHaveCount(0);
    await sheet.locator('[data-sem-lugar]').click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('#recado')).toHaveText('Sem lugar escolhido.');
    await expect(page.locator('#nome-lugar')).toHaveText('Escolher lugar');
    expect(await stored(page)).toBe('null');
  });

  test('a list of cities that does not arrive counts as nothing found', async ({ page }) => {
    await page.route('**/dados/cidades.json', (route) => route.abort());
    await openSheet(page);
    await page.locator('#busca-cidade').fill('recife');
    await expect(page.locator('#cidades')).toHaveText(
      'Não achei. Tente uma cidade maior por perto.',
    );
  });

  test.describe('with a position', () => {
    test.use({ permissions: ['geolocation'], geolocation: MANAUS });

    // The stretch 51 of testes/testar_app.mjs.
    test('the GPS names the place, with the point rounded', async ({ page }) => {
      await openSheet(page);
      await page.locator('[data-gps]').click();
      await expect(page.locator('#nome-lugar')).toHaveText('Manaus, AM');
      await expect(page.locator('#folha')).toBeHidden();
      await expect(page.locator('#recado')).toHaveText('Lugar escolhido: Manaus, AM.');
      expect(await stored(page)).toBe('{"nome":"Manaus, AM","lat":-3.1,"lon":-60.02}');
    });
  });

  test('a refused position opens the sheet again, with a message', async ({ page }) => {
    await openSheet(page);
    await page.locator('#busca-cidade').fill('reci');
    await page.locator('[data-gps]').click();
    await expect(page.locator('#recado')).toHaveText(FAILED);
    await expect(page.locator('#folha')).toBeVisible();
    await expect(page.locator('[data-gps]')).toBeEnabled();
    await expect(page.locator('[data-gps]')).toHaveText('Usar minha localização');
    await expect(page.locator('#busca-cidade')).toHaveValue('');
  });

  test.describe('closing the sheet while the GPS searches', () => {
    // A GPS that answers only when the test says so.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        navigator.geolocation.getCurrentPosition = (success, failure, options) => {
          Object.assign(window, { gps: { success, failure, options } });
        };
      });
      await openSheet(page);
      await page.locator('[data-gps]').click();
      await expect(page.locator('[data-gps]')).toHaveText('Procurando…');
      await expect(page.locator('[data-gps]')).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(page.locator('#folha')).toBeHidden();
    });

    test('the answer still counts', async ({ page }) => {
      const options = await page.evaluate((coords) => {
        const { gps } = window as unknown as {
          gps: { success(position: unknown): void; options: unknown };
        };
        gps.success({ coords });
        return gps.options;
      }, MANAUS);
      expect(options).toEqual({ timeout: 15000, maximumAge: 3600000 });
      await expect(page.locator('#nome-lugar')).toHaveText('Manaus, AM');
    });

    test('a failure opens the sheet again', async ({ page }) => {
      await page.evaluate(() => (window as unknown as { gps: { failure(): void } }).gps.failure());
      await expect(page.locator('#folha')).toBeVisible();
      await expect(page.locator('#recado')).toHaveText(FAILED);
    });

    // The "close" event of a dialog arrives late, with a frame: it must not close the new sheet,
    // which the current app never does.
    test('a failure in the same frame as a close leaves the new sheet open', async ({ page }) => {
      await page.locator('#abrir-lugar').click();
      await page.locator('[data-gps]').click();
      await page.evaluate(() => {
        document.querySelector<HTMLDialogElement>('#folha')?.close();
        (window as unknown as { gps: { failure(): void } }).gps.failure();
        // Keeps the task long, so that the frame comes before anything queued by it.
        const end = performance.now() + 40;
        while (performance.now() < end);
      });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      await expect(page.locator('#folha')).toBeVisible();
      await expect(page.locator('[data-gps]')).toBeEnabled();
    });
  });
});

const choose = async (page: Page, city: string) => {
  await page.locator('#abrir-lugar').click();
  // The search looks at the name of the city only.
  await page.locator('#busca-cidade').fill(city.split(',')[0] as string);
  await page.locator('#cidades button', { hasText: city }).first().click();
};

test.describe('with the model open', () => {
  test.beforeEach(async ({ page }) => {
    // Week 48, that of the numbers below.
    await page.clock.setFixedTime(new Date('2026-12-31T21:00:00-03:00'));
    await openApp(page);
    await page.locator('body[data-place-ready]').waitFor();
  });

  test('choosing a place tells how many are expected there, after the count', async ({ page }) => {
    await choose(page, 'Recife, PE');
    await expect(page.locator('#folha')).toBeHidden();
    await expect(page.locator('#nome-lugar')).toHaveText('Recife, PE');
    await expect(page.locator('#recado')).toHaveText('Pronto: 52 anuros esperados em Recife, PE.');
  });

  test('removing the place says nothing', async ({ page }) => {
    await choose(page, 'Recife, PE');
    await expect(page.locator('#recado')).toHaveText(/^Pronto: /);
    // A new page: no message left on screen, and the place kept.
    await page.reload();
    await page.locator('body[data-place-ready]').waitFor();
    await page.locator('#abrir-lugar').click();
    await page.locator('[data-sem-lugar]').click();
    await expect(page.locator('#nome-lugar')).toHaveText('Escolher lugar');
    // Nothing marks the end of a count that says nothing.
    await page.waitForTimeout(1000);
    await expect(page.locator('#recado')).toBeEmpty();
  });

  test.describe('with a position', () => {
    test.use({ permissions: ['geolocation'], geolocation: MANAUS });

    test('the GPS also ends in the count of the place', async ({ page }) => {
      await page.locator('#abrir-lugar').click();
      await page.locator('[data-gps]').click();
      await expect(page.locator('#recado')).toHaveText(
        'Pronto: 37 anuros esperados em Manaus, AM.',
      );
    });
  });
});
