// "Sapo, rã ou perereca?": the steps of testes/testar_app.mjs that belong to this page.

import { expect, type Page, test } from '@playwright/test';

const APP = '/coaxo/';
const SCREEN = '#tela-grupos';

async function openGroups(page: Page): Promise<void> {
  await page.goto(APP);
  await page.click('[data-grupos]');
  await page.locator(`${SCREEN} .refs li`).first().waitFor();
}

/** The buttons of a model only answer once it loaded (.pronto) or gave up (.parado). */
async function waitForModel(page: Page, mark: string): Promise<void> {
  const stage = `${SCREEN} [data-palco=${mark}]`;
  await page.waitForSelector(`${stage}.pronto, ${stage}.parado`);
}

/** fontes() of testar_app.mjs: every cited source is in the list, and only those. */
async function sources(page: Page): Promise<number> {
  const listed = await page.locator(`${SCREEN} .refs li`).count();
  const cited = await page.$$eval(`${SCREEN} [data-ref]`, (buttons) => {
    return new Set(buttons.map((button) => button.getAttribute('data-ref'))).size;
  });
  expect(listed, 'each cited source is in the list, and only those').toBe(cited);
  await expect(page.locator(`${SCREEN} .refs a[href^="https://"]`)).toHaveCount(listed);
  expect(await page.innerText(SCREEN), 'a source key is left in the text').not.toMatch(/\{\w+\}/);
  return listed;
}

