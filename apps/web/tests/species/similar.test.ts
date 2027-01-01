import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadSimilar } from '@/species/similar';
import { fetchLegacy } from './legacy-files';
import { legacyModel } from './legacy-species';

describe('loadSimilar', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', fetchLegacy);
  });

  it('gives the "parecidas" of montarEspecies for every species', async () => {
    const { species, similar } = await legacyModel();
    const names = (list: number[] = []) => list.map((j) => species[j]?.sci);
    const want = species.map((_, i) => names(similar[i]));
    const got = await Promise.all(
      species.map(async (one) => (await loadSimilar(one.sci)).map((other) => other.sci)),
    );

    expect(got).toEqual(want);
    expect(got.some((list) => list.length)).toBe(true);
    expect(await loadSimilar('Nada assim')).toEqual([]);
  });
});
