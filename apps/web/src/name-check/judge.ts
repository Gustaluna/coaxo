// julgar() of app.js: does the name that was said match what the app heard? No screen, no database.

import { certainty, checkName, type Decider } from '@/certainty/decider';
import { type AppSpecies, isInTesting } from '@/lib/app-species';
import type { Verdict } from '@/records/verdict';

/** ids: the species the name may be, by number. text: the name, as the record keeps it. */
export type Said = { ids: number[]; text: string };

const ORDER = { sim: 3, talvez: 2, nao: 1 };

export function judge(said: Said, decider: Decider, species: AppSpecies[]): Verdict {
  const list = decider.list();
  const maximum = (i: number) => decider.maxima[i] as number;
  const other = list
    .filter((one) => !said.ids.includes(one.i))
    .map((one) => ({ i: one.i, grau: certainty(one).grau }))[0];

  /** Heard only as the rival of another one, it counts as heard far from where it lives. */
  const findingOf = (i: number) =>
    list.find((one) => one.i === i) ??
    (list.some((one) => one.rivais.includes(i)) ? { melhor: maximum(i), situacao: 'longe' } : null);

  const best = said.ids
    .map((i) => ({
      i,
      ...checkName({
        score: maximum(i),
        finding: findingOf(i),
        bestOther: other,
        trained: !isInTesting(species[i] as AppSpecies),
      }),
    }))
    .sort((a, b) => ORDER[b.bate] - ORDER[a.bate] || maximum(b.i) - maximum(a.i))[0];
  if (!best) {
    throw new Error('no species was said');
  }

  const sci = (i: number) => (species[i] as AppSpecies).sci;
  const several = said.ids.length > 1;
  return {
    texto: said.text,
    sci: several ? null : sci(said.ids[0] as number),
    bate: best.bate,
    motivo: best.texto,
    qual: several && best.bate !== 'nao' ? sci(best.i) : null,
    outra: best.bate !== 'sim' && other ? sci(other.i) : null,
  };
}
