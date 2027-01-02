// "Ajustes": what is chosen there, the two lists of credits and the count of species.

import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';

const sheet = (page: Page) => page.locator('#folha');

async function openSettings(page: Page): Promise<void> {
  await page.locator('#abrir-ajustes').click();
  await expect(sheet(page).getByRole('heading', { name: 'Ajustes' })).toBeVisible();
}

async function openApp(page: Page): Promise<void> {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
}

const storedKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

test('the sensitivity is saved, and choosing it draws the sheet again', async ({ page }) => {
  await openApp(page);
  await openSettings(page);
  const percentage = page.locator('details', { hasText: 'A porcentagem e as bolinhas' });
  await percentage.locator('summary').click();
  await expect(percentage).toHaveAttribute('open', '');
  // A little down, with the buttons still in sight, so that the tap does not scroll by itself.
  const scrolled = () => sheet(page).evaluate((element) => element.scrollTop);
  await sheet(page).evaluate((element) => element.scrollTo({ top: 40, behavior: 'instant' }));
  expect(await scrolled()).toBe(40);

  await page.locator('[data-sens="alta"]').click();
  await expect(page.locator('[data-sens="alta"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-sens="normal"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(percentage).not.toHaveAttribute('open');
  expect(await scrolled()).toBe(0);
  await expect(sheet(page)).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await openSettings(page);
  await expect(page.locator('[data-sens="alta"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await storedKeys(page)).toEqual(['coaxo-sensibilidade']);
});

test('"em teste" and "Luz vermelha" stay after a reload', async ({ page }) => {
  await openApp(page);
  await openSettings(page);
  await page.locator('#opcao-teste').uncheck();
  await page.locator('#opcao-vermelha').check();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-vermelha', '');
  await openSettings(page);
  await expect(page.locator('#opcao-teste')).not.toBeChecked();
  await expect(page.locator('#opcao-vermelha')).toBeChecked();
  expect(await storedKeys(page)).toEqual(['coaxo-teste', 'coaxo-vermelha']);
});

test('"Instalar no celular" shows when the browser offers, and uses the offer', async ({
  page,
}) => {
  await openApp(page);
  const install = page.locator('[data-instalar]');
  await openSettings(page);
  await expect(install).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        document.body.dataset.prompted = 'yes';
      },
    });
    dispatchEvent(offer);
  });
  await openSettings(page);
  await install.click();
  await expect(page.locator('body')).toHaveAttribute('data-prompted', 'yes');
  await expect(sheet(page)).toBeHidden();

  await openSettings(page);
  await expect(install).toHaveCount(0);
});

for (const mark of ['data-ensinadas', 'data-exportar']) {
  test(`[${mark}] closes the sheet and says it is still being made`, async ({ page }) => {
    await openApp(page);
    await openSettings(page);
    await page.locator(`[${mark}]`).click();
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#recado')).toHaveText('Esta parte ainda está sendo feita.');
  });
}

for (const [list, button, title] of [
  ['songs', 'data-quem-gravou', 'Quem gravou'],
  ['photos', 'data-quem-fotografou', 'Quem tirou as fotos'],
] as const) {
  test(`the credits of the ${list} grow while scrolling`, async ({ page }) => {
    await openApp(page);
    await openSettings(page);
    await page.locator('summary', { hasText: 'De onde vem' }).click();
    await page.locator(`[${button}]`).click();
    await expect(sheet(page).getByRole('heading', { name: title })).toBeVisible();
    const rows = page.locator('.creditos li:not(.fim)');
    // The list may bring one or two batches by itself, before any scroll.
    await expect(rows.nth(59)).toBeAttached();
    const before = await rows.count();
    await expect(async () => {
      await page.locator('.creditos').evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      expect(await rows.count()).toBeGreaterThan(Math.max(before, 180));
    }).toPass();
    await page.locator('#folha [data-fechar]').click();
    await expect(sheet(page)).toBeHidden();
  });
}

