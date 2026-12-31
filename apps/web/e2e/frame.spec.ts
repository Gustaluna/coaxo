// The frame: history, sheet, messages, tabs and header (P2 of the E2 spec).

import { expect, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';
const NOT_MIGRATED = 'Esta parte ainda está sendo feita.';

const home = (page: Page) => page.getByRole('heading', { name: 'Quem está cantando?' });
const groups = (page: Page) => page.getByRole('heading', { name: 'Sapo, rã ou perereca?' });
const openGroups = (page: Page) =>
  page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });
const toast = (page: Page) => page.locator('#recado');
const sheet = (page: Page) => page.locator('#folha');

async function openApp(page: Page): Promise<void> {
  await page.goto(NEW_APP, { waitUntil: 'networkidle' });
  await page.evaluate(() => Object.assign(window, { stillHere: true }));
}

const stillHere = (page: Page) => page.evaluate(() => 'stillHere' in window);

/** Makes a screen long enough to scroll, whatever it holds. */
const lengthen = (page: Page, id: string) =>
  page.locator(id).evaluate((screen) => {
    const filler = document.createElement('div');
    filler.style.height = '3000px';
    screen.append(filler);
  });

test('"back" with the sheet open closes it and leaves the screen at once', async ({ page }) => {
  await openApp(page);
  await openGroups(page);
  await page.getByRole('button', { name: 'Que tipos de canto existem?' }).click();
  await expect(sheet(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));

  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(home(page)).toBeVisible();
  await page.goForward();
  await expect(groups(page)).toBeVisible();
  await expect(sheet(page)).toBeHidden();
  // A reload would arrive a moment after the screen changes; the length was chosen.
  await page.waitForTimeout(500);
  expect(await stillHere(page)).toBe(true);
  expect(requested).toEqual([]);
});

test('reloading on an inner screen opens the first one, and "back" still works', async ({
  page,
}) => {
  await openApp(page);
  await openGroups(page);
  await expect(groups(page)).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(home(page)).toBeVisible();
  await page.evaluate(() => Object.assign(window, { stillHere: true }));

  await page.goBack();
  await expect(home(page)).toBeVisible();
  await openGroups(page);
  await page.goBack();
  await expect(home(page)).toBeVisible();
  await page.waitForTimeout(500);
  expect(await stillHere(page)).toBe(true);
});

test('tabs replace each other, and "Descobrir" goes home from any depth', async ({ page }) => {
  await openApp(page);
  await tab(page, 'Por perto').click();
  await tab(page, 'Álbum').click();
  await expect(tab(page, 'Álbum')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('nav [aria-current]')).toHaveCount(1);
  await page.goBack();
  await expect(home(page)).toBeVisible();

  await tab(page, 'Registros').click();
  await tab(page, 'Descobrir').click();
  await expect(home(page)).toBeVisible();
  expect(await page.evaluate(() => history.state.n)).toBe(0);
  expect(await stillHere(page)).toBe(true);
});

test('an inner screen keeps a tab lit and takes the app name away', async ({ page }) => {
  await openApp(page);
  await page.locator('#fotografar').click();
  await expect(tab(page, 'Descobrir')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('body')).toHaveAttribute('data-tela', 'foto');
  await expect(page.locator('.marca')).toBeHidden();
  await expect(page.getByText(NOT_MIGRATED).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: '‹ Voltar' }).click();
  await expect(home(page)).toBeVisible();
  await expect(page.locator('.marca')).toBeVisible();
});

