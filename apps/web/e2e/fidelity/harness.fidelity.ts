// Proves that the command catches what it should. Both sides are the current app, so these tests do
// not depend on the state of the new one; the changes are made on the open page of the second side.

import { expect, type Page, test } from '@playwright/test';
import { compare, currentAddress, type Scene } from './harness.ts';

const SIZE = { width: 390, height: 844 };

// A flat colour of our own on both sides, so that one level more is exactly one level more.
const paintNav = (page: Page, red: number) =>
  page.evaluate((value) => {
    const nav = document.querySelector('nav') as HTMLElement;
    nav.style.background = `rgb(${value}, 100, 100)`;
  }, red);

const HOME: Scene = { name: 'home', steps: (page) => paintNav(page, 100) };
const MOVING: Scene = { name: 'home-moving', motion: true, steps: async () => undefined };
const GROUPS: Scene = {
  name: 'groups',
  steps: async (page) => {
    await page.click('[data-grupos]');
    await page.locator('#tela-grupos h1').waitFor();
  },
};

type Case = {
  title: string;
  scene: Scene;
  change?: (page: Page) => Promise<unknown>;
  /** Pattern that some difference must match; without it, nothing may differ. */
  caught?: RegExp;
};

const CASES: Case[] = [
  { title: 'the same app has no difference', scene: HOME },
  { title: 'the same animations have no difference', scene: MOVING },
  { title: 'a colour 8 levels away passes', scene: HOME, change: (page) => paintNav(page, 108) },
  {
    title: 'a colour 9 levels away fails',
    scene: HOME,
    change: (page) => paintNav(page, 109),
    caught: /^image /,
  },
  {
    title: 'a changed text fails',
    scene: HOME,
    change: (page) =>
      page.evaluate(() => {
        const title = document.querySelector('h1') as HTMLElement;
        title.textContent = 'Quem está cantando!';
      }),
    caught: /^innerText of main$/,
  },
  {
    title: 'a changed aria-label fails',
    scene: HOME,
    change: (page) =>
      page.evaluate(() => {
        document.querySelector('#abrir-ajustes')?.setAttribute('aria-label', 'Opções');
      }),
    caught: /^ariaSnapshot of header$/,
  },
  {
    title: 'a changed animation duration fails',
    scene: MOVING,
    change: (page) =>
      page.evaluate(() => {
        const [animation] = document.getAnimations();
        if (!animation?.effect) {
          throw new Error('The first screen should have animations');
        }
        animation.effect.updateTiming({ duration: 12345 });
      }),
    caught: /^animations$/,
  },
  {
    title: 'a changed scroll position fails',
    scene: GROUPS,
    change: (page) =>
      page.evaluate(() => {
        document.querySelector('#tela-grupos')?.scrollTo({ top: 40, behavior: 'instant' });
      }),
    caught: /^scroll$/,
  },
];

for (const { title, scene, change, caught } of CASES) {
  test(`harness: ${title}`, async ({ browser }) => {
    const differences = await compare(browser, {
      // One folder per case: they run at the same time and would overwrite each other's images.
      group: `harness/${title.replaceAll(' ', '-')}`,
      scene,
      size: SIZE,
      current: currentAddress,
      next: currentAddress,
      change,
    });
    const names = differences.map((difference) => difference.what);
    if (caught) {
      expect(names).toContainEqual(expect.stringMatching(caught));
    } else {
      expect(differences).toEqual([]);
    }
  });
}
