// "Aqui": the cards of the place, their filters and their songs (part P2 of E5).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

const COUNT = /^Em Recife, PE, em \S+: \d+ espécies esperadas e \d+ incomuns\./;

const cards = (page: Page) => page.locator('#perto .bicho');
const group = (page: Page, name: string) => page.locator(`[data-grupo="${name}"]`);
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await page.addInitScript(() => {
    localStorage.setItem(
      'coaxo-lugar',
      JSON.stringify({ nome: 'Recife, PE', lat: -8.05, lon: -34.9 }),
    );
  });
  await page.goto('/coaxo/');
  await page.locator('body[data-place-ready]').waitFor();
  await tab(page, 'Por perto').click();
  await expect(page.locator('#conta')).toHaveText(COUNT);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('shows the cards in blocks and filters them by group', async ({ page }) => {
  const all = await cards(page).count();
  expect(all).toBeGreaterThan(40);
  await expect(page.locator('#perto h2')).toHaveText([
    'As mais prováveis agora',
    'Também vivem por aqui',
    'Incomuns por aqui',
  ]);
  await expect(page.locator('#perto section').first().locator('.bicho')).toHaveCount(12);
  await expect(page.locator('#perto .raro').first()).toHaveText('incomum aqui');
  const line = await page.locator('#conta').textContent();

  await group(page, 'Sapo').click();
  await expect(group(page, 'Sapo')).toHaveAttribute('aria-pressed', 'true');
  expect(await cards(page).count()).toBeLessThan(all);
  await expect(page.locator('#conta')).toHaveText(line as string);

  // The group stays when going to another list and back, until the app is loaded again.
  await page.locator('[data-filtro="todas"]').click();
  await page.locator('[data-filtro="aqui"]').click();
  await expect(group(page, 'Sapo')).toHaveAttribute('aria-pressed', 'true');

  await group(page, 'faltam').click();
  await expect(cards(page)).toHaveCount(all);
  await group(page, 'todos').click();
  await expect(cards(page)).toHaveCount(all);
});

test('the photo and the name open the species', async ({ page }) => {
  const first = cards(page).first();
  const sci = await first.locator('.foto-bicho').getAttribute('data-sci');
  await expect(first.locator('.mini img')).toBeVisible();

  for (const part of ['.foto-bicho', '.nome-bicho']) {
    await first.locator(part).click();
    await expect(page.locator('#tela-especie')).toContainText(sci as string);
    await page.goBack();
    await expect(page.locator('#tela-perto')).toBeVisible();
  }
});

test('the song plays and stops', async ({ page }) => {
  const button = page.locator('#perto .bola').first();
  await expect(button).toHaveAccessibleName('Ouvir o canto');
  await button.click();
  await expect(button).toHaveClass(/tocando/);
  await button.click();
  await expect(button).not.toHaveClass(/tocando/);
});

test('keeping the region is still provisional', async ({ page }) => {
  const keep = page.locator('#guardar-fotos');
  await expect(keep).toHaveText('Guardar tudo daqui para usar sem internet');
  await keep.click();
  await expect(page.locator('#recado')).not.toBeEmpty();
  await expect(keep).toHaveText('Guardar tudo daqui para usar sem internet');
});
