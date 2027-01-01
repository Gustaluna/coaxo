// The photos of the page of a species (part P5 of E4).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

// In the app with one photo, and with more on iNaturalist.
const SPECIES = 'Boana faber';

async function openSpecies(page: Page, sci = SPECIES): Promise<void> {
  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  await page.locator('nav [data-tela="perto"]').click();
  await page.locator('#busca').fill(sci);
  await page.locator(`#especies [data-sci="${sci}"]`).click();
  await expect(page.locator('[data-fotos]')).toBeVisible();
}

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
});

test('each photo has its credit, and opens larger in the sheet', async ({ page }) => {
  await openSpecies(page);
  const strip = page.locator('[data-fotos]');
  await expect(strip).toHaveAttribute('data-n', '3');
  await expect(strip.locator('figcaption')).toHaveCount(3);
  const credit = await strip.locator('figcaption').first().innerText();
  expect(credit).toMatch(/^Foto: .+, (domínio público|CC BY)/);

  await strip.getByRole('button', { name: 'Ampliar a foto' }).first().click();
  await expect(page.locator('#folha .inteira')).toBeVisible();
  await expect(page.locator('#folha p')).toHaveText(`${credit}, pelo iNaturalist.`);
  await page.locator('#folha [data-fechar]').click();
  await expect(page.locator('#folha')).toBeHidden();
});

test('a photo that fails loses the larger size first, and then leaves', async ({ page }) => {
  // The photos of iNaturalist are the ones with two sizes.
  await page.route('**/*.s3.amazonaws.com/**', (route) => route.abort());
  await openSpecies(page);
  const strip = page.locator('[data-fotos]');
  await expect(strip).toHaveAttribute('data-n', '1');
  await expect(strip.locator('figure')).toHaveCount(1);
});

test('without internet the photo of the app stays', async ({ page }) => {
  await page.route('https://api.inaturalist.org/**', (route) => route.abort());
  await openSpecies(page);
  await expect(page.locator('[data-fotos]')).toHaveAttribute('data-n', '1');
  await expect(page.locator('[data-fotos] figcaption')).toContainText('Foto: ');
});

test('no cache is created', async ({ page }) => {
  await openSpecies(page);
  await expect(page.locator('[data-fotos]')).toHaveAttribute('data-n', '3');
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});
