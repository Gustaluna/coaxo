// The conditions and steps of E4 that E5 also uses: see "Como as cenas da E4 são medidas" in
// revisao-final.md.

import type { Page } from '@playwright/test';

// The options of the config, and three that make the browser draw the same picture every time:
// without them, small photos and the magnifier of the search field came out different from one run
// to the next, also between the current app and itself. The tolerance stays the same.
export const LAUNCH_OPTIONS = {
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-partial-raster',
    '--disable-checker-imaging',
    '--num-raster-threads=1',
  ],
};

export const scrollTo = (page: Page, selector: string, top: number) =>
  page
    .locator(selector)
    .evaluate((element, y) => element.scrollTo({ top: y, behavior: 'instant' }), top);

// Requests to iNaturalist that arrive within 80 ms of each other go out as one. Which lines fall
// inside that window changes from run to run, also in the current app: here the window is 1 s on
// both sides. The 80 ms themselves are checked by the unit tests of the photos.
export async function gatherLonger(page: Page) {
  await page.evaluate(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      wait(handler, ms === 80 ? 1000 : ms, ...rest)) as typeof window.setTimeout;
  });
}

/** Long enough for a gathered request to leave. */
export const GATHERED_MS = 3000;

export async function openNearby(page: Page) {
  await gatherLonger(page);
  await page.click('nav [data-tela=perto]');
  await page.locator('#tela-perto:not([hidden]) #busca').waitFor();
}

export async function openAll(page: Page) {
  await openNearby(page);
  await page.click('[data-filtro=todas]');
  await page.locator('#especies .linha >> nth=20').waitFor();
  await page.waitForTimeout(GATHERED_MS);
}

export async function search(page: Page, text: string) {
  await openNearby(page);
  await page.fill('#busca', text);
  await page.waitForFunction(() =>
    /encontrada|Nenhum anuro/.test(document.querySelector('#tela-perto')?.textContent ?? ''),
  );
  // The photos of the found lines are asked too: the request leaves before the screen is read.
  await page.waitForTimeout(GATHERED_MS);
}

/** Waits for what the page of a species fetches after it is drawn. */
export async function speciesReady(page: Page) {
  const screen = page.locator('#tela-especie:not([hidden])');
  await screen.locator('.bloco >> nth=0').waitFor();
  await page.waitForFunction(() => {
    const root = document.querySelector('#tela-especie');
    const text = root?.textContent ?? '';
    return (
      !/Procurando (foto|mais exemplos)/.test(text) &&
      (root?.querySelector('[data-legenda] li') || /não está|sem mapa/i.test(text))
    );
  });
}

export async function openSpecies(page: Page, sci: string) {
  // A species without a photo in the packs makes both apps load fotos.json before the page opens.
  // Without this, the photos of the page and of "Cantos parecidos" race for that file, and the
  // order of their numbers in the request changes from run to run, also in the current app.
  await search(page, 'callimedusa atelopoides');
  await page.waitForTimeout(GATHERED_MS);
  await page.fill('#busca', sci.toLowerCase());
  await page.locator(`#especies [data-sci="${sci}"]`).waitFor();
  await page.click(`#especies [data-sci="${sci}"]`);
  await speciesReady(page);
  await page.waitForTimeout(GATHERED_MS);
}

/**
 * Opens every fold and passes by the whole screen, so that what is lazy is there, then goes up. By
 * default the page of a species.
 */
export async function showEverything(page: Page, selector = '#tela-especie') {
  await page.locator(selector).evaluate((screen) => {
    for (const details of screen.querySelectorAll('details')) {
      details.open = true;
    }
  });
  const height = await page.locator(selector).evaluate((screen) => screen.scrollHeight);
  for (let top = 0; top <= height; top += 300) {
    await scrollTo(page, selector, top);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1500);
  await scrollTo(page, selector, 0);
}
