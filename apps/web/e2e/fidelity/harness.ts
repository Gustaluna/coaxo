// First version, made by P1: compares only the text of the screens. P8 brings the images, the
// reading for screen readers, the animations, the storage and the fixed conditions.

import { expect, type Page, test } from '@playwright/test';

export type Size = { width: number; height: number };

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

const DEFAULT_SIZES: Size[] = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

// Held for ever, so that both apps stay in the "loading" state.
const MODEL_FILES = /\/modelo\/(ouvido\.onnx|lugar\.onnx|cabeca\.bin)$/;

const address = (port: string) => `http://127.0.0.1:${port}/coaxo/`;

/** One test per scene and size. */
export function compareScenes(group: string, scenes: Scene[]): void {
  for (const scene of scenes) {
    for (const size of scene.sizes ?? DEFAULT_SIZES) {
      test(`${group}: ${scene.name} at ${size.width}x${size.height}`, async ({ browser }) => {
        const read = async (url: string) => {
          const context = await browser.newContext({
            viewport: size,
            locale: 'pt-BR',
            serviceWorkers: 'block',
          });
          if (scene.model !== 'ready') {
            await context.route(MODEL_FILES, () => undefined);
          }
          const page = await context.newPage();
          await page.goto(url);
          if (scene.model === 'ready') {
            await page.locator('body[data-pronto]').waitFor({ timeout: 60_000 });
          }
          await scene.steps(page);
          const text = await page.locator('main').innerText();
          await context.close();
          return text;
        };
        const current = await read(address(process.env.FIDELITY_LEGACY_PORT || '4174'));
        expect(await read(address(process.env.FIDELITY_NEW_PORT || '4173'))).toBe(current);
      });
    }
  }
}
