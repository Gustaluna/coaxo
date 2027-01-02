// julgar() of the current app beside judge(), over a decision written by hand.
import { describe, expect, it } from 'vitest';
import type { Decider, Listed } from '@/certainty/decider';
import type { AppSpecies } from '@/lib/app-species';
import { judge, type Said } from '@/name-check/judge';
import { legacyJudge } from './legacy-check';

const species = [
  { sci: 'Boana faber', am: 100 },
  { sci: 'Boana boans', am: 100 },
  { sci: 'Rhinella marina', am: 100 },
  { sci: 'Rhinella icterica', am: 3 },
] as AppSpecies[];

const heard = (i: number, more: Partial<Listed> = {}): Listed => ({
  i,
  melhor: 0.95,
  vezes: 5,
  ultima: 1,
  momentos: [],
  situacao: 'semLugar',
  treinada: true,
  rivais: [],
  ...more,
});

function check(said: Said, list: Listed[], maxima: number[]) {
  const decider = { list: () => list, maxima: Float32Array.from(maxima) } as unknown as Decider;
  const old = legacyJudge(species)(
    { ids: said.ids, texto: said.text },
    { lista: () => list, maximos: decider.maxima },
    decider.list(),
  );
  const verdict = judge(said, decider, species);
  expect(verdict).toEqual(old);
  return verdict;
}

const one = (i: number): Said => ({ ids: [i], text: species[i]?.sci as string });
const many = (...ids: number[]): Said => ({ ids, text: 'sapo' });

describe('judge, each answer of checkName', () => {
  it('"sim": the app heard it too', () => {
    const verdict = check(one(0), [heard(0)], [0.95, 0, 0, 0]);
    expect(verdict).toMatchObject({ bate: 'sim', sci: 'Boana faber', qual: null, outra: null });
  });

  it('"talvez": heard with little certainty, naming the other one', () => {
    const verdict = check(one(0), [heard(1), heard(0, { melhor: 0.5 })], [0.5, 0.95, 0, 0]);
    expect(verdict).toMatchObject({ bate: 'talvez', outra: 'Boana boans' });
  });

  it('"nao": another one was heard, and not this one', () => {
    const verdict = check(one(0), [heard(1)], [0.01, 0.95, 0, 0]);
    expect(verdict).toMatchObject({ bate: 'nao', outra: 'Boana boans', qual: null });
  });

  it('"talvez": weak or mixed', () => {
    expect(check(one(0), [], [0.15, 0, 0, 0])).toMatchObject({ bate: 'talvez', outra: null });
  });

  it('"talvez": the app hardly knows this one', () => {
    expect(check(one(3), [], [0, 0, 0, 0.01])).toMatchObject({ bate: 'talvez' });
  });

  it('"nao": not heard at all', () => {
    expect(check(one(0), [], [0.01, 0, 0, 0])).toMatchObject({ bate: 'nao', outra: null });
  });
});

describe('judge, the rest', () => {
  it('takes a species heard only as a rival as a far finding', () => {
    const verdict = check(one(0), [heard(1, { rivais: [0] })], [0.9, 0.95, 0, 0]);
    expect(verdict.bate).toBe('sim');
  });

  it('keeps the best of several species with the name, and says which', () => {
    const verdict = check(many(2, 1), [heard(1)], [0, 0.95, 0.01, 0]);
    expect(verdict).toMatchObject({
      texto: 'sapo',
      sci: null,
      bate: 'sim',
      qual: 'Boana boans',
      outra: null,
    });
  });

  it('breaks a tie by the highest score', () => {
    const verdict = check(many(0, 2), [], [0.12, 0, 0.18, 0]);
    expect(verdict).toMatchObject({ bate: 'talvez', qual: 'Rhinella marina' });
  });

  it('says no "qual" when none of them matches', () => {
    const verdict = check(many(0, 2), [heard(1)], [0.01, 0.95, 0.01, 0]);
    expect(verdict).toMatchObject({ bate: 'nao', qual: null, outra: 'Boana boans' });
  });

  it('names as "outra" the strongest that was not said', () => {
    const list = [heard(2), heard(1)];
    expect(check(one(0), list, [0.01, 0.9, 0.95, 0]).outra).toBe('Rhinella marina');
  });
});
