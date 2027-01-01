// The page of a species: its blocks and sources, what each of its buttons does, and the failure
// of its data. The map, the photos and the songs have tests of their own.

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { fillStorage, STORED_DATA } from './stored-data';

const APP = '/coaxo/';
const SCREEN = '#tela-especie';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, fakeAnswer);
});

/** Opens the page as open('especie') does, without depending on the list of species. */
async function openSpecies(page: Page, sci: string): Promise<void> {
  await page.evaluate((name) => {
    // The keys of the router stay, or Next would reload the page on "back".
    const state = { ...history.state, tela: 'especie', sci: name, n: 1 };
    history.pushState(state, '');
    dispatchEvent(new PopStateEvent('popstate', { state }));
  }, sci);
}

async function visit(page: Page, sci: string): Promise<void> {
  await page.goto(APP);
  await page.locator('[data-grupos]').waitFor();
  await openSpecies(page, sci);
  await page.locator(`${SCREEN} .refs`).waitFor({ state: 'attached' });
}

test('has every block, each with its source', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await visit(page, 'Dendropsophus elegans');
  await expect(page.locator(`${SCREEN} h2`)).toHaveText([
    'Canto',
    'Onde ocorre',
    'Tamanho',
    'Macho e fêmea',
    'O que come',
    'É venenosa?',
    'Vida e filhotes',
    'Situação na natureza',
    'Saber mais',
  ]);
  await page.click(`${SCREEN} summary:has-text("Referências completas")`);
  const listed = await page
    .locator(`${SCREEN} .refs a`)
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  // The songs and the map write sources of their own, which are not part of the list.
  const own = ['header', '.bloco:has(> h2:text-is("Tamanho")) ~ .bloco'];
  const cited: (string | null)[] = [];
  for (const where of [...own, '.bloco:has(> h2:text-is("Tamanho"))']) {
    const links = page.locator(`${SCREEN} ${where} p.fonte a`);
    cited.push(...(await links.evaluateAll((all) => all.map((one) => one.getAttribute('href')))));
  }
  expect(cited.length).toBeGreaterThan(3);
  for (const href of cited) {
    expect(listed).toContain(href);
  }
  await page.locator(`${SCREEN} [data-palco=escala]`).scrollIntoViewIfNeeded();
  await page.waitForSelector(`${SCREEN} [data-palco=escala]:is(.pronto, .parado)`);
  expect(errors).toEqual([]);
});

test('opens the groups page in the part of the species', async ({ page }) => {
  await visit(page, 'Dendropsophus elegans');
  await page.click(`${SCREEN} [data-grupos=perereca]`);
  await expect(page.locator('[data-aba-grupo=perereca]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#tela-grupos [data-voltar]');
  await expect(page.locator(`${SCREEN} h1`)).toBeVisible();
});

test('answers the buttons of teaching and of the album', async ({ page }) => {
  await visit(page, 'Scinax pachycrus');
  await page.click(`${SCREEN} [data-ensinar]`);
  await expect(page.locator('#recado')).toHaveText('Esta parte ainda está sendo feita.');
  await expect(page.locator(`${SCREEN} [data-fig]`)).toHaveText('Ainda falta no seu álbum');
  await page.click(`${SCREEN} [data-fig]`);
  await expect(page.locator('#tela-figurinha')).toBeVisible();
});

test('does not offer to teach a species the app knows well', async ({ page }) => {
  await visit(page, 'Boana faber');
  await expect(page.locator(`${SCREEN} [data-ensinar]`)).toHaveCount(0);
});

test('tells when the data did not open, and works on the next visit', async ({ page }) => {
  await page.goto(APP);
  await page.locator('[data-grupos]').waitFor();
  await page.route('**/dados/fichas.json', (route) => route.abort());
  await openSpecies(page, 'Boana faber');
  await expect(page.locator(`${SCREEN} p`)).toHaveText(
    'Não consegui abrir os dados desta espécie. Confira a internet e tente de novo.',
  );
  await page.unroute('**/dados/fichas.json');
  await page.click(`${SCREEN} [data-voltar]`);
  await expect(page.locator(SCREEN)).toBeHidden();
  await openSpecies(page, 'Boana faber');
  await expect(page.locator(`${SCREEN} h2`).first()).toHaveText('Canto');
});

// The measures of the current app on a computer: the photos stand beside the page.
test('has two columns at 1280 px, with a map 528 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await visit(page, 'Dendropsophus elegans');
  const photos = await page.locator('#tela-especie [data-fotos]').boundingBox();
  const map = await page.locator('#tela-especie [data-mapa]').boundingBox();
  expect(map?.width).toBe(528);
  expect((photos?.x ?? 0) + (photos?.width ?? 0)).toBeLessThanOrEqual(map?.x ?? 0);
});

