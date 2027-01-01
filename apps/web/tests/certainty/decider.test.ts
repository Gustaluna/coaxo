// decider.ts against decisao.js: the cases of testar_regras.mjs in both, and random scores.
import { describe, expect, it } from 'vitest';
import {
  certainty,
  checkName,
  Decider,
  type DeciderOptions,
  placeRule,
  RULES,
  type Sensitivity,
} from '@/certainty/decider';
import { seededRandom } from '@/lib/seeded-random';
import { legacyDecider } from './legacy-rules';

const legacy = legacyDecider();

type Options = Omit<DeciderOptions, 'total'> & { total?: number };

function both({ total = 4, ...options }: Options) {
  const {
    situations = null,
    sensitivity,
    ignore,
    isTrained,
    isNew,
    similar,
    twins,
    alike,
  } = options;
  const old = {
    total,
    situacoes: situations,
    sensibilidade: sensitivity,
    ignorar: ignore,
    treinada: isTrained,
    nova: isNew,
    parecidas: similar,
    gemeas: twins,
    iguais: alike,
  };
  const given = JSON.parse(JSON.stringify(old));
  return {
    legacy: new legacy.Decisor({ ...given, ...functions(old) }),
    decider: new Decider({ total, ...options }),
  };
}

const functions = (old: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(old).filter(([, value]) => typeof value === 'function'));

function expectSame(pair: ReturnType<typeof both>, noises: string[]) {
  const { legacy: old, decider } = pair;
  expect(decider.list()).toEqual(old.lista());
  expect(decider.doubt).toEqual(old.duvida);
  expect(decider.guesses()).toEqual(old.palpites());
  expect(decider.hasFrog).toBe(old.temAnuro);
  expect(decider.generalNoise(noises)).toEqual(old.barulhoGeral(noises));
  expect(decider.disturbing(noises)).toEqual(old.atrapalha(noises));
  expect([...decider.findings]).toEqual([...old.achados]);
  expect(decider.maxima).toEqual(old.maximos);
  for (const finding of decider.list()) {
    expect(certainty(finding)).toEqual(legacy.certeza(finding));
  }
}

const here = ['esperada', 'longe', 'fora', 'fora'];
const twoHere = ['esperada', 'esperada', 'fora', 'fora'];
const alone = ['esperada', 'fora', 'fora', 'fora'];
const pair = { 0: [1], 1: [0] };
const untrained = () => false;

// [name, options, scores (the same in every listening), listenings]
const CASES: [string, Options, number[], number?][] = [
  ['similar pair', { situations: here, similar: pair }, [0.6, 0.9, 0, 0]],
  ['not similar', { situations: here }, [0.6, 0.9, 0, 0]],
  ['both here', { situations: twoHere, similar: { 0: [1] } }, [0.9, 0.4, 0, 0]],
  ['almost tied', { situations: twoHere, similar: { 0: [1] } }, [0.9, 0.8, 0, 0]],
  ['far, middle score', { situations: ['longe', 'fora', 'fora', 'fora'] }, [0.7, 0.9, 0, 0]],
  ['very likely', { situations: alone }, [0.9, 0, 0, 0]],
  ['in testing', { situations: alone, isTrained: untrained }, [0.9, 0, 0, 0]],
  ['one second', { situations: alone }, [0.3, 0, 0, 0], 1],
  ['twins', { situations: twoHere, similar: { 0: [1, 2] }, twins: { 0: [1, 2] } }, [0.95, 0, 0, 0]],
  [
    'alike from afar',
    { situations: ['esperada', 'longe', 'longe', 'fora'], alike: { 1: [2, 0] } },
    [0.12, 0.9, 0, 0],
  ],
  [
    'two from afar',
    { situations: ['esperada', 'longe', 'rara', 'fora'], alike: { 1: [0], 2: [0] } },
    [0.6, 0.9, 0.7, 0],
  ],
  [
    'very clear rare',
    { situations: ['esperada', 'rara', 'fora', 'fora'], alike: { 1: [0] } },
    [0, 0.97, 0, 0],
  ],
  ['far only', { situations: here }, [0, 0.9, 0, 0]],
  ['no place', {}, [0.95, 0.85, 0.7, 0]],
  ['no place, new', { isNew: () => true }, [0.85, 0, 0, 0]],
  ['one recording', { situations: here }, [RULES.oneRecordingCeiling, 0.49, 0, 0]],
  ['guesses', { situations: twoHere }, [0.08, 0.05, 0, 0]],
];

