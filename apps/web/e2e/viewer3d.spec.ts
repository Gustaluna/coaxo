// The 3D viewer in the browser, drawn by software (SwiftShader): the scene against bicho3d.js
// pixel by pixel, and the stage of the new app.

import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';

const NEW_APP = '/coaxo/';
const SOURCES = resolve(import.meta.dirname, '../src');
const LEGACY = resolve(import.meta.dirname, '../../legacy');

test.use({
  launchOptions: {
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
});

/**
 * A blank page on the address of the app, with bicho3d.js and the sources of src/ served beside the
 * shared models, so both draw with the same browser.
 */
async function openBench(page: Page): Promise<void> {
  const script = (body: string) => ({ body, contentType: 'text/javascript' });
  await page.route('**/coaxo/bench', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta charset="utf-8"><style>
        @font-face { font-family: "Alegreya Sans"; font-weight: 700 900;
          src: url("fontes/alegreya-sans-700.woff2"); }
        body { margin: 0 } canvas { display: block }</style><body></body>`,
    }),
  );
  await page.route('**/coaxo/legacy-bicho3d.js', (route) =>
    route.fulfill(script(readFileSync(resolve(LEGACY, 'bicho3d.js'), 'utf8'))),
  );
  await page.route('**/coaxo/source/**', (route) => {
    const path = route.request().url().split('/coaxo/source/')[1];
    const source = readFileSync(resolve(SOURCES, `${path}.ts`), 'utf8');
    return route.fulfill(script(stripTypeScriptTypes(source)));
  });
  await page.goto(`${NEW_APP}bench`);
  await page.evaluate(() => document.fonts.load('900 122px "Alegreya Sans"'));
}

type Options = {
  items: { name: string; mm: number; sings?: boolean }[];
  scale?: boolean;
  turn?: number;
  tilt?: number;
};
type Pose = { az: number; el: number; middle: number[]; radius: number };

/** Draws the same scene with both apps and returns one picture of each, per pose asked. */
async function drawBoth(
  page: Page,
  options: Options,
  box: [number, number],
  poses: ([number, Pose | null] | null)[] = [null],
): Promise<[Buffer, Buffer][]> {
  await page.evaluate(
    async ([options, [width, height]]) => {
      // Addresses served by the routes above, unknown to the compiler.
      const legacyUrl = '/coaxo/legacy-bicho3d.js';
      const newUrl = '/coaxo/source/viewer3d/scene';
      const legacy = await import(legacyUrl);
      const { createScene } = await import(newUrl);
      const canvas = (id: string) => {
        const element = document.createElement('canvas');
        element.id = id;
        element.style.cssText = `width:${width}px;height:${height}px`;
        document.body.append(element);
        return element;
      };
      document.body.replaceChildren();
      const items = options.items;
      const scenes = window as unknown as Record<string, unknown>;
      scenes.legacyScene = await legacy.cena3d(canvas('legacy'), {
        itens: items.map(({ name, mm, sings }) => ({ nome: name, mm, papo: sings })),
        escala: options.scale,
        giro: options.turn,
        altura: options.tilt,
      });
      scenes.newScene = await createScene(canvas('new'), options);
    },
    [options, box] as const,
  );
  const pictures: [Buffer, Buffer][] = [];
  for (const pose of poses) {
    if (pose) {
      await page.evaluate(([part, view]) => {
        const scenes = window as unknown as {
          legacyScene: { acender(part: number, view: unknown): void };
          newScene: { highlight(part: number, view: unknown): void };
        };
        const legacyView = view && {
          az: view.az,
          el: view.el,
          meio: view.middle,
          raio: view.radius,
        };
        scenes.legacyScene.acender(part, legacyView);
        scenes.newScene.highlight(part, view ?? undefined);
      }, pose);
    }
    // Two frames: one for the observers, one for the drawing.
    await page.waitForTimeout(150);
    pictures.push([
      await page.locator('#legacy').screenshot(),
      await page.locator('#new').screenshot(),
    ]);
  }
  await page.evaluate(() => {
    const scenes = window as unknown as Record<string, { parar?(): void; stop?(): void }>;
    scenes.legacyScene?.parar?.();
    scenes.newScene?.stop?.();
  });
  return pictures;
}

/** The parts of the body of each group, with the camera of each one, from grupos.js. */
function legacyParts(): Record<string, [string, number, Record<string, unknown>][]> {
  const source = readFileSync(resolve(LEGACY, 'grupos.js'), 'utf8');
  const start = source.indexOf('const PARTES = ');
  const end = source.indexOf('\n};', start) + 3;
  return new Function(`${source.slice(start, end)}\nreturn PARTES;`)();
}

const SCENES: [string, Options, [number, number]][] = [
  [
    'the three figures',
    {
      items: [
        { name: 'sapo', mm: 60 },
        { name: 'ra', mm: 60 },
        { name: 'perereca', mm: 60 },
      ],
      turn: 0.1,
      tilt: 0.26,
    },
    [390, 172],
  ],
  [
    'the smallest, on the coin',
    { items: [{ name: 'sapo', mm: 7.1 }], scale: true, turn: 0.25, tilt: 0.5 },
    [390, 304],
  ],
  [
    'the largest, beside the coin and the ruler',
    { items: [{ name: 'ra', mm: 340 }], scale: true, turn: 0.2, tilt: 0.32 },
    [390, 304],
  ],
  [
    'male and female with the sac',
    {
      items: [
        { name: 'perereca', mm: 45, sings: true },
        { name: 'perereca', mm: 55 },
      ],
      scale: true,
      turn: 0.12,
      tilt: 0.42,
    },
    [700, 320],
  ],
];

test.describe('the same pixels as bicho3d.js', () => {
  // A still sac and a camera that jumps: nothing depends on the clock.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const [name, options, box] of SCENES) {
    test(name, async ({ page }) => {
      await openBench(page);
      for (const [legacy, mine] of await drawBoth(page, options, box)) {
        // An empty canvas would compare equal too.
        expect(legacy.length).toBeGreaterThan(3000);
        expect(mine.equals(legacy)).toBe(true);
      }
    });
  }

  for (const [group, parts] of Object.entries(legacyParts())) {
    test(`each part of ${group} lit, and cleared`, async ({ page }) => {
      await openBench(page);
      const poses = parts.map(([, part, view]): [number, Pose] => {
        const { az, el, meio, raio } = view as unknown as Record<'az' | 'el' | 'raio', number> & {
          meio: number[];
        };
        return [part, { az, el, middle: meio, radius: raio }];
      });
      const pictures = await drawBoth(
        page,
        { items: [{ name: group, mm: 60 }], turn: 0.62, tilt: 0.3 },
        [390, 304],
        // As it opens, each part lit, and cleared again.
        [null, ...poses, [-1, null]],
      );
      expect(pictures.length).toBe(parts.length + 2);
      // Lighting a part changes the picture, so equal pictures mean something.
      expect(pictures[1]?.[0].equals(pictures[0]?.[0] as Buffer)).toBe(false);
      for (const [legacy, mine] of pictures) {
        expect(mine.equals(legacy)).toBe(true);
      }
    });
  }
});

const trio = (page: Page) => page.locator('[data-palco="trio"]');

async function openGroups(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();
  // The first scene drawn by software can take long on a loaded computer.
  await expect(trio(page)).toHaveClass(/\bpronto\b/, { timeout: 30_000 });
}

/** The canvas once it has stopped changing (the fade in lasts half a second). */
async function settled(canvas: Locator): Promise<Buffer> {
  let previous = await canvas.screenshot();
  // Each picture of a scene drawn in software is slow, more so on a loaded computer.
  await expect
    .poll(
      async () => {
        const next = await canvas.screenshot();
        const same = next.equals(previous);
        previous = next;
        return same;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return previous;
}

test('dragging turns the model and hides the hint', async ({ page }) => {
  test.slow();
  await page.goto(NEW_APP);
  await openGroups(page);
  const canvas = trio(page).locator('canvas');
  const before = await settled(canvas);
  await expect(canvas).toHaveCSS('cursor', 'grab');
  await expect(canvas).toHaveCSS('touch-action', 'pan-y');

  const box = (await canvas.boundingBox()) as NonNullable<
    Awaited<ReturnType<Locator['boundingBox']>>
  >;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 10, { steps: 6 });
  await expect(canvas).toHaveCSS('cursor', 'grabbing');
  await page.mouse.up();

  await expect(trio(page)).toHaveClass(/\bgirou\b/);
  await expect(trio(page).locator('.gire')).toHaveCSS('opacity', '0');
  expect((await settled(canvas)).equals(before)).toBe(false);
});

test('the arrow keys turn the model', async ({ page }) => {
  test.slow();
  await page.goto(NEW_APP);
  await openGroups(page);
  const canvas = trio(page).locator('canvas');
  await canvas.focus();
  let previous = await settled(canvas);
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
    const next = await settled(canvas);
    expect(next.equals(previous), key).toBe(false);
    previous = next;
  }
  await expect(trio(page)).toHaveClass(/\bgirou\b/);
});

// As in the current app, less motion does not stop the spin of a flick: only a finger that stops
// before letting go leaves the model still.
test('with less motion, a drag that stops before release leaves the model still', async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(NEW_APP);
  await openGroups(page);
  const canvas = trio(page).locator('canvas');
  await expect(canvas).toHaveCSS('transition-property', 'none');
  const before = await settled(canvas);

  const box = (await canvas.boundingBox()) as NonNullable<
    Awaited<ReturnType<Locator['boundingBox']>>
  >;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 3 });
  // Longer than the 60 ms after which a release carries no speed.
  await page.waitForTimeout(200);
  await page.mouse.up();
  // Two frames: the last move is drawn in the one that follows it.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

  const released = await canvas.screenshot();
  expect(released.equals(before)).toBe(false);
  await page.waitForTimeout(600);
  expect((await canvas.screenshot()).equals(released)).toBe(true);
});

/** The still pictures, with their names and widths. */
const stillPictures = (page: Page) =>
  trio(page)
    .locator('img')
    .evaluateAll((images) =>
      images.map((image) => [
        image.getAttribute('alt'),
        image.getAttribute('src'),
        (image as HTMLImageElement).getBoundingClientRect().width,
      ]),
    );

const STILL = (width: number) => [
  ['sapo', '/coaxo/bichos3d/sapo.webp', width],
  ['rã', '/coaxo/bichos3d/ra.webp', width],
  ['perereca', '/coaxo/bichos3d/perereca.webp', width],
];

test('without WebGL the still pictures stand in', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind === 'webgl' ? null : Reflect.apply(original, this, [kind, ...rest]);
    } as typeof original;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(NEW_APP);
  await page.getByRole('button', { name: 'Sapo, rã ou perereca?' }).click();

  await expect(trio(page)).toHaveClass(/\bparado\b/);
  await expect(trio(page).locator('canvas')).toHaveCount(0);
  await expect(trio(page).locator('.gire')).toBeHidden();
  // The stage is 390 px: (390 - 40) / 225 = 1.556, times 72 mm.
  expect(await stillPictures(page)).toEqual(STILL(112));
});

test('losing the graphics card leaves the still pictures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(NEW_APP);
  await openGroups(page);
  await trio(page)
    .locator('canvas')
    .evaluate((canvas) => {
      const context = (canvas as HTMLCanvasElement).getContext('webgl');
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    });

  await expect(trio(page)).toHaveClass(/\bparado\b/);
  expect(await stillPictures(page)).toEqual(STILL(112));
});

test('opening and leaving the page 20 times leaves no scene behind', async ({ page }) => {
  // Twenty scenes drawn by software are slow.
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const contexts = new Set<WebGLRenderingContext>();
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      const context = Reflect.apply(original, this, [kind, ...rest]);
      if (kind === 'webgl' && context) {
        contexts.add(context);
      }
      return context;
    } as typeof original;
    Object.assign(window, {
      liveScenes: () => [...contexts].filter((context) => !context.isContextLost()).length,
    });
  });
  const live = () =>
    page.evaluate(() => (window as unknown as { liveScenes(): number }).liveScenes());
  await page.goto(NEW_APP);

  for (let i = 0; i < 20; i++) {
    await openGroups(page);
    // One per stage at most: a second one for the same stage would be a leak.
    expect(await live()).toBeLessThanOrEqual(await page.locator('[data-palco]').count());
    await page.getByRole('button', { name: '‹ Voltar' }).click();
    await expect.poll(live).toBe(0);
  }
});