for (const [list, button, file] of [
  ['songs', 'data-quem-gravou', '**/modelo/CREDITOS-cantos.txt'],
  ['photos', 'data-quem-fotografou', '**/dados/miniaturas.json'],
] as const) {
  // The current app opens the list empty and fills it after: the focus goes to "Fechar".
  test(`the late list of the ${list} opens with the focus on "Fechar"`, async ({ page }) => {
    const held = Promise.withResolvers<void>();
    await page.route(file, async (route) => {
      await held.promise;
      await route.continue();
    });
    await openApp(page);
    await openSettings(page);
    await page.locator('summary', { hasText: 'De onde vem' }).click();
    await page.locator(`[${button}]`).click();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    held.resolve();

    await expect(page.locator('.creditos li').first()).toBeVisible();
    await expect(page.locator('#folha [data-fechar]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toBeHidden();
  });
}

/** Counts the frames that were painted with the sheet showing a list with no rows. */
async function watchEmptyList(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    let empty = 0;
    // A message posted by a frame callback arrives right after that frame is painted.
    const painted = new MessageChannel();
    painted.port1.onmessage = () => {
      const list = document.querySelector('#folha[open] .creditos');
      if (list && !list.firstElementChild) {
        empty++;
      }
    };
    const watch = () => {
      painted.port2.postMessage(0);
      requestAnimationFrame(watch);
    };
    watch();
    Object.assign(window, { emptyListFrames: () => empty });
  });
  return () =>
    page.evaluate(() => (window as unknown as { emptyListFrames(): number }).emptyListFrames());
}

// The current app fills the list before the screen is painted: the sheet does not shrink and grow.
for (const closed of [false, true]) {
  const from = closed ? 'after the sheet was closed' : 'from the settings';
  test(`no frame shows an empty list of credits, ${from}`, async ({ page }) => {
    const file = '**/modelo/CREDITOS-cantos.txt';
    await openApp(page);
    const emptyFrames = await watchEmptyList(page);
    // Several times: whether a frame fits between the two draws depends on the moment.
    for (let i = 0; i < 10; i++) {
      const held = Promise.withResolvers<void>();
      await page.route(file, async (route) => {
        await held.promise;
        await route.continue();
      });
      await openSettings(page);
      await page.locator('summary', { hasText: 'De onde vem' }).click();
      await page.locator('[data-quem-gravou]').click();
      if (closed) {
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toBeHidden();
      }
      held.resolve();
      await expect(page.locator('.creditos li').first()).toBeVisible();
      await page.keyboard.press('Escape');
      await page.unroute(file);
    }
    expect(await emptyFrames()).toBe(0);
  });
}

// On a phone "dialog" of the current app loses to its ":focus-visible"; on a wide screen it wins.
for (const [width, radius] of [
  [390, '6px'],
  [1280, '26px'],
] as const) {
  test(`the sheet with the keyboard focus has corners of ${radius} at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page);
    await openSettings(page);
    await page.locator('summary', { hasText: 'De onde vem' }).click();
    await expect(async () => {
      await page.keyboard.press('Tab');
      await expect(sheet(page)).toBeFocused({ timeout: 100 });
    }).toPass();
    await expect(sheet(page)).toHaveCSS('border-radius', radius);
  });
}

for (const [list, button, file] of [
  ['songs', 'data-quem-gravou', '**/modelo/CREDITOS-cantos.txt'],
  ['photos', 'data-quem-fotografou', '**/dados/miniaturas.json'],
] as const) {
  test(`without the file of the ${list}, a message and the settings stay`, async ({ page }) => {
    await page.route(file, (route) => route.abort());
    await openApp(page);
    await openSettings(page);
    await page.locator('summary', { hasText: 'De onde vem' }).click();
    await page.locator(`[${button}]`).click();
    await expect(page.locator('#recado')).toHaveText(
      'Não consegui abrir a lista. Tente com internet.',
    );
    await expect(sheet(page).getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  });
}

test('the count of species waits for the model', async ({ page }) => {
  // A model that never opens: the mark of "ready" is put by hand, to see what it changes.
  await page.context().route(/\/modelo\/ouvido\.onnx/, (route) => route.abort());
  await openApp(page);
  await openSettings(page);
  await page.locator('#quantas summary').click();
  const fold = page.locator('#quantas .explica');
  await expect(fold).toBeEmpty();

  await page.evaluate(() => {
    document.body.dataset.pronto = '1';
  });
  await expect(fold).toContainText(/Pelo canto: [\d.]+\. Brasil: [\d.]+\./);
  await expect(fold).toContainText('Por um dos dois:');

  // With a place, the country of the place.
  await page.keyboard.press('Escape');
  await page.evaluate(() =>
    localStorage.setItem('coaxo-lugar', '{"nome":"Bogotá","lat":4.61,"lon":-74.08}'),
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => {
    document.body.dataset.pronto = '1';
  });
  await openSettings(page);
  await page.locator('#quantas summary').click();
  await expect(fold).toContainText(/Colômbia: [\d.]+\./);
});
