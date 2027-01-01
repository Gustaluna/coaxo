import { describe, expect, it } from 'vitest';
import { syllables } from '@/album/syllables';
import { readLegacy } from '../lib/legacy-source';
import { legacyModel } from '../species/legacy-species';

const legacy = new Function(
  `${readLegacy('vigia.js')
    .match(/export const silabas[\s\S]*?;\n/)?.[0]
    ?.replace('export ', '')}; return silabas;`,
)() as (text: string) => string;

describe('syllables', () => {
  it('breaks every name of the app as silabas() does', async () => {
    const { species } = await legacyModel();
    const names = species.flatMap((one) => [one.sci as string, (one.pop as string) ?? '']);
    expect(names.map((name) => syllables(name))).toEqual(names.map((name) => legacy(name)));
    expect(names.some((name) => syllables(name).includes('\u00ad'))).toBe(true);
  });
});