describe('the decider', () => {
  it.each(CASES)('hears as the current app: %s', (_, options, scores, listenings = 6) => {
    const two = both(options);
    for (let t = 0; t < listenings; t++) {
      expect(two.decider.hear(t + 3, Float32Array.from(scores))).toEqual(
        two.legacy.ouvir(t + 3, Float32Array.from(scores), []),
      );
    }
    expectSame(two, []);
  });

  it('is the same in 2,000 sequences of random scores', () => {
    const random = seededRandom(20261231);
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)] as T;
    const total = 6;
    const noises = ['voz', 'chuva', 'vento'];
    const neighbours = () =>
      Object.fromEntries(
        Array.from({ length: total }, (_, i) => [
          i,
          Array.from({ length: total }, (_, j) => j).filter((j) => j !== i && random() < 0.15),
        ]),
      );
    for (let sequence = 0; sequence < 2000; sequence++) {
      const odd = Array.from({ length: total }, () => random() < 0.1);
      const young = Array.from({ length: total }, () => random() < 0.3);
      const two = both({
        total,
        situations:
          random() < 0.25
            ? null
            : Array.from({ length: total }, () => pick(['esperada', 'rara', 'longe', 'fora'])),
        sensitivity: pick<Sensitivity>(['baixa', 'normal', 'alta']),
        ignore: (i) => odd[i] as boolean,
        isTrained: (i) => !young[i],
        isNew: (i) => young[i] as boolean,
        similar: neighbours(),
        twins: neighbours(),
        alike: neighbours(),
      });
      const base = Array.from({ length: total }, () => pick([0, 0.05, 0.3, 0.6, 0.9]));
      let t = 0;
      for (let step = Math.floor(random() * 12); step > 0; step--) {
        t += pick([1, 1, 1, 5]);
        const scores = Float32Array.from(base, (b) =>
          random() < 0.3 ? random() : Math.max(0, b + random() * 0.2 - 0.1),
        );
        const noise = noises.map(() => pick([0, 0.4, 0.5, 0.9]));
        const frog = pick([0, 0.4, 0.5, 1]);
        expect(two.decider.hear(t, scores, noise, frog)).toEqual(
          two.legacy.ouvir(t, scores, noise, frog),
        );
      }
      expectSame(two, noises);
    }
  });

  it('has the rules of each place of the current app', () => {
    for (const situation of [...Object.keys(RULES.place), 'x']) {
      for (const sensitivity of Object.keys(RULES.sensitivity) as Sensitivity[]) {
        const old = legacy.regraDoLugar(situation, sensitivity);
        expect(placeRule(situation, sensitivity)).toEqual({
          cut: old.corte,
          support: old.apoio,
          sure: old.certo,
        });
      }
    }
  });

  it('checks a name said by someone as the current app', () => {
    for (const score of [0, 0.09, 0.1, 0.19, 0.2, 0.9]) {
      for (const finding of [
        null,
        { melhor: 0.5, situacao: 'esperada' },
        { melhor: 0.75, situacao: 'esperada' },
        { melhor: 0.9, situacao: 'fora' },
      ]) {
        for (const bestOther of [null, { grau: 1 }, { grau: 2 }]) {
          for (const trained of [true, false]) {
            expect(checkName({ score, finding, bestOther, trained })).toEqual(
              legacy.conferirNome({
                nota: score,
                achado: finding,
                melhorOutra: bestOther,
                treinada: trained,
              }),
            );
          }
        }
      }
    }
  });
});
