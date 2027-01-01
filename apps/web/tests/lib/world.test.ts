import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadWorld } from '@/lib/world';
import { readLegacy } from './legacy-source';

describe('loadWorld', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gives dados/mundo.json, in the shape its type says', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(readLegacy('dados/mundo.json')));
    vi.stubGlobal('fetch', fetchMock);
    const world = await loadWorld();

    expect(fetchMock.mock.calls).toEqual([['/coaxo/dados/mundo.json']]);
    for (const [sci, family, status, countries, introduced, amphibiaWeb] of world.especies) {
      expect(world.familias[family], sci).toBeDefined();
      expect(world.situacoes[status], sci).toBeDefined();
      expect([typeof countries, typeof introduced, typeof amphibiaWeb], sci).toEqual([
        'string',
        'string',
        'number',
      ]);
    }
  });
});
