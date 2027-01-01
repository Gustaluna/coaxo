// juntar.js. The boundary made by P1, with a middle that only works: P2 owns it and brings the
// rules of the current app (the ruler, the place, the photo).

import { loadData } from '@/lib/app-data';
import type { Finding } from '@/storage/types.ts';

export type Chance = { p: number; pct: number; grau: 1 | 2 | 3 | 4; texto: string };

export type Ranking = [sci: string, p: number][];

/** dados/regua.json. P2 gives it its shape. */
export type Ruler = Record<string, unknown>;

/** dizer(). */
export function toChance(p: number): Chance {
  const clamped = Math.min(0.99, Math.max(0.01, p));
  const [grau, texto] =
    clamped >= 0.9
      ? ([4, 'muito provável'] as const)
      : clamped >= 0.7
        ? ([3, 'provável'] as const)
        : clamped >= 0.4
          ? ([2, 'talvez'] as const)
          : ([1, 'pouco provável'] as const);
  return { p: clamped, pct: Math.round(clamped * 100), grau, texto };
}

/** chanceDoCanto(). */
export function songChance(finding: Finding, _ruler: Ruler | null): Chance {
  return toChance(finding.melhor);
}

/** chanceDaCandidata(). */
export function candidateChance(order: number, _ruler: Ruler | null): Chance {
  return toChance([0.3, 0.15, 0.1][order] ?? 0.08);
}

export function loadRuler(): Promise<Ruler> {
  return loadData<Ruler>('regua');
}
