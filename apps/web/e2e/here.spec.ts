// "Aqui": the cards of the place, their filters and their songs (part P2 of E5).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { fillStorage, STORED_DATA, type StoredData } from './stored-data';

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

/** The app opened again over an album with one encounter with each of these species. */
async function withAlbum(page: Page, species: string[]): Promise<void> {
  const data: StoredData = {
    ...STORED_DATA,
    encounters: species.map((sci, i) => ({
      id: i + 1,
      sci,
      quando: i,
      lugar: null,
      como: 'visto',
    })) as StoredData['encounters'],
  };
  await fillStorage(page, data);
  await page.reload();
  await page.locator('body[data-place-ready]').waitFor();
  await tab(page, 'Por perto').click();
  await expect(page.locator('#conta')).toHaveText(COUNT);
}

const speciesOnScreen = (page: Page) =>
  page
    .locator('#perto .foto-bicho')
    .evaluateAll((all) => all.map((one) => one.getAttribute('data-sci') as string));

test('marks who is in the album, counts them and filters the missing ones', async ({ page }) => {
  const all = await speciesOnScreen(page);
  const found = all.slice(0, 3);
  await withAlbum(page, found);

  await expect(page.locator('#conta')).toContainText('Você já encontrou 3.');
  await expect(cards(page).filter({ has: page.locator('.tem') })).toHaveCount(3);
  await group(page, 'faltam').click();
  await expect(cards(page)).toHaveCount(all.length - 3);
  await expect(page.locator('#perto .tem')).toHaveCount(0);
});

test('with all of the place found, says so', async ({ page }) => {
  const all = await speciesOnScreen(page);
  await withAlbum(page, all);

  await group(page, 'faltam').click();
  await expect(page.locator('#perto .vazio')).toHaveText('Você já encontrou todas. Que coleção!');
});

test('with a database that does not open, is as with an empty album', async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('closed', 'InvalidStateError');
    };
  });
  await page.reload();
  await page.locator('body[data-place-ready]').waitFor();
  await tab(page, 'Por perto').click();
  await expect(page.locator('#conta')).toHaveText(COUNT);
  await expect(page.locator('#conta')).not.toContainText('Você já encontrou');
  await expect(page.locator('#perto .tem')).toHaveCount(0);

  await cards(page).first().locator('.nome-bicho').click();
  await expect(page.locator('#tela-especie [data-fig]')).toHaveText('Ainda falta no seu álbum');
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
