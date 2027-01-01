import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForestBack, ForestFront } from '@/home/Forest';
import { plantForest } from '@/home/forest-shapes';
import { TreeFrog } from '@/home/TreeFrog';
import { LEGACY_DIR } from '../lib/legacy-source';
import { tags } from './legacy-drawing';

type Mata = {
  plantar(el: unknown, button: unknown, albumCount: number): void;
  perereca(): string;
};
const loadLegacy = () => import(resolve(LEGACY_DIR, 'mata.js')) as Promise<Mata>;

/** Runs plantar() of mata.js on a stand-in page and returns what it wrote. */
async function legacyForest(width: number, height: number, albumCount: number) {
  const made: { className: string; innerHTML: string }[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const element = { className: '', innerHTML: '' };
      made.push(element);
      return element;
    },
  });
  const variables: Record<string, string> = {};
  const mata = {
    clientWidth: width,
    clientHeight: height,
    querySelectorAll: () => [],
    prepend: () => undefined,
    append: () => undefined,
  };
  const button = {
    style: {
      setProperty: (name: string, value: string) => Object.assign(variables, { [name]: value }),
    },
  };
  (await loadLegacy()).plantar(mata, button, albumCount);
  const markup = made.map((e) => `<div class="${e.className}">${e.innerHTML}</div>`).join('');
  return { markup, u: variables['--u'] };
}

afterEach(() => vi.unstubAllGlobals());

// The sizes of the spec, then a wide one that reaches the largest frog.
const SIZES = [
  [390, 844],
  [1280, 800],
  [320, 568],
  [700, 900],
  [844, 390],
  [2560, 1440],
] as const;

describe.each(SIZES)('forest at %ix%i', (width, height) => {
  it.each([0, 1, 12, 13])('draws what mata.js draws with %i in the album', async (albumCount) => {
    const current = await legacyForest(width, height, albumCount);
    const scene = plantForest(width, height, albumCount);
    const markup =
      renderToStaticMarkup(createElement(ForestBack, { scene })) +
      renderToStaticMarkup(createElement(ForestFront, { scene }));

    expect(tags(markup)).toEqual(tags(current.markup));
    expect(scene.scale.toFixed(3)).toBe(current.u);
  });
});

describe('the eyes of the album', () => {
  it.each([
    [0, 0],
    [1, 1],
    [12, 12],
    [13, 12],
  ])('lights %i species as %i pairs', (albumCount, pairs) => {
    expect(plantForest(390, 844, albumCount).peekers).toHaveLength(pairs);
  });
});

describe('tree frog', () => {
  it('is the drawing of perereca()', async () => {
    const current = (await loadLegacy()).perereca();
    expect(tags(renderToStaticMarkup(createElement(TreeFrog)))).toEqual(tags(current));
  });
});
