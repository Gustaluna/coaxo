import { describe, expect, it } from 'vitest';
import { weekOfYear } from '@/region/week';
import { sliceLegacy } from '../lib/legacy-source';

const legacyWeek = new Function(
  `${sliceLegacy('lugar.js', 'export const semanaDoAno', 'let lista;').replace('export ', '')}
   return semanaDoAno;`,
)() as (date: Date) => number;

describe('weekOfYear', () => {
  it('gives the week of semanaDoAno() for every day of a leap year', () => {
    const days = Array.from({ length: 366 }, (_, i) => new Date(2028, 0, i + 1));
    expect(days.at(-1)?.getFullYear()).toBe(2028);
    expect(days.map(weekOfYear)).toEqual(days.map(legacyWeek));
  });
});
