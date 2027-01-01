// E7 as a whole: after every screen and every button, the provisional ones too, the database is as
// before, byte by byte, and in localStorage only the scope of the album changed.

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { dumpStorage, fillStorage } from './stored-data';

const NOT_MIGRATED = 'Esta parte ainda está sendo feita.';

test.use({ serviceWorkers: 'block' });

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const preferences = (page: Page) => page.evaluate(() => ({ ...localStorage }));

/** Taps every button of a kind that only warns, and says how many there were. */
async function tapEach(page: Page, screen: string, marks: string[]): Promise<number> {
  let tapped = 0;
  for (const mark of marks) {
    const buttons = page.locator(`#tela-${screen} [${mark}]`);
    const count = await buttons.count();
    for (let i = 0; i < count; i++) {
      await buttons.nth(i).click();
      await expect(page.getByText(NOT_MIGRATED)).toBeVisible();
      tapped += 1;
    }
  }
  return tapped;
}

test('walking through everything writes nothing but the scope', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await page.goto('/coaxo/nao-existe/');
  await fillStorage(page);
  const database = await dumpStorage(page);
  const before = await preferences(page);
  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  await page.locator('body[data-place-ready]').waitFor();
  let tapped = 0;

  await tab(page, 'Registros').click();
  await expect(page.locator('#tela-gravacoes [data-gravacao]')).toHaveCount(10);
  for (let id = 1; id <= 10; id++) {
    await page.locator(`#tela-gravacoes [data-gravacao="${id}"]`).click();
    await expect(page.locator('#tela-gravacao [data-baixar]')).toBeVisible();
    tapped += await tapEach(page, 'gravacao', [
      'data-colar',
      'data-comparar',
      'data-ajustar',
      'data-e-anuro',
      'data-juntar-foto',
      'data-gravar-junto',
      'data-ensinar-gravacao',
      'data-baixar',
      'data-apagar',
    ]);
    await page.locator('#tela-gravacao [data-voltar]').click();
  }

  await tab(page, 'Álbum').click();
  const album = page.locator('#tela-album');
  for (const scope of ['pais', 'minhas', 'aqui', 'pais']) {
    await album.locator(`[data-escopo="${scope}"]`).click();
    await expect(album.locator(`[data-escopo="${scope}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await album.locator('[data-mostrar="coladas"]').click();
  await expect(album.locator('.figurinha:not(.colada)')).toHaveCount(0);
  await album.locator('[data-exportar]').click();
  await expect(page.getByText(NOT_MIGRATED)).toBeVisible();

  await album.locator('[data-fig="Rhinella marina"]').first().click();
  const sticker = page.locator('#tela-figurinha');
  await expect(sticker.locator('[data-tirar] >> nth=0')).toBeVisible();
  tapped += await tapEach(page, 'figurinha', ['data-trocar-foto', 'data-tirar', 'data-anotar']);
  await sticker.locator('[data-sci]').click();
  await page.locator('#tela-especie .bloco >> nth=0').waitFor();

  await tab(page, 'Álbum').click();
  await album.locator('[data-mostrar="faltam"]').click();
  await album.locator('.figurinha:not(.colada) >> nth=0').click();
  await expect(sticker.locator('[data-anotar]')).toBeVisible();
  tapped += await tapEach(page, 'figurinha', ['data-anotar']);

  await tab(page, 'Por perto').click();
  await page.locator('#perto .bicho >> nth=0').waitFor();
  await tab(page, 'Descobrir').click();

  expect(tapped).toBeGreaterThan(40);
  expect(await dumpStorage(page)).toEqual(database);
  const after = await preferences(page);
  expect(after).toEqual({ ...before, 'coaxo-escopo': '"pais"' });
  expect(errors).toEqual([]);
});