test('tapping the current tab again goes to its top', async ({ page }) => {
  await openApp(page);
  await tab(page, 'Por perto').click();
  await lengthen(page, '#tela-perto');
  await page.locator('#tela-perto').evaluate((screen) => screen.scrollTo(0, 800));
  await expect(page.locator('body')).toHaveAttribute('data-rolou', '');
  await tab(page, 'Por perto').click();
  await expect.poll(() => page.locator('#tela-perto').evaluate((e) => e.scrollTop)).toBe(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-rolou');
});

test('the header gets dark after 6 px of scroll, and light again on another screen', async ({
  page,
}) => {
  await openApp(page);
  await tab(page, 'Álbum').click();
  await lengthen(page, '#tela-album');
  const scroll = (top: number) =>
    page.locator('#tela-album').evaluate((screen, y) => screen.scrollTo(0, y), top);
  await scroll(6);
  await expect(page.locator('body')).not.toHaveAttribute('data-rolou');
  await scroll(7);
  await expect(page.locator('body')).toHaveAttribute('data-rolou', '');
  await tab(page, 'Registros').click();
  await expect(page.locator('body')).not.toHaveAttribute('data-rolou');
});

test('a tap leaves its position for the species photo', async ({ page }) => {
  await openApp(page);
  await page.locator('#mais').click();
  const position = await page.evaluate(() => {
    const { style } = document.documentElement;
    return [style.getPropertyValue('--tx'), style.getPropertyValue('--ty'), innerHeight / 2];
  });
  expect(position[0]).toMatch(/^\d+(\.\d+)?px$/);
  // The height stops at the middle of the screen.
  expect(position[1]).toBe(`${position[2]}px`);
});

test('a message leaves after 4.2 s, and a second one restarts the count', async ({ page }) => {
  await page.clock.install();
  await openApp(page);
  const opacity = () => toast(page).evaluate((element) => getComputedStyle(element).opacity);
  await page.locator('#mais').click();
  await expect(toast(page)).toHaveText('Espere um instante: o app ainda está abrindo.');
  await page.clock.runFor(3000);
  await page.locator('#abrir-ajustes').click();
  await expect(toast(page)).toHaveText(NOT_MIGRATED);
  // Real time also runs under the installed clock: the margins were chosen.
  await page.clock.runFor(3500);
  await expect.poll(opacity).toBe('1');
  await page.clock.runFor(800);
  await expect.poll(opacity).toBe('0');
});

test('the sheet closes on [data-fechar], outside it and with Escape', async ({ page }) => {
  await openApp(page);
  await openGroups(page);
  const open = () => page.getByRole('button', { name: 'Que tipos de canto existem?' }).click();

  await open();
  await sheet(page)
    .locator('#conteudo-folha')
    .evaluate((content) => {
      const button = document.createElement('button');
      button.dataset.fechar = '';
      button.textContent = 'close here';
      content.append(button);
    });
  await page.getByRole('button', { name: 'close here' }).click();
  await expect(sheet(page)).toBeHidden();

  await open();
  await expect(sheet(page)).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(sheet(page)).toBeHidden();

  await open();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await open();
  await expect(sheet(page)).toBeVisible();
});

test('tabs, sheet and header buttons work with the keyboard alone', async ({ page }) => {
  await openApp(page);
  await page.locator('#abrir-lugar').focus();
  await page.keyboard.press('Enter');
  await expect(toast(page)).toHaveText(NOT_MIGRATED);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Ajustes' })).toBeFocused();
  await page.keyboard.press('Space');

  await tab(page, 'Por perto').focus();
  await page.keyboard.press('Enter');
  await expect(tab(page, 'Por perto')).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Tab');
  await expect(tab(page, 'Álbum')).toBeFocused();

  await tab(page, 'Descobrir').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).focus();
  await page.keyboard.press('Enter');
  const types = page.getByRole('button', { name: 'Que tipos de canto existem?' });
  await types.focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(types).toBeFocused();
});

test('a screen that fails to download warns, and opens on a later visit', async ({ page }) => {
  await openApp(page);
  await page.route('**/*.js', (route) => route.abort());
  await openGroups(page);
  await expect(toast(page)).toHaveText('Não consegui abrir esta página agora.');
  await page.unroute('**/*.js');

  await page.goBack();
  await expect(home(page)).toBeVisible();
  await openGroups(page);
  await expect(groups(page)).toBeVisible();
});
