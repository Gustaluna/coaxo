// The songs of the species page (parts P6 and P5 of E4).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

async function openSpecies(page: Page, sci: string): Promise<void> {
  await page.context().route(/^https:/, fakeAnswer);
  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  await page.locator('nav [data-tela="perto"]').click();
  await page.locator('#busca').fill(sci.toLowerCase());
  await page.locator(`#especies [data-sci="${sci}"]`).click();
}

const songs = (page: Page) => page.locator('#tela-especie [data-cantos-app]');

/** How many colors the canvas has: a drawing has many, an empty canvas only one. */
const colors = (page: Page, index: number) =>
  songs(page)
    .locator(`canvas[data-tela="${index}"]`)
    .evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height);
      return new Set(pixels && new Uint32Array(pixels.data.buffer)).size;
    });

test('has a button, a drawing and a credit for each song, and plays one at a time', async ({
  page,
}) => {
  await openSpecies(page, 'Bufo bufo');

  const cards = songs(page).locator('.canto-cartao');
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(1);
  await expect(songs(page).locator('canvas')).toHaveCount(count);
  await expect(cards.locator('.fonte').first()).toContainText('Gravado por');
  await expect.poll(() => colors(page, 0)).toBeGreaterThan(20);

  const pill = page.locator('#tela-especie [data-ouvir] button').first();
  await expect(pill).toHaveText('Ouvir o canto');
  const first = songs(page).locator('[data-canto-app="0"]');
  await pill.click();
  await expect(pill).toHaveClass(/tocando/);
  await first.click();
  await expect(first).toHaveClass(/tocando/);
  await expect(page.locator('#tela-especie .tocando')).toHaveCount(1);

  await page.locator('#tela-especie [data-voltar]').click();
  await expect(page.locator('#tela-perto')).toBeVisible();
  await expect(page.locator('.tocando')).toHaveCount(0);
});

test('a drawing is only made near the screen, and fades when the song fails', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 300 });
  await page.route('**/cantos/*.mp3', (route) => route.abort());
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp3')) {
      asked.push(request.url());
    }
  });
  await openSpecies(page, 'Bufo bufo');
  await expect(songs(page).locator('canvas').first()).toBeAttached();

  const last = songs(page).locator('canvas').last();
  await expect(last).not.toHaveClass(/vazia/);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveClass(/vazia/);
  expect(asked.length).toBeGreaterThan(0);
});

test('lists the other songs described and opens the sheet of song types', async ({ page }) => {
  await openSpecies(page, 'Boana faber');
  const others = songs(page).locator('.outros-cantos');
  await expect(others.locator('summary')).toHaveText('Outros 3 cantos já descritos');
  await expect(others.locator('li').first()).toBeHidden();
  await others.locator('summary').click();
  await expect(others.locator('li')).toHaveCount(3);

  await songs(page).locator('[data-tipos-de-canto]').click();
  await expect(page.locator('#folha .tipo')).toHaveCount(8);
});

// testes/testar_app.mjs, the song of the species page: the checked song, then an internet example.
test('plays the checked song, an example from the internet and one of a song type', async ({
  page,
}) => {
  await openSpecies(page, 'Dendropsophus elegans');
  const checked = songs(page).locator('[data-canto-app]').first();
  await checked.click();
  await expect(checked).toHaveClass(/tocando/);
  await checked.click();

  const examples = page.locator('#tela-especie [data-cantos]');
  await expect(examples.locator('summary')).toHaveText('Mais exemplos, da internet');
  await examples.locator('summary').click();
  const example = examples.locator('[data-canto]').first();
  await example.click();
  await expect(example).toHaveClass(/tocando/);
  await example.click();

  await songs(page).locator('[data-tipos-de-canto]').click();
  await expect(page.locator('#folha .tipo').nth(6)).toBeVisible();
  expect(await page.locator('#folha [data-exemplo]').count()).toBeGreaterThanOrEqual(4);
  await page.locator('#folha [data-exemplo]').first().click();
  await expect(page.locator('#folha .tocando')).toHaveCount(1);
});

test('has only the internet examples for a species without songs in the app', async ({ page }) => {
  await openSpecies(page, 'Hylodes pipilans');
  const examples = page.locator('#tela-especie [data-cantos]');
  await expect(examples.locator('summary')).toHaveText('Exemplos da internet');
  await expect(examples.locator('[data-canto]')).toBeVisible();
  await expect(songs(page)).toBeEmpty();
  await expect(page.locator('#tela-especie [data-ouvir]')).toBeHidden();
});

test('says that the other examples need internet', async ({ page }) => {
  await page.route(/api\.inaturalist\.org/, (route) => route.abort('internetdisconnected'));
  await openSpecies(page, 'Hylodes pipilans');
  await expect(page.locator('#tela-especie [data-cantos]')).toHaveText(
    'Os outros exemplos precisam de internet.',
  );
});
