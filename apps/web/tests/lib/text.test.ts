import { describe, expect, it } from 'vitest';
import { formatCount, toSearchKey, withoutAccents } from '@/lib/text';
import { readLegacy, sliceLegacy } from './legacy-source';

type Rules = {
  semAcento(text: string): string;
  chaveNome(text: string): string;
  milhar(count: number): string;
};

/** semAcento of catalogo.js, and chaveNome and milhar of app.js, run as written. */
function legacyRules(): Rules {
  const source = [
    sliceLegacy('catalogo.js', 'export const semAcento', 'export const codigos'),
    sliceLegacy('app.js', 'const milhar', 'const LIMITE'),
    sliceLegacy('app.js', 'const chaveNome', 'function acharNomes'),
  ].join('\n');
  return new Function(
    `${source.replace('export ', '')}return { semAcento, chaveNome, milhar };`,
  )() as Rules;
}

const world = JSON.parse(readLegacy('dados/mundo.json')) as { especies: [string][] };
const names = [
  ...world.especies.map(([sci]) => sci),
  'Rã-manteiga',
  '  SAPO__cururu. do_brejo ',
  'Perereca ÇÃÉÎÕÜ',
  '',
];

describe('text', () => {
  const legacy = legacyRules();

  it('takes accents and punctuation away as the current app does', () => {
    for (const name of names) {
      expect(withoutAccents(name), name).toBe(legacy.semAcento(name));
      expect(toSearchKey(name), name).toBe(legacy.chaveNome(name));
    }
  });

  it('writes counts as milhar() does', () => {
    for (const count of [0, 7, 999, 1000, 3061, 1234567]) {
      expect(formatCount(count)).toBe(legacy.milhar(count));
    }
  });
});
