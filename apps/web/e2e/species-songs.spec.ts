// The songs of the species page (part P6 of E4). The examples from the internet are checked by
// the unit tests and, on screen, once the photos part (P5) brings loadInternetSongs.

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

async function openSpecies(page: Page, sci: string): Promise<void> {
  await page.route(/^https:/, fakeAnswer);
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

test('has nothing of the app for a species without songs', async ({ page }) => {
  await openSpecies(page, 'Hylodes pipilans');
  await expect(page.locator('#tela-especie [data-cantos]')).toContainText('Não achei');
  await expect(songs(page)).toBeEmpty();
  await expect(page.locator('#tela-especie [data-ouvir]')).toBeHidden();
});
