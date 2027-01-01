// "Por perto": the list and the search of every species (part P2 of E4).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';

const screen = (page: Page) => page.locator('#tela-perto');
const count = (page: Page) => page.locator('#conta');
const rows = (page: Page) => page.locator('#especies .linha');
const filter = (page: Page, name: string) => page.locator(`[data-filtro="${name}"]`);
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const ALL = /anuros do mundo: [\d.]+ pelo canto e [\d.]+ pela foto/;

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  await page.goto('/coaxo/', { waitUntil: 'networkidle' });
  await tab(page, 'Por perto').click();
});

async function showAll(page: Page): Promise<void> {
  await filter(page, 'todas').click();
  await expect(count(page)).toHaveText(ALL);
}

test('opens on "Aqui", asking for the place; "Por país" is not ready yet', async ({ page }) => {
  await expect(filter(page, 'aqui')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#perto .vazio')).toContainText(
    'Diga onde você está para ver os sapos, as rãs e as pererecas da sua região.',
  );
  await expect(count(page)).toHaveText('');
  await expect(page.locator('#por-pais')).toBeHidden();
  await expect(page.locator('#guardar-fotos')).toBeHidden();
  await page.getByRole('button', { name: 'Escolher lugar' }).last().click();
  await expect(page.locator('#recado')).toHaveText('Esta parte ainda está sendo feita.');

  await filter(page, 'pais').click();
  await expect(page.locator('#perto')).toHaveText('Esta parte ainda está sendo feita.');
  await expect(rows(page)).toHaveCount(0);
});

test('searches every species, and a filter clears the search', async ({ page }) => {
  await showAll(page);
  const search = page.locator('#busca');

  await search.fill('uranoscopa');
  await expect(page.locator('#especies [data-sci="Vitreorana parvula"]')).toBeVisible();
  await expect(page.locator('[data-filtro][aria-pressed="true"]')).toHaveCount(0);

  await search.fill('');
  await expect(count(page)).toHaveText(ALL);

  await search.fill('cururu');
  await expect(count(page)).toHaveText(/encontrada/);
  expect(await page.locator('#especies .nome').count()).toBeGreaterThanOrEqual(3);

  await search.fill('hylodes pipilans');
  await expect(page.locator('#especies .sem-canto')).toContainText('ainda não reconhece');
  await expect(count(page)).toHaveText('1 encontrada');

  await search.fill('scinax pachycrus');
  await expect(page.locator('#especies [data-sci="Scinax pachycrus"]')).toContainText(
    'só pela foto',
  );

  await search.fill('nada disso');
  await expect(page.locator('#especies .vazio')).toHaveText('Nenhum anuro com esse nome.');
  await expect(count(page)).toHaveText('0 encontradas');

  await filter(page, 'todas').click();
  await expect(search).toHaveValue('');
  await expect(count(page)).toHaveText(ALL);
});

test('the list grows on scroll, without moving what is on screen', async ({ page }) => {
  await showAll(page);
  await expect(rows(page)).toHaveCount(60);
  await screen(page).evaluate((element) => {
    element.scrollTop = 2500;
  });
  await expect.poll(() => rows(page).count()).toBeGreaterThanOrEqual(120);
  await page.waitForTimeout(500);
  expect(await screen(page).evaluate((element) => element.scrollTop)).toBe(2500);
});

test('back from a species keeps list, search and scroll; the tab makes the list again', async ({
  page,
}) => {
  await showAll(page);
  await page.locator('#busca').fill('boana');
  await expect(count(page)).toHaveText(/encontradas/);
  const found = await count(page).textContent();
  await screen(page).evaluate((element) => {
    element.scrollTop = 900;
  });
  await page.waitForTimeout(300);
  const length = await rows(page).count();
  // Marks the row, to know whether the list was made again.
  await rows(page)
    .nth(14)
    .evaluate((row) => row.setAttribute('data-kept', ''));
  await rows(page).nth(14).dispatchEvent('click');
  await expect(page.locator('#tela-especie')).toBeVisible();

  await page.goBack();
  await expect(screen(page)).toBeVisible();
  await expect(page.locator('#busca')).toHaveValue('boana');
  await expect(count(page)).toHaveText(found as string);
  await expect(page.locator('[data-kept]')).toHaveCount(1);
  expect(await rows(page).count()).toBe(length);
  expect(await screen(page).evaluate((element) => element.scrollTop)).toBe(900);

  await tab(page, 'Descobrir').click();
  await tab(page, 'Por perto').click();
  await expect(page.locator('#busca')).toHaveValue('boana');
  await expect(count(page)).toHaveText(found as string);
  await expect(page.locator('[data-kept]')).toHaveCount(0);
});

// Typing and tapping a filter in the same task: the 160 ms of the search have not passed.
for (const name of ['todas', 'aqui']) {
  test(`a filter tapped right after typing wins over the search: ${name}`, async ({ page }) => {
    await showAll(page);
    await page.evaluate((tapped) => {
      const field = document.querySelector('#busca') as HTMLInputElement;
      // React only sees a value set through the setter of the element.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        field,
        'boana',
      );
      field.dispatchEvent(new Event('input', { bubbles: true }));
      (document.querySelector(`[data-filtro="${tapped}"]`) as HTMLButtonElement).click();
    }, name);
    // Longer than the wait of the search.
    await page.waitForTimeout(500);
    await expect(filter(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#busca')).toHaveValue('');
    await expect(count(page)).toHaveText(name === 'todas' ? ALL : '');
  });
}

test('asks again for the species known by photo after a failure', async ({ page }) => {
  let failing = true;
  await page.route('**/modelo/olho.json', (route) => (failing ? route.abort() : route.continue()));
  await filter(page, 'todas').click();
  await expect(count(page)).toContainText('e 0 pela foto.');

  failing = false;
  await filter(page, 'todas').click();
  await expect(count(page)).toHaveText(
    /anuros do mundo: [\d.]+ pelo canto e [1-9][\d.]* pela foto/,
  );
});
