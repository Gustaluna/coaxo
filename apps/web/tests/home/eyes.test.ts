import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Eyes } from '@/home/Eyes';
import { LEGACY_DIR, readLegacy } from '../lib/legacy-source';
import { tags } from './legacy-drawing';

type Olhos = { olhos(sci?: string, group?: string): string };
const { species } = readSpecies();

function readSpecies() {
  const file = JSON.parse(readLegacy('modelo/especies.json'));
  const list = (Array.isArray(file) ? file : file.especies) as { sci: string; grupo?: string }[];
  return { species: list };
}

const draw = (sci?: string, group?: string) =>
  renderToStaticMarkup(createElement(Eyes, { sci, group }));

describe('Eyes against olhos()', () => {
  // Thousands of drawings: under load they pass the 5 s of a test.
  it('gives the same drawing for every species of especies.json, with and without group', {
    timeout: 60_000,
  }, async () => {
    const { olhos } = (await import(resolve(LEGACY_DIR, 'olhos.js'))) as Olhos;
    expect(species.length).toBeGreaterThan(1000);
    for (const { sci, grupo } of species) {
      for (const group of [grupo ?? '', '', 'Perereca', 'Sapo', 'Rã']) {
        expect(tags(draw(sci, group)), `${sci} ${group}`).toEqual(tags(olhos(sci, group)));
      }
    }
    expect(tags(draw())).toEqual(tags(olhos()));
  });
});