test('shows the four parts, each with its sources', async ({ page }) => {
  // Four 3D scenes drawn by program: on a loaded computer they go past the default 30 s.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await openGroups(page);
  expect(await sources(page)).toBeGreaterThanOrEqual(15);

  await page.click(`${SCREEN} [data-ref] >> nth=0`);
  await expect(page.locator('#folha h2')).toHaveText('De onde vem');
  await expect(page.locator('#folha a.link')).toHaveText('Abrir a fonte');
  await page.click('#folha [data-fechar]');
  await expect(page.locator('#folha')).toBeHidden();

  const entries = await page.evaluate(() => history.length);
  for (const group of ['sapo', 'ra', 'perereca']) {
    await page.locator(SCREEN).evaluate((screen) => screen.scrollTo(0, 300));
    await page.click(`[data-aba-grupo=${group}]`);
    await expect(page.locator(`[data-aba-grupo=${group}]`)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.locator(SCREEN).evaluate((screen) => screen.scrollTop)).toBe(0);
    await waitForModel(page, 'um');
    await page.click(`${SCREEN} [data-parte="0"]`);
    await expect(page.locator(`${SCREEN} [data-parte="0"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator(`${SCREEN} [data-texto-parte] [data-ref]`).first()).toBeVisible();
    await sources(page);
    expect(await page.locator(`${SCREEN} .familias li`).count()).toBeGreaterThan(3);
  }
  // Changing part adds nothing to the history, so one "Voltar" leaves the page.
  expect(await page.evaluate(() => history.length)).toBe(entries);
  await page.click(`${SCREEN} [data-voltar]`);
  await expect(page.locator('#tela-ouvir')).toBeVisible();
  expect(errors).toEqual([]);
});

test('is built again on each visit, starting from "Todos"', async ({ page }) => {
  await openGroups(page);
  await page.click('[data-aba-grupo=ra]');
  await waitForModel(page, 'um');
  await page.click(`${SCREEN} [data-parte="0"]`);
  await page.click(`${SCREEN} [data-voltar]`);
  await page.click('[data-grupos]');

  await expect(page.locator('[data-aba-grupo=geral]')).toHaveAttribute('aria-pressed', 'true');
  await page.click(`${SCREEN} [data-ir-grupo=ra]`);
  await expect(page.locator(`${SCREEN} [data-parte="-1"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`${SCREEN} [data-texto-parte]`)).toHaveText(/^Modelo genérico/);
});

test('switches between the smallest and the largest', async ({ page }) => {
  await openGroups(page);
  const text = page.locator(`${SCREEN} [data-texto-extremo]`);
  await expect(text).toHaveText(/^O menor vertebrado/);
  await waitForModel(page, 'trio');
  await page.click(`${SCREEN} [data-extremo="1"]`);
  await expect(text).toHaveText(/^A rã-golias/);
  await expect(page.locator(`${SCREEN} [data-extremo="1"]`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('says so when the sources cannot be downloaded, and tries again', async ({ page }) => {
  await page.route('**/dados/grupos.json', (route) => route.abort());
  await page.goto(APP);
  await page.click('[data-grupos]');
  await expect(page.locator('#recado')).toHaveText('Não consegui abrir esta página agora.');
  await expect(page.locator(`${SCREEN} h1`)).toHaveCount(0);

  await page.unroute('**/dados/grupos.json');
  await page.click('nav [data-tela=ouvir]');
  await page.click('[data-grupos]');
  await expect(page.locator(`${SCREEN} h1`)).toBeVisible();
});

// The two steps below need the 3D scene and the songs of the other parts of E2.
test('lights up the models and plays the example song', async ({ page }) => {
  // Three scenes drawn in software take longer than the default 30 s.
  test.slow();
  await openGroups(page);
  await page.waitForSelector(`${SCREEN} .palco.pronto canvas`, { timeout: 60000 });
  for (const group of ['sapo', 'ra', 'perereca']) {
    await page.click(`[data-aba-grupo=${group}]`);
    await page.waitForSelector(`${SCREEN} [data-palco=um].pronto canvas`, { timeout: 60000 });
  }
  await page.click('[data-ouvir-grupo]:not([hidden]) button');
  await expect(page.locator('[data-ouvir-grupo] .tocando')).toHaveCount(1);
});

test('shows still portraits on a device without 3D', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...rest) {
      return /webgl/.test(type) ? null : original.call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto(APP);
  await page.click('[data-grupos]');
  await page.waitForSelector(`${SCREEN} .palco.parado img`);
  const portraits = page.locator(`${SCREEN} [data-palco=trio] img`);
  await portraits.evaluateAll((images) => {
    return Promise.all(images.map((image) => (image as HTMLImageElement).decode()));
  });
  await expect(portraits).toHaveCount(3);
});

test('keeps the lining figures of the current app', async ({ page }) => {
  await page.goto(APP);
  await expect(page.locator('body')).toHaveCSS('font-variant-numeric', 'lining-nums');
});

test('asks for the example song only after the model of the group', async ({ page }) => {
  let release = () => {
    // Replaced by the promise below.
  };
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/bichos3d/sapo.bin*', async (route) => {
    await held;
    await route.continue();
  });
  let asked = false;
  page.on('request', (request) => {
    asked ||= request.url().includes('dados/cantos.json');
  });
  await openGroups(page);
  await page.click('[data-aba-grupo=sapo]');
  await page.waitForTimeout(500);
  expect(asked).toBe(false);
  await expect(page.locator(`${SCREEN} [data-ouvir-grupo]`)).toBeHidden();

  release();
  await expect(page.locator(`${SCREEN} [data-ouvir-grupo] button`)).toBeVisible();
});

test('starts the turn of the smallest over, keeping what the stage showed', async ({ page }) => {
  await openGroups(page);
  await waitForModel(page, 'trio');
  const stage = page.locator(`${SCREEN} [data-palco=extremos]`);
  await stage.scrollIntoViewIfNeeded();
  await waitForModel(page, 'extremos');
  await stage.locator('canvas').press('ArrowLeft');
  await expect(stage).toHaveClass(/girou/);
  const before = await stage.locator('canvas').elementHandle();

  await page.click(`${SCREEN} [data-extremo="0"]`);
  await expect.poll(() => before?.evaluate((canvas) => canvas.isConnected)).toBe(false);
  await expect(stage).toHaveClass(/pronto/);
  await expect(stage).toHaveClass(/girou/);
});

const scrollTop = (page: Page) => page.locator(SCREEN).evaluate((screen) => screen.scrollTop);

const scrollScreen = async (page: Page, top: number) => {
  await page.locator(SCREEN).evaluate((screen, value) => screen.scrollTo(0, value), top);
  await expect(page.locator('body[data-rolou]')).toHaveCount(1);
};

test('keeps the header dark when coming back to a scrolled page', async ({ page }) => {
  await openGroups(page);
  await waitForModel(page, 'trio');
  await scrollScreen(page, 1500);
  await page.click('nav [data-tela=perto]');
  await expect(page.locator('body[data-rolou]')).toHaveCount(0);
  await page.goBack();

  await expect.poll(() => scrollTop(page)).toBe(1500);
  await expect(page.locator('body[data-rolou]')).toHaveCount(1);
});

test('starts at the top on a new visit and on a new part', async ({ page }) => {
  await openGroups(page);
  await waitForModel(page, 'trio');
  await scrollScreen(page, 1500);
  // Clicked from inside the page: page.click would first scroll the button into view.
  await page.locator('[data-aba-grupo=ra]').evaluate((button: HTMLElement) => button.click());
  await expect.poll(() => scrollTop(page)).toBe(0);
  await expect(page.locator('body[data-rolou]')).toHaveCount(0);

  await waitForModel(page, 'um');
  await scrollScreen(page, 600);
  await page.locator(`${SCREEN} [data-voltar]`).evaluate((button: HTMLElement) => button.click());
  await page.click('[data-grupos]');
  await expect(page.locator(`${SCREEN} h1`)).toBeVisible();
  await expect.poll(() => scrollTop(page)).toBe(0);
});

const chooseRecife = async (page: Page) => {
  await page.locator('body[data-place-ready]').waitFor();
  await page.locator('#abrir-lugar').click();
  await page.locator('#busca-cidade').fill('Recife');
  await page.locator('#cidades button', { hasText: 'Recife, PE' }).click();
  await expect(page.locator('#recado')).toHaveText(/^Pronto: /);
};

test('shows the species of the group expected at the place, opening one', async ({ page }) => {
  await page.goto(APP);
  await chooseRecife(page);
  await page.click('[data-grupos]');
  await expect(page.locator(`${SCREEN} .regiao`)).toHaveCount(0);

  for (const [group, title] of [
    ['sapo', 'Sapos'],
    ['ra', 'Rãs'],
    ['perereca', 'Pererecas'],
  ]) {
    await page.click(`[data-aba-grupo=${group}]`);
    const block = page.locator(`${SCREEN} .bloco:has(> .regiao)`);
    await expect(block.locator('h2')).toHaveText(`${title} em Recife, PE`);
    const found = await block.locator('li').count();
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThanOrEqual(12);
  }
  // Between the story and the families.
  const headings = await page.locator(`${SCREEN} h2`).allTextContents();
  expect(headings.indexOf('As famílias')).toBe(headings.indexOf('Pererecas em Recife, PE') + 1);

  const first = page.locator(`${SCREEN} .regiao button`).first();
  await expect(first.locator('.mini')).toHaveCSS('width', '88px');
  const sci = await first.getAttribute('data-sci');
  await first.click();
  await expect(page.locator('#tela-especie h1, #tela-especie .cientifico').last()).toContainText(
    sci as string,
  );
});
