import { describe, expect, it } from 'vitest';
import { shortReference } from '@/map/short-reference';
import { sliceLegacy } from '../lib/legacy-source';
import { data } from './legacy-map';

const legacy = new Function(
  `${sliceLegacy('pagina.js', 'const curta', '\nconst fontes')}; return curta;`,
)() as (citation: string) => string;

describe('shortReference', () => {
  it('gives curta() for every source of fichas.json', () => {
    const sources = data<{ fontes: Record<string, [string, string]> }>('fichas').fontes;
    for (const [citation] of Object.values(sources)) {
      expect(shortReference(citation)).toBe(legacy(citation));
    }
  });
});
