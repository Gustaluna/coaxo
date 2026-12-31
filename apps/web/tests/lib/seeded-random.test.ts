import { describe, expect, it } from 'vitest';
import { seededRandom } from '@/lib/seeded-random';
import { readLegacy } from './legacy-source';

type Generator = (seed: number) => () => number;

/** The `sorteio` function exactly as written in a file of the current app. */
function legacyGenerator(path: string): Generator {
  const match = /sorteio = (s => \(\) => \{.*?\/ 4294967296; \})/.exec(readLegacy(path));
  if (!match?.[1]) {
    throw new Error(`sorteio not found in ${path}`);
  }
  return new Function(`return ${match[1]}`)() as Generator;
}

const take = (next: () => number) => Array.from({ length: 1000 }, next);

describe.each(['mata.js', 'figuras.js'])('seededRandom against sorteio of %s', (path) => {
  it.each([4, 5, 12])('gives the same 1000 numbers with seed %i', (seed) => {
    expect(take(seededRandom(seed))).toEqual(take(legacyGenerator(path)(seed)));
  });
});
