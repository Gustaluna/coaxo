// "Álbum" and one sticker over a database already filled: the same drawing as the current app and
// what the person does on the two screens.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site';
import { fakeAnswer } from './fake-internet';
import { fillStorage, STORED_DATA, type StoredData } from './stored-data';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_DIR = resolve(import.meta.dirname, '../../../_site');

let site: SiteServer;
let address: string;

test.beforeAll(async () => {
  site = await startSiteServer({ siteDir: NEW_DIR, port: 0 });
  address = `http://127.0.0.1:${(site.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  site.server.closeAllConnections();
  await new Promise((done) => site.server.close(done));
});

// Reduced motion: no blink and no entrance animation while the screens are measured.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

let errors: string[];

test.beforeEach(async ({ page }) => {
  site.serveFrom(NEW_DIR);
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, fakeAnswer);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const screen = (page: Page) => page.locator('#tela-album');
const sticker = (page: Page, sci: string) => screen(page).locator(`[data-fig="${sci}"]`);
const page2 = (page: Page) => page.locator('#tela-figurinha');
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Partes do app' }).getByRole('button', { name });

async function open(page: Page, dir = NEW_DIR, data: StoredData = STORED_DATA): Promise<void> {
  site.serveFrom(dir);
  await page.goto(address, { waitUntil: 'networkidle' });
  await fillStorage(page, data);
  await page.goto(address, { waitUntil: 'networkidle' });
  if (dir === NEW_DIR) {
    await page.locator('body[data-pronto]').waitFor();
  }
  // The current app answers the tab only after its scripts run.
  await expect(async () => {
    await tab(page, 'Álbum').click();
    await expect(screen(page).locator('.guardar-copia')).toBeAttached({ timeout: 2000 });
    await expect(screen(page).locator('.placar')).toContainText('Recife', { timeout: 2000 });
  }).toPass({ timeout: 60_000 });
}

/** Every element of a screen, with its place and the styles that show. */
async function drawing(page: Page, id: string): Promise<string[]> {
  await page.waitForTimeout(2500);
  return page.evaluate((id) => {
    const root = document.getElementById(id) as HTMLElement;
    root.scrollTop = 0;
    const props = [
      'color',
      'background-color',
      'background-image',
      'box-shadow',
      'font-family',
      'font-size',
      'font-weight',
      'line-height',
      'text-align',
      'border-top',
      'border-radius',
      'opacity',
      'position',
      'visibility',
      'object-position',
    ];
    // Hidden helpers of the new app take no room and show nothing.
    return [root, ...root.querySelectorAll('*:not([hidden])')].map((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const at = [box.x, box.y, box.width, box.height].map(Math.round).join(' ');
      const marks = [...element.classList].filter((name) => !name.includes('_')).join('.');
      const look = props.map((name) => style.getPropertyValue(name)).join(' | ');
      return `${element.tagName}.${marks} [${at}] ${look}`;
    });
  }, id);
}

async function drawings(page: Page): Promise<Record<string, string[]>> {
  // With the achievements open, so that they are measured too.
  await screen(page).locator('.medalhas summary').click();
  const album = await drawing(page, 'tela-album');
  await screen(page).locator('[data-familias]').first().click();
  const families = await drawing(page, 'folha');
  await page.keyboard.press('Escape');
  await sticker(page, 'Boana faber').click();
  await expect(page2(page).locator('[data-credito-foto]')).toBeAttached();
  const history = await drawing(page, 'tela-figurinha');
  // The pixels of the map, with the points of the encounters.
  const map = await page2(page)
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page2(page).locator('[data-voltar]').click();
  const missing = screen(page).locator('.figurinha:not(.colada)').first();
  await missing.click();
  await expect(page2(page).locator('[data-anotar]')).toBeAttached();
  return { album, families, history, map: [map], missing: await drawing(page, 'tela-figurinha') };
}

for (const [name, viewport] of [
  ['a phone', { width: 390, height: 800 }],
  ['a computer', { width: 1280, height: 800 }],
] as const) {
  test(`draws both screens as the current app does, on ${name}`, async ({ page }) => {
    // Both apps are opened and measured: close to the 30 s of a test on a busy computer.
    test.slow();
    await page.setViewportSize(viewport);
    await open(page, LEGACY_DIR);
    const legacy = await drawings(page);
    await open(page, NEW_DIR);
    const next = await drawings(page);
    for (const key of Object.keys(legacy)) {
      expect(next[key], key).toEqual(legacy[key]);
    }
  });
}

test('passes the album stretch of testar_app.mjs', async ({ page }) => {
  const manaus = { nome: 'Manaus, AM', lat: -3.12, lon: -60.02 };
  const meeting = { sci: 'Boana boans', lugar: manaus, como: 'canto', situacao: 'esperada' };
  await page.goto(address);
  await fillStorage(page, {
    ...STORED_DATA,
    encounters: [
      { ...meeting, id: 1, quando: Date.now() - 60_000 },
      { ...meeting, id: 2, quando: Date.now() },
    ] as StoredData['encounters'],
    preferences: { lugar: manaus },
  });
  await page.goto(address, { waitUntil: 'networkidle' });
  await page.locator('body[data-pronto]').waitFor();
  await tab(page, 'Álbum').click();
  await expect(screen(page).locator('.figurinha.colada')).toHaveCount(1);
  // The pages of the album arrive one after the other: wait for the third.
  await expect.poll(() => screen(page).locator('.folha-album').count()).toBeGreaterThanOrEqual(3);
  await screen(page).locator('.figurinha.colada').click();
  await expect(page2(page).locator('.numeros')).toContainText('2encontros');
  await expect(page2(page).locator('.lugares')).toContainText('Manaus, AM2 vezes');
});

test('the scope is saved, the country goes to the end and back returns the scroll', async ({
  page,
}) => {
  await open(page);
  await screen(page).locator('[data-escopo="pais"]').click();
  await expect(screen(page).locator('.placar')).toContainText('em Brasil');
  await expect(screen(page).locator('.guardar-copia')).toBeAttached({ timeout: 30_000 });
  const total = Number(
    (await screen(page).locator('.placar p').innerText())
      .match(/de ([\d.]+)/)?.[1]
      ?.replace('.', ''),
  );
  await expect(screen(page).locator('[data-familia] .figurinha')).toHaveCount(total);
  expect(await page.evaluate(() => localStorage.getItem('coaxo-escopo'))).toBe('"pais"');

  await screen(page).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(screen(page).locator('.guardar-copia')).toBeInViewport();
  // A name that stuck at the top gets its background.
  await expect(screen(page).locator('header.presa').first()).toBeAttached();
  await screen(page).evaluate((element) => {
    element.scrollTop = 5000;
  });
  await page.waitForTimeout(500);
  const before = await screen(page).evaluate((element) => element.scrollTop);
  await page.evaluate(() => {
    const visible = [...document.querySelectorAll<HTMLElement>('#tela-album .figurinha')].find(
      (one) => one.getBoundingClientRect().top > 200,
    );
    visible?.click();
  });
  await expect(page2(page).locator('h1')).toBeVisible();
  await page2(page).locator('[data-voltar]').click();
  await expect.poll(() => screen(page).evaluate((element) => element.scrollTop)).toBe(before);
});

test('the name of a family takes to any other', async ({ page }) => {
  await open(page);
  await screen(page).locator('[data-familias]').first().click();
  const last = page.locator('#folha [data-ir-familia]').last();
  const family = await last.getAttribute('data-ir-familia');
  await last.click();
  await expect(page.locator('#folha')).not.toBeVisible();
  const header = screen(page).locator(`[data-familia="${family}"] header button`);
  await expect(header).toBeFocused();
  await expect(header).toBeInViewport();
});

test('the buttons that come later only warn; nothing is written to the database', async ({
  page,
}) => {
  await open(page);
  const notice = page.getByText('Esta parte ainda está sendo feita.');
  await screen(page).locator('[data-exportar]').click();
  await expect(notice).toBeVisible();

  await sticker(page, 'Rhinella marina').click();
  // The cover chosen for it came from iNaturalist, so its author is named.
  await expect(page2(page).locator('[data-credito-foto]')).toHaveText(
    ' Foto: Pessoa inventada, CC BY.',
  );
  await expect(page2(page).locator('[data-mapa]')).toBeVisible();
  for (const one of ['[data-trocar-foto].quieto', '[data-tirar]', '[data-anotar]']) {
    await page2(page).locator(one).first().click();
    await expect(notice).toBeVisible();
  }
  const saved = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const request = indexedDB.open('coaxo');
        request.onsuccess = () => {
          const count = request.result.transaction('encontros').objectStore('encontros').count();
          count.onsuccess = () => done(count.result);
        };
      }),
  );
  expect(saved).toBe(STORED_DATA.encounters.length);

  // A record that was never kept still leads to the record screen, which says so.
  await page2(page).locator('[data-voltar]').click();
  await sticker(page, 'Boana boans').click();
  await page2(page).locator('[data-gravacao="solta123"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-tela', 'gravacao');
});

test('with no place, invites to choose one and shows "As minhas"', async ({ page }) => {
  await page.goto(address);
  await fillStorage(page, { ...STORED_DATA, preferences: {} });
  await page.goto(address, { waitUntil: 'networkidle' });
  await tab(page, 'Álbum').click();
  await expect(screen(page).locator('[data-abrir-lugar]')).toBeVisible();
  await expect(screen(page).locator('.figurinha.colada')).toHaveCount(3);
  await expect(screen(page).locator('[data-escopo]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('coaxo-escopo'))).toBeNull();
});

test('stays as it was while nothing changed, and is made again for another place', async ({
  page,
}) => {
  await open(page);
  await screen(page)
    .locator('h1')
    .evaluate((title) => title.setAttribute('data-seen', ''));
  await tab(page, 'Por perto').click();
  await tab(page, 'Álbum').click();
  await page.waitForTimeout(500);
  await expect(screen(page).locator('h1[data-seen]')).toHaveCount(1);

  await screen(page).locator('[data-mostrar="coladas"]').click();
  await expect(screen(page).locator('h1[data-seen]')).toHaveCount(0);
  // The filter holds until the app is opened again.
  await tab(page, 'Por perto').click();
  await tab(page, 'Álbum').click();
  await expect(screen(page).locator('[data-mostrar="coladas"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('a pair of eyes blinks now and then', async ({ page }) => {
    await open(page);
    // Down to where there are stickers still missing.
    await screen(page).evaluate((element) => {
      element.scrollTop = 900;
    });
    // It lasts a third of a second: looked for at every frame.
    await page.waitForFunction(
      () => document.querySelector('#tela-album .figurinha:not(.colada) .piscando'),
      null,
      { polling: 'raf', timeout: 20_000 },
    );
  });
});