/** Waits for the count of the model, then chooses a city in the sheet. */
async function choosePlace(page: Page, city: string): Promise<void> {
  await page.locator('body[data-place-ready]').waitFor();
  await page.locator('#abrir-lugar').click();
  await page.locator('#busca-cidade').fill(city.split(',')[0] as string);
  await page.locator('#cidades button', { hasText: city }).first().click();
  await expect(page.locator('#recado')).toHaveText(new RegExp(`^Pronto: .* em ${city}\\.$`));
}

const here = `${SCREEN} .aqui`;
const youInLegend = (page: Page) =>
  page.locator(`${SCREEN} [data-legenda] li`, { hasText: 'você' });

// "marks": the map only names "você" when the place is inside the part of the world it shows.
for (const [sci, situation, sentence, marks] of [
  ['Boana albomarginata', 'esperada', 'é esperada', 1],
  ['Boana fasciata', 'rara', 'pode aparecer, mas não é comum', 1],
  ['Adelophryne baturitensis', 'longe', 'não é esperada, embora viva no país', 1],
  ['Acris crepitans', 'fora', 'fica fora da área conhecida', 0],
] as const) {
  test(`says that ${sci} is "${situation}" in Recife`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-31T21:00:00-03:00'));
    await page.goto(APP);
    await choosePlace(page, 'Recife, PE');
    await openSpecies(page, sci);

    await expect(page.locator(here)).toHaveText(`Em Recife, PE, ${sentence}.`);
    await expect(page.locator(here)).toHaveAttribute('data-situacao', situation);
    await expect(page.locator(`${SCREEN} [data-legenda] li`).first()).toBeVisible();
    await expect(youInLegend(page)).toHaveCount(marks);
  });
}

test('marks the place, with no sentence, on a species the app does not know', async ({ page }) => {
  await page.goto(APP);
  await choosePlace(page, 'Recife, PE');
  await visitAgain(page, 'Adelophryne glandulata');

  await expect(youInLegend(page)).toHaveCount(1);
  await expect(page.locator(here)).toHaveCount(0);
});

async function visitAgain(page: Page, sci: string): Promise<void> {
  await openSpecies(page, sci);
  await page.locator(`${SCREEN} .refs`).waitFor({ state: 'attached' });
}

test('keeps the place of when the page opened, until the next visit', async ({ page }) => {
  await page.goto(APP);
  await choosePlace(page, 'Recife, PE');
  await visitAgain(page, 'Boana albomarginata');
  await expect(page.locator(here)).toContainText('Em Recife, PE');

  await choosePlace(page, 'Manaus, AM');
  await expect(page.locator(here)).toContainText('Em Recife, PE');

  await page.goBack();
  await page.goForward();
  await expect(page.locator(here)).toContainText('Em Manaus, AM');
});

test('counts the encounters of the album and opens the sticker', async ({ page }) => {
  await page.goto(APP);
  await page.locator('[data-grupos]').waitFor();
  await fillStorage(page, STORED_DATA);
  // Boana faber has two encounters in the stored data; Boana atlantica none.
  await visit(page, 'Boana faber');
  await expect(page.locator(`${SCREEN} [data-fig]`)).toHaveText('No seu álbum: 2 encontros');
  await page.click(`${SCREEN} [data-fig]`);
  await expect(page.locator('#tela-figurinha')).toBeVisible();

  await visit(page, 'Boana atlantica');
  await expect(page.locator(`${SCREEN} [data-fig]`)).toHaveText('Ainda falta no seu álbum');
});
