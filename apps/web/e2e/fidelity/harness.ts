// compareScenes: makes the same actions on the current app and on the new one and compares what
// each shows. Every delivery writes its own *.fidelity.ts and does not change this folder's harness.

import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { type Conditions, type OpenApp, openApp, type Size } from './conditions.ts';
import { capture, compareImages } from './images.ts';
import { readScreen, visibleOutsideParts } from './read-screen.ts';

export type { Size } from './conditions.ts';

export type Scene = {
  /** kebab-case, names the images. */
  name: string;
  /** Same actions on both apps, by the marks of the current one. */
  steps(page: Page): Promise<void>;
  /** Default: 390x844 and 1280x800. */
  sizes?: Size[];
  /** 'loading' never answers the three model files. */
  model?: 'loading' | 'ready';
  /** true: compares the animations instead of the image. */
  motion?: boolean;
  redLight?: boolean;
  webgl?: boolean;
  offline?: boolean;
  /** Scrolls and captures until the end of the screen. */
  wholeScreen?: boolean;
};

export type Difference = { what: string; current: unknown; next: unknown };

const DEFAULT_SIZES: Size[] = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const RESULTS = resolve(import.meta.dirname, '../../test-results/fidelity');

export const newAddress = `http://127.0.0.1:${process.env.FIDELITY_NEW_PORT || '4173'}/coaxo/`;
export const currentAddress = `http://127.0.0.1:${
  process.env.FIDELITY_LEGACY_PORT || '4174'
}/coaxo/`;

// What scrolls: the sheet when it is open, otherwise the screen that is shown. A list of selectors
// would give the screen even with the sheet open, since it comes first in the document.
const scroller = async (page: Page) => {
  const sheet = page.locator('#folha[open]');
  return (await sheet.count()) > 0 ? sheet : page.locator('body > main > section:visible').first();
};

/** One capture, or one for each screenful until the end of what scrolls. */
async function captureAll(app: OpenApp, wholeScreen: boolean): Promise<Buffer[]> {
  const images = [await capture(app.page)];
  if (!wholeScreen) {
    return images;
  }
  const area = await scroller(app.page);
  const start = await area.evaluate((element) => element.scrollTop);
  for (;;) {
    const moved = await area.evaluate((element) => {
      const before = element.scrollTop;
      // The padding is where the header and the tabs cover the screen: nothing is skipped under them.
      const { paddingTop, paddingBottom } = getComputedStyle(element);
      const covered = Number.parseFloat(paddingTop) + Number.parseFloat(paddingBottom);
      const step = Math.max(Math.floor(element.clientHeight - covered), 100);
      element.scrollTo({ top: before + step, behavior: 'instant' });
      return element.scrollTop > before;
    });
    if (!moved) {
      break;
    }
    await app.settle();
    images.push(await capture(app.page));
  }
  await area.evaluate((element, top) => element.scrollTo({ top, behavior: 'instant' }), start);
  await app.settle();
  return images;
}

export type Comparison = {
  group: string;
  scene: Scene;
  size: Size;
  current: string;
  next: string;
  /** Changes the page of the second side after the steps: proves that the change is caught. */
  change?: (page: Page) => Promise<unknown>;
};

/** Runs one scene on both addresses, saves the images and returns everything that differs. */
export async function compare(browser: Browser, comparison: Comparison): Promise<Difference[]> {
  const { group, scene, size } = comparison;
  const conditions: Conditions = {
    size,
    model: scene.model ?? 'loading',
    motion: scene.motion ?? false,
    redLight: scene.redLight ?? false,
    webgl: scene.webgl ?? true,
    offline: scene.offline ?? false,
  };
  const run = async (url: string, change?: Comparison['change']) => {
    const app = await openApp(browser, url, conditions);
    try {
      await scene.steps(app.page);
      await app.settle();
      if (change) {
        await change(app.page);
        await app.settle();
      }
      const reading = await readScreen(app.page, conditions.motion);
      const outside = await visibleOutsideParts(app.page);
      const images = conditions.motion ? [] : await captureAll(app, scene.wholeScreen ?? false);
      reading['requests to other addresses'] = [...new Set(app.external)].sort();
      reading['page errors'] = app.errors;
      return { reading, outside, images };
    } finally {
      await app.context.close();
    }
  };

  const [current, next] = await Promise.all([
    run(comparison.current),
    run(comparison.next, comparison.change),
  ]);

  const differences: Difference[] = [];
  for (const what of Object.keys(current.reading)) {
    if (!isDeepStrictEqual(current.reading[what], next.reading[what])) {
      differences.push({ what, current: current.reading[what], next: next.reading[what] });
    }
  }
  for (const [side, outside] of Object.entries({ current: current.outside, new: next.outside })) {
    if (outside.length > 0) {
      differences.push({ what: `visible outside the parts (${side})`, current: [], next: outside });
    }
  }
  if (current.images.length !== next.images.length) {
    differences.push({
      what: 'number of screenfuls',
      current: current.images.length,
      next: next.images.length,
    });
  }

  const folder = resolve(RESULTS, group);
  await mkdir(folder, { recursive: true });
  const screenfuls = Math.max(current.images.length, next.images.length);
  for (let index = 0; index < screenfuls; index++) {
    // The side with fewer screenfuls repeats its last one, so that every pair is still saved.
    const image = (current.images[index] ?? current.images.at(-1)) as Buffer;
    const other = (next.images[index] ?? next.images.at(-1)) as Buffer;
    const part = screenfuls > 1 ? `-${index + 1}` : '';
    const name = `${scene.name}-${size.width}x${size.height}${part}.png`;
    const result = await compareImages(browser, image, other);
    await writeFile(resolve(folder, name), result.sideBySide);
    if (result.over > 0) {
      differences.push({
        what: `image ${name}`,
        current: 'no pixel over the tolerance',
        next: `${result.over} pixels over it, the largest by ${result.max}`,
      });
    }
  }
  return differences;
}

/** One test per scene and size. */
export function compareScenes(group: string, scenes: Scene[]): void {
  for (const scene of scenes) {
    for (const size of scene.sizes ?? DEFAULT_SIZES) {
      test(`${group}: ${scene.name} at ${size.width}x${size.height}`, async ({ browser }) => {
        const differences = await compare(browser, {
          group,
          scene,
          size,
          current: currentAddress,
          next: newAddress,
        });
        for (const difference of differences) {
          expect.soft(difference.next, difference.what).toEqual(difference.current);
        }
      });
    }
  }
}
