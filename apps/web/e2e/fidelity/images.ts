// Screenshots and their comparison, done in a blank page so that no package is needed.

import type { Browser, Page } from '@playwright/test';

// From "Como os revisores conferem": the most a colour of a pixel may differ, out of 255.
export const TOLERANCE = 8;

// Chosen values: how long to insist on two identical captures in a row.
const ATTEMPTS = 8;
const BETWEEN_MS = 150;

/** A screenshot taken after the picture stopped changing, or the last one if it never does. */
export async function capture(page: Page): Promise<Buffer> {
  let previous = await page.screenshot();
  for (let i = 0; i < ATTEMPTS; i++) {
    await page.waitForTimeout(BETWEEN_MS);
    const next = await page.screenshot();
    if (next.equals(previous)) {
      return next;
    }
    previous = next;
  }
  return previous;
}

export type ImageComparison = {
  /** Largest difference of one colour in one pixel. */
  max: number;
  /** Pixels that differ more than TOLERANCE. */
  over: number;
  /** PNG with the current app, the new one and the painted difference, side by side. */
  sideBySide: Buffer;
};

export async function compareImages(
  browser: Browser,
  current: Buffer,
  next: Buffer,
): Promise<ImageComparison> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const result = await page.evaluate(
    async ({ a, b, tolerance }) => {
      const decode = async (png: string) =>
        createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const [left, right] = await Promise.all([decode(a), decode(b)]);
      const width = Math.max(left.width, right.width);
      const height = Math.max(left.height, right.height);
      const pixels = (image: ImageBitmap) => {
        const canvas = new OffscreenCanvas(width, height);
        const drawing = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
        drawing.drawImage(image, 0, 0);
        return drawing.getImageData(0, 0, width, height);
      };
      const one = pixels(left);
      const two = pixels(right);
      const painted = new ImageData(width, height);
      let max = 0;
      let over = 0;
      for (let i = 0; i < one.data.length; i += 4) {
        let most = 0;
        for (let c = 0; c < 4; c++) {
          most = Math.max(most, Math.abs((one.data[i + c] ?? 0) - (two.data[i + c] ?? 0)));
        }
        max = Math.max(max, most);
        over += most > tolerance ? 1 : 0;
        // Red: fails. Yellow: differs within the tolerance. Grey: the same.
        const faded = ((one.data[i] ?? 0) + (one.data[i + 1] ?? 0) + (one.data[i + 2] ?? 0)) / 9;
        const colour =
          most > tolerance ? [255, 0, 0] : most > 0 ? [255, 220, 0] : [faded, faded, faded];
        painted.data.set([...colour, 255], i);
      }
      const gap = 12;
      const canvas = document.createElement('canvas');
      canvas.width = width * 3 + gap * 2;
      canvas.height = height;
      const drawing = canvas.getContext('2d') as CanvasRenderingContext2D;
      drawing.fillStyle = 'magenta';
      drawing.fillRect(0, 0, canvas.width, height);
      drawing.drawImage(left, 0, 0);
      drawing.drawImage(right, width + gap, 0);
      drawing.putImageData(painted, (width + gap) * 2, 0);
      const png = canvas.toDataURL('image/png').split(',')[1] as string;
      // Different sizes never pass, whatever the colours of the common part.
      const sameSize = left.width === right.width && left.height === right.height;
      return { max, over: sameSize ? over : Math.max(over, 1), png };
    },
    { a: current.toString('base64'), b: next.toString('base64'), tolerance: TOLERANCE },
  );
  await context.close();
  return { max: result.max, over: result.over, sideBySide: Buffer.from(result.png, 'base64') };
}
