// The first screen (P3 of the E2 spec): the new app beside the current one, at the same sizes.

import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type SiteServer, startSiteServer } from '../scripts/serve-site.ts';
import { fillStorage, STORED_DATA, type StoredData } from './stored-data';

const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
const NEW_APP = '/coaxo/';
// Held for ever: both apps stay in the "loading" state.
const MODEL_FILES = /\/modelo\/(ouvido\.onnx|lugar\.onnx|cabeca\.bin)(\?|$)/;

// Neither app may register a worker here: the current one would serve from its cache.
test.use({ serviceWorkers: 'block' });

let legacy: SiteServer;
let legacyAddress: string;

test.beforeAll(async () => {
  legacy = await startSiteServer({ siteDir: LEGACY_DIR, port: 0 });
  legacyAddress = `http://127.0.0.1:${(legacy.server.address() as AddressInfo).port}/coaxo/`;
});

test.afterAll(async () => {
  legacy.server.closeAllConnections();
  await new Promise((done) => legacy.server.close(done));
});

async function open(page: Page, address: string): Promise<void> {
  // The current app downloads the models in a worker, which only the context sees.
  await page.context().route(MODEL_FILES, () => undefined);
  await page.goto(address);
  await page.locator('#mata .frente-da-mata').waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The frog takes its size with a transition: measure it once it arrived.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => !(a instanceof CSSTransition) || a.playState !== 'running'),
  );
}

/** What the first screen shows: the drawings, and the place and look of each element. */
function readScreen(page: Page) {
  return page.evaluate(() => {
    const colors = getComputedStyle(document.documentElement);
    // The new drawings name their colors: put the values back to compare the markup.
    const value = (text: string) =>
      text.replace(/var\((--[\w-]+)\)/g, (_, name: string) => colors.getPropertyValue(name).trim());
    const drawing = (svg: Element) => [
      svg.getAttribute('viewBox'),
      ...[...svg.querySelectorAll('*')].map((node) =>
        [
          node.localName,
          ...[...node.attributes]
            .filter((a) => a.name !== 'class')
            .map((a) => `${a.name}=${value(a.value)}`)
            .sort(),
        ].join(' '),
      ),
    ];
    const selectors = [
      '#tela-ouvir',
      '#mata',
      '.fundo-da-mata',
      '.fundo-da-mata > svg',
      '.frente-da-mata > svg',
      '#botao',
      '.toca',
      '.toca > svg',
      '.toca .tampa',
      '.toca .olho',
      '.toca .papo',
      '#rotulo',
      '.convite',
      '.convite h1',
      '#dica',
      '.saber',
      '.tres i',
      '#fotografar',
      '#fotografar svg',
      '#mais',
      '#mais svg',
    ];
    const properties = [
      'display',
      'position',
      'color',
      'font-family',
      'font-size',
      'font-weight',
      'line-height',
      'text-align',
      'background-image',
      'background-color',
      'box-shadow',
      'filter',
      'transform',
      'translate',
      'opacity',
      'transition-duration',
      'animation-duration',
      'animation-delay',
      'animation-timing-function',
      'animation-direction',
      'transform-origin',
      'z-index',
      'pointer-events',
      'text-decoration-line',
      'text-underline-offset',
    ];
    return {
      drawings: [...document.querySelectorAll('#mata svg')].map(drawing),
      elements: selectors.flatMap((selector) =>
        [...document.querySelectorAll(selector)].map((element) => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          const moving = element.matches('.fundo-da-mata > svg, .frente-da-mata > svg');
          return {
            selector,
            // The wind moves the leaves: their box depends on the instant.
            box: moving ? null : [box.x, box.y, box.width, box.height].map(Math.round),
            style: Object.fromEntries(
              properties
                .filter((p) => !(moving && p === 'transform'))
                .map((p) => [p, style.getPropertyValue(p)]),
            ),
          };
        }),
      ),
      u: document.querySelector<HTMLElement>('#botao')?.style.getPropertyValue('--u'),
    };
  });
}

