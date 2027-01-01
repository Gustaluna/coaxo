// An album that could not be read when the app opened comes back on the screens that read it again
// (testes/testar_album.mjs, for the current app).

import { expect, type Page, test } from '@playwright/test';
import { fakeAnswer } from './fake-internet';
import { fillStorage, STORED_DATA } from './stored-data';

test.use({ serviceWorkers: 'block' });

const [first] = STORED_DATA.encounters;

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
  // The next reading of the album alone fails once, when asked through sessionStorage.
  await page.addInitScript(() => {
    let failing = sessionStorage.getItem('failAlbum') === '1';
    sessionStorage.removeItem('failAlbum');
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (stores, mode, options) {
      if (failing && mode === 'readonly' && [stores].flat().join() === 'encontros') {
        failing = false;
        document.documentElement.dataset.albumFailed = '';
        throw new DOMException('away', 'UnknownError');
      }
      return transaction.call(this, stores, mode, options);
    };
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openWithUnreadAlbum(page: Page): Promise<void> {
  await page.goto('/coaxo/nao-existe/');
  await fillStorage(page);
  await page.evaluate(() => sessionStorage.setItem('failAlbum', '1'));
  await page.goto('/coaxo/');
  await page.locator('body[data-place-ready]').waitFor();
  await page.locator('html[data-album-failed]').waitFor();
}

/** Opens a screen as the Back button would, without passing by the ones that read the album. */
const goTo = (page: Page, state: Record<string, unknown>) =>
  page.evaluate((to) => {
    history.pushState({ ...to, n: 1 }, '');
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, state);

test('the album screen reads the album again', async ({ page }) => {
  await openWithUnreadAlbum(page);
  await page
    .getByRole('navigation', { name: 'Partes do app' })
    .getByRole('button', { name: 'Álbum' })
    .click();
  await expect(page.locator('#tela-album .figurinha.colada').first()).toBeAttached();
});

test('a sticker reads the album again', async ({ page }) => {
  await openWithUnreadAlbum(page);
  await goTo(page, { tela: 'figurinha', sci: first?.sci });
  await expect(page.locator('#tela-figurinha')).toContainText('Seus encontros');
});

test('a record reads the album again', async ({ page }) => {
  await openWithUnreadAlbum(page);
  // The first encounter was pasted from the first record.
  await goTo(page, { tela: 'gravacao', id: 1 });
  await expect(page.locator(`#tela-gravacao [data-fig="${first?.sci}"]`).first()).toBeAttached();
});
