// juntar.js: how much to trust. It turns what the app heard, what it saw in the photo and what
// lives at the place into a percentage and a phrase. No screen here.

import { loadData } from '@/lib/app-data';
import type { Finding, PhotoLook } from '@/storage/types.ts';

export type Chance = { p: number; pct: number; grau: 1 | 2 | 3 | 4; texto: string };

export type Ranking = [sci: string, p: number][];

/** Measured points [score, chance of being right], in increasing order of score. */
type Curve = [score: number, chance: number][];

/** dados/regua.json, with the names of the file. */
export type Ruler = {
  canto: {
    base: number;
    nota: number;
    vezes: number;
    situacao: Record<string, number>;
    teste: number;
    rival: number;
    tetoUma: number;
  };
  candidatas?: number[];
  foto?: {
    piso: Record<string, number>;
    forca: number;
    juntos?: number;
    corte?: number;
    regua?: Curve;
    semLugar?: Curve;
  };
};

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const logit = (p: number) => Math.log(p / (1 - p));
const between = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// The phrases. grau goes from 1 to 4: for the colors, and to know what enters the album by itself.
const PHRASES: [from: number, grau: Chance['grau'], texto: string][] = [
  [0.9, 4, 'muito provável'],
  [0.7, 3, 'provável'],
  [0.4, 2, 'talvez'],
  [0, 1, 'pouco provável'],
];

/** dizer(): the percentage never says 0 nor 100. */
export function toChance(p: number): Chance {
  const clamped = between(p, 0.01, 0.99);
  const [, grau, texto] = PHRASES.find(([from]) => clamped >= from) as (typeof PHRASES)[number];
  return { p: clamped, pct: Math.round(clamped * 100), grau, texto };
}

/** chanceDoCanto(): the chance that the species of a finding is really singing. */
export function songChance(finding: Finding, ruler: Ruler | null): Chance {
  if (!ruler) {
    return toChance(finding.melhor >= 0.75 ? 0.9 : finding.melhor >= 0.5 ? 0.75 : 0.5);
  }
  const c = ruler.canto;
  const score = between(finding.melhor, 0.02, 0.995);
  const x =
    c.base +
    c.nota * logit(score) +
    c.vezes * Math.log(Math.min(30, Math.max(1, finding.vezes || 1))) +
    (c.situacao[finding.situacao] ?? (c.situacao.semLugar as number)) +
    (finding.treinada === false ? c.teste : 0) +
    (finding.rivais?.length ? c.rival : 0);
  return toChance(Math.min(sigmoid(x), finding.uma ? c.tetoUma : 0.99));
}

/** chanceDaCandidata(): a species that did not reach the minimum score ("pode ser"). */
export function candidateChance(order: number, ruler: Ruler | null): Chance {
  return toChance((ruler?.candidatas || [0.3, 0.15, 0.1])[order] ?? 0.08);
}

export function loadRuler(): Promise<Ruler> {
  return loadData<Ruler>('regua');
}

// Used until the ruler is read. The numbers are those of the current app.
const DEFAULT_PHOTO = {
  piso: { esperada: 0.05, rara: 0.012, longe: 0.002, fora: 0.0003 } as Record<string, number>,
  forca: 0.6,
};

/**
 * pesoDoLugar(): the weight of a species at the place and time, before looking at the photo.
 * chance is the one of the map (0 to 1), or null.
 */
export function placeWeight(
  situation: string | null,
  chance: number | null,
  ruler: Ruler | null,
): number {
  const photo = ruler?.foto || DEFAULT_PHOTO;
  if (!situation) {
    return 1;
  }
  const byMap = situation === 'esperada' || situation === 'rara' ? chance || 0 : 0;
  return Math.max(photo.piso[situation] ?? 0.01, byMap) ** photo.forca;
}

/**
 * chancesDaFoto(): each species with its chance, already counting the place. look is the pure
 * view of the model; weight(sci) is placeWeight.
 */
