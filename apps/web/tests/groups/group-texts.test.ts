import { describe, expect, it } from 'vitest';
import * as texts from '@/groups/group-texts';
import { readLegacy } from '../lib/legacy-source';

/** Every string inside a value, however deep, except the names of the drawings, which are code. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  return typeof value === 'object' && value
    ? Object.entries(value).flatMap(([key, one]) => (key === 'figure' ? [] : strings(one)))
    : [];
}

describe('texts of the groups page', () => {
  it('exist letter by letter in grupos.js', () => {
    const source = readLegacy('grupos.js');
    const all = strings({ ...texts });

    expect(all.length).toBeGreaterThan(100);
    expect(all.filter((text) => !source.includes(text))).toEqual([]);
  });
});
