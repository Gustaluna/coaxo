// The fixed conditions of "Como os revisores conferem": the two apps are opened in the same way,
// so that whatever differs between them comes from the apps themselves.

import type { Browser, BrowserContext, Page } from '@playwright/test';
import { fakeAnswer } from '../fake-internet.ts';

export type Size = { width: number; height: number };

export type Conditions = {
  size: Size;
  model: 'loading' | 'ready';
  motion: boolean;
  redLight: boolean;
  webgl: boolean;
  offline: boolean;
};

export type OpenApp = {
  context: BrowserContext;
  page: Page;
  /** Waits until the app stops changing: hydration, requests, fonts, images and elements. */
  settle(): Promise<void>;
  /** Requests to other addresses, all of them answered by the fake internet. */
  external: string[];
  /** Uncaught errors of the page. */
  errors: string[];
};

// Chosen values: any instant and seed do, as long as both apps get the same ones.
const NOW = new Date('2026-12-31T21:00:00-03:00');
const SEED = 20261231;

const QUIET_MS = 300;
// Chosen ceiling: something that never stops moving is then captured as it is, and compared.
const SETTLE_LIMIT_MS = 10_000;

// Held for ever, so that both apps stay in the "loading" state.
const MODEL_FILES = /\/modelo\/(ouvido\.onnx|lugar\.onnx|cabeca\.bin)$/;

/** Runs in the page before the app: same random numbers, and no WebGL or internet if asked. */
function prepare({ seed, webgl, offline }: { seed: number; webgl: boolean; offline: boolean }) {
  // mulberry32: small and good enough to give both apps the same sequence.
  let state = seed;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (!webgl) {
    const getContext = HTMLCanvasElement.prototype.getContext as (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) => unknown;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      return /webgl/.test(String(args[0])) ? null : getContext.apply(this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  }
  if (offline) {
    Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
  }
}

/**
 * Runs in the page before the app: notes every animation seen in any frame, so that a short one is
 * not lost between two readings. The name of the animation is left out: CSS Modules changes it.
 */
function watchAnimations() {
  const seen = new Map<string, number>();
  Object.assign(window, { fidelityAnimations: seen });
  const sample = () => {
    const now = new Map<string, Set<Element | null>>();
    for (const animation of document.getAnimations()) {
      const effect = animation.effect as KeyframeEffect | null;
      if (!effect) {
        continue;
      }
      const { delay, duration, iterations, direction, fill, easing } = effect.getTiming();
      const description = JSON.stringify({
        kind: animation.constructor.name,
        pseudo: effect.pseudoElement,
        delay,
        duration,
        iterations,
        direction,
        fill,
        easing,
        keyframes: effect.getKeyframes(),
      });
      const targets = now.get(description) ?? new Set();
      now.set(description, targets.add(effect.target));
    }
    // The most elements running it at once: rebuilding a drawing does not count them twice.
    for (const [description, targets] of now) {
      seen.set(description, Math.max(seen.get(description) ?? 0, targets.size));
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

/** Opens one app under the fixed conditions and waits for it to be still. */
export async function openApp(
  browser: Browser,
  url: string,
  conditions: Conditions,
): Promise<OpenApp> {
  const context = await browser.newContext({
    viewport: conditions.size,
    locale: 'pt-BR',
    timezoneId: 'America/Recife',
    serviceWorkers: 'block',
    reducedMotion: conditions.motion ? 'no-preference' : 'reduce',
  });
  const external: string[] = [];
  const isHeld = (url: string) =>
    conditions.model === 'loading' && MODEL_FILES.test(new URL(url).pathname);
  await context.route('**/*', (route) => {
    const address = new URL(route.request().url());
    if (address.hostname !== '127.0.0.1') {
      external.push(address.href);
      // "offline" is the internet out of reach: the app itself still loads, as from its cache.
      return conditions.offline ? route.abort('internetdisconnected') : fakeAnswer(route);
    }
    if (isHeld(address.href)) {
      return undefined;
    }
    return route.continue();
  });

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  const pending = new Set<unknown>();
  page.on('request', (request) => {
    // A sound keeps its request open while it plays.
    if (!isHeld(request.url()) && request.resourceType() !== 'media') {
      pending.add(request);
    }
  });
  page.on('requestfinished', (request) => pending.delete(request));
  page.on('requestfailed', (request) => pending.delete(request));

  await page.clock.setFixedTime(NOW);
  await page.addInitScript(prepare, {
    seed: SEED,
    webgl: conditions.webgl,
    offline: conditions.offline,
  });
  if (conditions.motion) {
    await page.addInitScript(watchAnimations);
  }

  const settle = async () => {
    const limit = Date.now() + SETTLE_LIMIT_MS;
    let quietSince = Date.now();
    while (Date.now() < limit && Date.now() - quietSince < QUIET_MS) {
      await page.waitForTimeout(50);
      if (pending.size > 0) {
        quietSince = Date.now();
      }
    }
    await page.evaluate(
      async ({ quiet, most }) => {
        const images = [...document.images].filter((i) => i.checkVisibility() && !i.complete);
        const loaded = images.map((image) => image.decode().catch(() => undefined));
        const ready = Promise.all([document.fonts.ready, ...loaded]);
        await Promise.race([ready, new Promise((done) => setTimeout(done, most))]);
        await new Promise<void>((done) => {
          let timer = setTimeout(finish, quiet);
          const ceiling = setTimeout(finish, most);
          const observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(finish, quiet);
          });
          observer.observe(document, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
          });
          function finish() {
            clearTimeout(timer);
            clearTimeout(ceiling);
            observer.disconnect();
            done();
          }
        });
      },
      { quiet: QUIET_MS, most: SETTLE_LIMIT_MS },
    );
  };

  await page.goto(url);
  // The exported page is visible before React answers to clicks: a tap made too early is lost.
  await page.waitForFunction(() => {
    if (!document.querySelector('script[src*="/_next/"]')) {
      return true;
    }
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
  if (conditions.model === 'ready') {
    // The new app has no data-pronto before E8: its model of the place is what is open.
    await page.locator('body[data-pronto], body[data-place-ready]').waitFor({ timeout: 60_000 });
  }
  await settle();
  if (conditions.redLight) {
    await page.evaluate(() => document.documentElement.setAttribute('data-vermelha', ''));
    await settle();
  }
  return { context, page, settle, external, errors };
}
