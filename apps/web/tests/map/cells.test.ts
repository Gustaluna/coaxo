import { describe, expect, it } from 'vitest';
import { type AreasFile, decodeCells } from '@/map/cells';
import { data, legacyCells } from './legacy-map';

const areas = data<AreasFile>('areas');

describe('decodeCells', () => {
  it('gives the cells of celulas() for every species of areas.json', async () => {
    const species = Object.entries(areas.especies);
    expect(species.length).toBeGreaterThan(1600);
    for (const [sci, text] of species) {
      expect(decodeCells(text, areas.colunas, areas.sul), sci).toEqual(await legacyCells(sci));
    }
  }, 120_000);
});
