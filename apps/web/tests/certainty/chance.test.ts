// chance.ts against juntar.js: the same input gives the same number, with and without the ruler.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  candidateChance,
  confirmSong,
  crossPhoto,
  frogThreshold,
  photoRanking,
  photoRuler,
  placeWeight,
  type Ranking,
  type Ruler,
  songChance,
  toChance,
} from '@/certainty/chance';
import { seededRandom } from '@/lib/seeded-random';
import type { Finding } from '@/storage/types.ts';
import { readLegacy } from '../lib/legacy-source';
import { legacyChances } from './legacy-rules';

const measured = JSON.parse(readLegacy('dados/regua.json')) as Ruler;
const random = seededRandom(20270101);
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)] as T;

const VALUES = [0, 0.001, 0.01, 0.02, 0.1, 0.3, 0.4, 0.49, 0.5, 0.7, 0.75, 0.9, 0.995, 1];
const SITUATIONS = ['esperada', 'rara', 'longe', 'fora', 'semLugar', 'semMapa', 'x'];
const SPECIES = ['A a', 'B b', 'C c', 'D d', 'E e'];

const ranking = (size: number): Ranking => SPECIES.slice(0, size).map((sci) => [sci, random()]);

const without = { legacy: legacyChances(), ruler: null as Ruler | null };
const withRuler = { legacy: legacyChances(), ruler: measured as Ruler | null };

beforeAll(async () => {
  await withRuler.legacy.abrirRegua();
});

describe.each([
  ['without the ruler', without],
  ['with the ruler', withRuler],
])('the rules %s', (_, { legacy, ruler }) => {
  it('say the same percentage and phrase', () => {
    for (const p of [-1, 2, ...VALUES]) {
      expect(toChance(p)).toEqual(legacy.dizer(p));
    }
    for (let order = 0; order < 6; order++) {
      expect(candidateChance(order, ruler)).toEqual(legacy.chanceDaCandidata(order));
    }
  });

  it('give the same chance of a song', () => {
    for (let i = 0; i < 2000; i++) {
      const finding = {
        sci: 'A a',
        melhor: i < VALUES.length ? (VALUES[i] as number) : random(),
        vezes: pick([0, 1, 2, 6, 30, 100]),
        momentos: [],
        situacao: pick(SITUATIONS),
        treinada: pick([true, false]),
        uma: pick([true, false, undefined]),
        rivais: pick([undefined, [], ['B b']]),
      } as Finding;
      expect(songChance(finding, ruler)).toEqual(legacy.chanceDoCanto(finding));
    }
  });

  it('give the same weight, threshold and curve', () => {
    for (const situation of [null, ...SITUATIONS]) {
      for (const chance of [null, ...VALUES]) {
        expect(placeWeight(situation, chance, ruler)).toBe(legacy.pesoDoLugar(situation, chance));
      }
    }
    expect(frogThreshold(ruler)).toBe(legacy.corteDoAnuro());
    for (const p of [...VALUES, ...Array.from({ length: 500 }, random)]) {
      expect(photoRuler(p, true, ruler)).toBe(legacy.reguaDaFoto(p, true));
      expect(photoRuler(p, false, ruler)).toBe(legacy.reguaDaFoto(p, false));
    }
  });

  it('rank a photo and cross it with the song the same way', () => {
    for (let i = 0; i < 500; i++) {
      const size = i % 6;
      const look = {
        sci: SPECIES.slice(0, size),
        p: Array.from({ length: size }, () => pick([0, random(), 1])),
        anuro: pick([0, random(), 1]),
      };
      const weights = new Map(SPECIES.map((sci) => [sci, random()]));
      const weight = (sci: string) => weights.get(sci) as number;
      const photos = photoRanking(look, weight);
      expect(photos).toEqual(legacy.chancesDaFoto(look, weight));
      expect(photoRanking(look)).toEqual(legacy.chancesDaFoto(look));
      const songs: Ranking = pick([
        [],
        ranking(2),
        ranking(5),
        [['Z z', 0.9]],
        [['A a', 0]],
        [['A a', 1]],
      ] as Ranking[]);
      expect(crossPhoto(photos, songs, ruler)).toEqual(legacy.cruzar(photos, songs));
      expect(crossPhoto(photos, songs, ruler, 0.2)).toEqual(legacy.cruzar(photos, songs, 0.2));
      expect(confirmSong(photos, songs, ruler)).toEqual(legacy.confirmarCanto(photos, songs));
    }
  });
});