for (const [width, height] of [
  [390, 844],
  [1280, 800],
  [320, 568],
  [700, 900],
  [844, 390],
] as const) {
  test(`is the first screen of the current app at ${width}x${height}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, NEW_APP);
    const other = await context.newPage();
    await other.setViewportSize({ width, height });
    await open(other, legacyAddress);

    const current = await readScreen(other);
    expect(current.drawings.length).toBeGreaterThan(5);
    expect(await readScreen(page)).toEqual(current);
  });
}

/** An album with one encounter with each of this many species. */
const albumOf = (species: number): StoredData => ({
  ...STORED_DATA,
  encounters: Array.from({ length: species }, (_, i) => ({
    id: i + 1,
    sci: `Invented species ${i}`,
    quando: i,
    lugar: null,
    como: 'visto',
  })) as StoredData['encounters'],
});

for (const [species, pairs] of [
  [0, 0],
  [1, 1],
  [12, 12],
  [13, 12],
] as const) {
  test(`lights ${pairs} pairs of eyes with ${species} species, as the current app`, async ({
    page,
    context,
  }) => {
    const other = await context.newPage();
    // Each app is on its own port, with a database of its own.
    for (const [one, address] of [
      [page, NEW_APP],
      [other, legacyAddress],
    ] as const) {
      await open(one, address);
      await fillStorage(one, albumOf(species));
      await open(one, address);
      await expect(one.locator('#mata .outro')).toHaveCount(pairs);
    }
    const eyes = (one: Page) =>
      one.locator('#mata .outro').evaluateAll((all) =>
        all.map((pair) => {
          const { left, top, width } = (pair as HTMLElement).style;
          const box = pair.getBoundingClientRect();
          return [left, top, width, Math.round(box.x), Math.round(box.width)];
        }),
      );
    const places = (all: (string | number)[][]) => all.map((one) => one.slice(3));
    expect(places(await eyes(page))).toEqual(places(await eyes(other)));
  });
}

test('with a database that does not open, draws the forest of an empty album', async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('closed', 'InvalidStateError');
    };
  });
  await open(page, NEW_APP);
  await expect(page.locator('#mata .outro')).toHaveCount(0);
});

test('draws the forest again only once after the window changes size', async ({ page }) => {
  await open(page, NEW_APP);
  await page.evaluate(() => {
    const counter = { drawn: 0 };
    Object.assign(window, { counter });
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.matches('.fundo-da-mata')) {
            counter.drawn += 1;
          }
        }
      }
    }).observe(document.querySelector('#mata') as Element, { childList: true });
  });
  const drawn = () =>
    page.evaluate(() => (window as unknown as { counter: { drawn: number } }).counter.drawn);

  for (const width of [500, 600, 700]) {
    await page.setViewportSize({ width, height: 844 });
  }
  await expect.poll(drawn).toBe(1);
  // Longer than the 140 ms the app waits, to catch a second drawing.
  await page.waitForTimeout(500);
  expect(await drawn()).toBe(1);
  await expect(page.locator('#mata .longe')).toHaveAttribute('width', '700');
});

test('waits 140 ms after the last change of size to draw the forest again', async ({ page }) => {
  await page.clock.install();
  await open(page, NEW_APP);
  // From here on time only passes when the test says so.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.evaluate(() => {
    const counter = { drawn: 0, resized: 0 };
    Object.assign(window, { counter });
    addEventListener('resize', () => {
      counter.resized += 1;
    });
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.matches('.fundo-da-mata')) {
            counter.drawn += 1;
          }
        }
      }
    }).observe(document.querySelector('#mata') as Element, { childList: true });
  });
  const counter = () =>
    page.evaluate(
      () => (window as unknown as { counter: { drawn: number; resized: number } }).counter,
    );
  /** Changes the width and waits for the page to hear of it. */
  const resize = async (width: number) => {
    const { resized } = await counter();
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(async () => (await counter()).resized).toBeGreaterThan(resized);
  };

  await resize(500);
  await page.clock.runFor(100);
  await resize(600);
  await page.clock.runFor(139);
  expect((await counter()).drawn).toBe(0);
  await page.clock.runFor(1);
  await expect.poll(async () => (await counter()).drawn).toBe(1);
  await page.clock.runFor(1000);
  expect((await counter()).drawn).toBe(1);
  await expect(page.locator('#mata .longe')).toHaveAttribute('width', '600');
});

test('"Mais" says the app is still opening', async ({ page }) => {
  await open(page, NEW_APP);
  await expect(page.locator('#botao')).toBeDisabled();
  await page.getByRole('button', { name: 'Mais' }).click();
  await expect(page.locator('#recado')).toHaveText('Espere um instante: o app ainda está abrindo.');
});

const eyesOfTheFrog = (page: Page) =>
  page.locator('#botao').evaluate((button: HTMLElement) => ({
    x: button.style.getPropertyValue('--ox'),
    y: button.style.getPropertyValue('--oy'),
  }));

test.describe('the gaze of the frog', () => {
  test('stays still without a model, then follows the mouse and blinks', async ({ page }) => {
    await page.clock.install();
    await open(page, NEW_APP);
    await page.mouse.move(10, 10);
    expect(await eyesOfTheFrog(page)).toEqual({ x: '', y: '' });

    // E8 marks the body when the model is ready.
    await page.evaluate(() => Object.assign(document.body.dataset, { pronto: '1' }));
    await page.mouse.move(20, 20);
    expect((await eyesOfTheFrog(page)).x).toMatch(/^-\d/);

    // With the random number fixed low, the next cycle blinks.
    await page.evaluate(() => Object.assign(Math, { random: () => 0 }));
    await page.clock.runFor(5600);
    await expect(page.locator('#botao')).toHaveClass(/(^| )pisca( |$)/);
    await page.clock.runFor(200);
    await expect(page.locator('#botao')).not.toHaveClass(/(^| )pisca( |$)/);
  });

  test('does nothing for who asked for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await open(page, NEW_APP);
    await page.evaluate(() => Object.assign(document.body.dataset, { pronto: '1' }));
    await page.mouse.move(20, 20);
    await page.clock.runFor(30_000);
    expect(await eyesOfTheFrog(page)).toEqual({ x: '', y: '' });
    await expect(page.locator('#botao')).not.toHaveClass(/pisca/);
  });
});