export function photoRanking(
  look: { sci: string[]; p: number[]; anuro: PhotoLook['anuro'] },
  weight: (sci: string) => number = () => 1,
): Ranking {
  const weighted = look.sci.map((sci, i): [string, number] => [
    sci,
    (look.p[i] as number) * weight(sci),
  ]);
  const total = weighted.reduce((sum, [, v]) => sum + v, 0) || 1;
  return weighted
    .map(([sci, v]): [string, number] => [sci, (v / total) * look.anuro])
    .sort((a, b) => b[1] - a[1]);
}

/**
 * corteDoAnuro(): below this the photo does not look like an adult anuran. Measured on the test
 * photos: about 1 in 70 real ones falls below.
 */
export function frogThreshold(ruler: Ruler | null): number {
  return ruler?.foto?.corte ?? 0.8;
}

/**
 * reguaDaFoto(): the score is not the chance of being right, and the curve measured on the test
 * photos corrects it. There is one with a known place and one without.
 */
export function photoRuler(p: number, hasPlace: boolean, ruler: Ruler | null): number {
  const curve = (!hasPlace && ruler?.foto?.semLugar) || ruler?.foto?.regua;
  if (!curve) {
    return p;
  }
  let i = 1;
  while (i < curve.length - 1 && (curve[i] as Curve[number])[0] < p) {
    i++;
  }
  const a = curve[i - 1] as Curve[number];
  const b = curve[i] as Curve[number];
  return between(a[1] + ((b[1] - a[1]) * (p - a[0])) / (b[0] - a[0] || 1), 0, 0.99);
}

// How often the animal photographed during a recording is one of the singers. Chosen, not measured.
const TOGETHER = 0.7;

/**
 * cruzar(): the photo shows one animal and the recording may have several. photos comes from
 * photoRanking; songs holds, per species, the chance that it is singing.
 */
export function crossPhoto(
  photos: Ranking,
  songs: Ranking,
  ruler: Ruler | null,
  together: number = ruler?.foto?.juntos ?? TOGETHER,
): Ranking {
  const total = songs.reduce((sum, [, p]) => sum + p, 0);
  if (!total) {
    return photos;
  }
  const singing = new Map(songs.map(([sci, p]) => [sci, p / Math.max(1, total)]));
  const rest = 1 - together * Math.min(1, total);
  const mean = 1 / Math.max(20, photos.length);
  const crossed = photos.map(([sci, p]): [string, number] => [
    sci,
    p * (rest * mean + together * (singing.get(sci) || 0)),
  ]);
  const sum = crossed.reduce((s, [, v]) => s + v, 0) || 1;
  const before = photos.reduce((s, [, p]) => s + p, 0);
  return crossed
    .map(([sci, v]): [string, number] => [sci, (v / sum) * before])
    .sort((a, b) => b[1] - a[1]);
}

/** confirmarCanto(): the other way round. Gives the new chance of each species of songs. */
export function confirmSong(
  photos: Ranking,
  songs: Ranking,
  ruler: Ruler | null,
  together: number = ruler?.foto?.juntos ?? TOGETHER,
): Map<string, number> {
  const n = Math.max(
    1,
    songs.reduce((sum, [, p]) => sum + p, 0),
  );
  const mean = 1 / Math.max(20, photos.length);
  const seen = new Map(photos);
  const floor = photos.reduce((sum, [, q]) => sum + q, 0) * (1 - together) + 0.02;
  const share = ([sci, c]: Ranking[number]) => ((seen.get(sci) || 0) * together * c) / n / mean;
  const all = songs.reduce((sum, song) => sum + share(song), 0);
  return new Map(
    songs.map(([sci, c]): [string, number] => {
      const others = floor + all - share([sci, c]);
      const own = ((seen.get(sci) || 0) * together) / n / mean;
      const odds = (((others + own) / others) * c) / Math.max(1e-6, 1 - c);
      return [sci, Math.min(0.99, odds / (1 + odds))];
    }),
  );
}
