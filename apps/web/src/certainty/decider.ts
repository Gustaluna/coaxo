// decisao.js: the rules that turn the scores of the model into "I heard this species". The model
// gives, each second, a score from 0 to 1 for each species. The idea that rules here: in doubt,
// say that it is a doubt. The numbers to tune are these.

export const RULES = {
  memory: 5, // how many recent listenings count
  forget: 4, // seconds without hearing it until it stops "singing now"
  // By the situation of the species at the place: minimum score, in how many listenings it must
  // show up and the score that is enough by itself.
  place: {
    esperada: { cut: 0.2, support: 2, sure: 0.9 },
    rara: { cut: 0.45, support: 2, sure: 0.95 },
    longe: { cut: 0.8, support: 3, sure: 2 }, // lives in the country, but not around here
    fora: { cut: 0.95, support: 4, sure: 2 }, // no record in the country
    semLugar: { cut: 0.75, support: 3, sure: 2 }, // no place: it may be any anuran of the world
    // And almost all the app knows of it came from the training of Coaxo, with few recordings.
    semLugarNova: { cut: 0.9, support: 3, sure: 2 },
  },
  sensitivity: { baixa: 1.3, normal: 1, alta: 0.7 },
  fewSamples: 10, // below this the species shows as "em teste"
  hasFrog: 0.5, // score of "is any anuran singing?", which does not depend on knowing which
  noFrog: 0.3, // below this there should be no anuran, and the species scores do not count...
  certain: 0.8, // ...unless they reach this: of these the model has almost no doubt
  veryClear: 0.9, // a rare species needs this to beat the expected one with almost the same call
  candidate: 0.02, // minimum score to show up in "pode ser"
  rival: 0.6, // two similar species: the weaker one becomes "também pode ser"
  oneRecordingCeiling: 0.49, // learnt from a single recording, untested: never more than "talvez"
};

export type Sensitivity = keyof typeof RULES.sensitivity;

type PlaceRule = { cut: number; support: number; sure: number };

export function placeRule(situation: string, sensitivity: Sensitivity = 'normal'): PlaceRule {
  const places: Record<string, PlaceRule> = RULES.place;
  const rule = places[situation] || RULES.place.semLugar;
  return { ...rule, cut: Math.min(0.97, rule.cut * RULES.sensitivity[sensitivity]) };
}

/** What was heard of one species. i is its number; the field names are those of the records. */
export type Heard = {
  i: number;
  melhor: number;
  vezes: number;
  ultima: number;
  momentos: [number, number][];
  situacao: string;
  treinada: boolean;
  cantando?: boolean;
  uma?: boolean;
};

export type Listed = Heard & { rivais: number[]; outra?: boolean };

type Judged = Pick<Heard, 'melhor' | 'vezes' | 'situacao' | 'treinada'> & {
  rivais?: readonly unknown[];
};

/**
 * How much to trust a finding. "Muito provável" takes a high score, a repeated call, a well
 * trained species, expected at the place and with no similar one competing.
 */
export function certainty(finding: Judged): { grau: 1 | 2 | 3; texto: string } {
  const mayBeSure =
    finding.treinada &&
    finding.situacao === 'esperada' &&
    finding.vezes >= 3 &&
    !finding.rivais?.length;
  if (finding.melhor >= 0.75 && mayBeSure) {
    return { grau: 3, texto: 'muito provável' };
  }
  if (
    finding.melhor >= (finding.situacao === 'semLugar' ? 0.9 : 0.5) &&
    !['longe', 'fora'].includes(finding.situacao)
  ) {
    return { grau: 2, texto: 'provável' };
  }
  return { grau: 1, texto: 'talvez' };
}

type Neighbours = Record<number, number[] | undefined>;

export type DeciderOptions = {
  total: number;
  /** One word per species (esperada, rara, longe, fora), or null with no place. */
  situations?: readonly string[] | null;
  sensitivity?: Sensitivity;
  ignore?: (i: number) => boolean;
  isTrained?: (i: number) => boolean;
  isNew?: (i: number) => boolean;
  similar?: Neighbours;
  /** Calls that not even the training could tell apart. */
  twins?: Neighbours;
  /** Calls that sound almost the same, from anywhere in the world. */
  alike?: Neighbours;
};

export class Decider {
  private readonly total: number;
  private readonly situations: readonly string[] | null;
  private readonly ignore: (i: number) => boolean;
  private readonly isTrained: (i: number) => boolean;
  private readonly similar: Neighbours;
  private readonly twins: Neighbours;
  private readonly alike: Neighbours;
  private readonly rules: PlaceRule[];
  private readonly recent: ArrayLike<number>[] = [];
  private readonly suspects = new Map<number, number>();
  private readonly clear: boolean[] = [];
  private readonly noise: ArrayLike<number>[] = [];
  private readonly noiseCounts: number[] = [];
  private listenings = 0;
  private frogListenings = 0;
  readonly findings = new Map<number, Heard>();
  /** The highest score of each species in the whole recording. */
  readonly maxima: Float32Array;
  /** null, or the species that may be singing now (the list may be empty). */
  doubt: number[] | null = null;

  constructor({
    total,
    situations = null,
    sensitivity = 'normal',
    ignore = () => false,
    isTrained = () => true,
    isNew = () => false,
    similar = {},
    twins = {},
    alike = {},
  }: DeciderOptions) {
    this.total = total;
    this.situations = situations;
    this.ignore = ignore;
    this.isTrained = isTrained;
    this.similar = similar;
    this.twins = twins;
    this.alike = alike;
    this.rules = Array.from({ length: total }, (_, i) => {
      const situation = situations
        ? (situations[i] as string)
        : isNew(i)
          ? 'semLugarNova'
          : 'semLugar';
      return placeRule(situation, sensitivity);
    });
    this.maxima = new Float32Array(total);
  }

  /**
   * One listening. t is the second where the 3 s window ended; noises holds the scores of voice,
   * music, rain...; frog, the score of "is any anuran singing?". Gives the species heard first now.
   */
  hear(t: number, scores: ArrayLike<number>, noises: ArrayLike<number> = [], frog = 1): number[] {
    this.recent.push(scores);
    if (this.recent.length > RULES.memory) {
      this.recent.shift();
    }
    this.noise.push(noises);
    if (this.noise.length > RULES.memory) {
      this.noise.shift();
    }
    Array.from(noises).forEach((score, k) => {
      if (score >= 0.5) {
        this.noiseCounts[k] = (this.noiseCounts[k] || 0) + 1;
      }
    });
    this.listenings += 1;
    const first: number[] = [];
    for (let i = 0; i < this.total; i++) {
      const score = scores[i] as number;
      if (score > (this.maxima[i] as number)) {
        this.maxima[i] = score;
      }
      const rule = this.rules[i] as PlaceRule;
      let finding = this.findings.get(i);
      if (score < rule.cut * 0.6 && !finding) {
        continue; // almost always it stops here
      }
      if (this.ignore(i)) {
        continue;
      }

      // A mean that gives more weight to the high scores.
      let sum = 0;
      let support = 0;
      for (const past of this.recent) {
        sum += Math.exp(5 * (past[i] as number));
        if ((past[i] as number) >= rule.cut * 0.6) {
          support++;
        }
      }
      const mean = Math.log(sum / this.recent.length) / 5;
      const heard = mean >= rule.cut && (support >= rule.support || score >= rule.sure);

      if (heard && !finding) {
        finding = {
          i,
          melhor: 0,
          vezes: 0,
          ultima: t,
          momentos: [],
          situacao: this.situations ? (this.situations[i] as string) : 'semLugar',
          treinada: this.isTrained(i),
        };
        this.findings.set(i, finding);
        first.push(i);
      }
      if (!finding) {
        continue;
      }
      finding.melhor = Math.max(finding.melhor, mean);
      if (score >= rule.cut * 0.6) {
        finding.vezes += 1;
      }
      if (score >= rule.cut) {
        finding.ultima = t;
        const start = Math.max(0, t - 3);
        const last = finding.momentos.at(-1);
        if (last && start <= last[1] + 1) {
          last[1] = t;
        } else {
          finding.momentos.push([start, t]);
        }
      }
    }
    for (const finding of this.findings.values()) {
      finding.cantando = t - finding.ultima < RULES.forget;
    }
    this.suspect(frog >= RULES.hasFrog);
    return first;
  }

  // An anuran is singing but no species reached the minimum score? Keeps the candidates.
  private suspect(isClear: boolean): void {
    this.clear.push(isClear);
    if (this.clear.length > RULES.memory) {
      this.clear.shift();
    }
    const add = (sums: Map<number, number>, scores: ArrayLike<number>) => {
      for (let i = 0; i < this.total; i++) {
        const score = scores[i] as number;
        const away = ['fora', 'longe'].includes(this.situations?.[i] as string);
        if (score >= RULES.candidate && !this.ignore(i) && !away) {
          sums.set(i, (sums.get(i) || 0) + score);
        }
      }
      return sums;
    };
    if (isClear) {
      this.frogListenings++;
      add(this.suspects, this.recent.at(-1) as ArrayLike<number>);
    }
    this.doubt = null;
    const singing = [...this.findings.values()].some((finding) => finding.cantando);
    if (singing || this.clear.filter(Boolean).length < 2) {
      return;
    }
    this.doubt = strongest(this.recent.reduce(add, new Map<number, number>()));
  }

  get hasFrog(): boolean {
    return this.frogListenings >= 2;
  }

  /** The three best candidates of the whole recording, for when nothing was confirmed. */
  guesses(): number[] {
    return this.hasFrog ? strongest(this.suspects) : [];
  }

  /** The noise heard in more than a third of the listenings, or null. */
  generalNoise(names: readonly string[]): string | null {
    const most = Math.max(...this.noiseCounts.filter(Boolean));
    const k = this.noiseCounts.indexOf(most);
    return k >= 0 && (this.noiseCounts[k] as number) > this.listenings / 3
      ? (names[k] as string)
      : null;
  }

  /** The noise that is in the way now, or null. */
  disturbing(names: readonly string[]): string | null {
    if (this.noise.length < 3) {
      return null;
    }
    const means = names.map(
      (_, k) => this.noise.slice(-3).reduce((sum, scores) => sum + (scores[k] || 0), 0) / 3,
    );
    const k = means.indexOf(Math.max(...means));
    return (means[k] as number) >= 0.5 ? (names[k] as string) : null;
  }

  /**
   * From the surest to the least sure. Of two with similar calls, heard at the same time, the one
   * that lives here stays; if both live here, the much stronger one. The other becomes "também
   * pode ser". With no place, any anuran of the world could be there: of those that sound at once,
   * only the strongest stays.
   */
  list(): Listed[] {
    const all = [...this.findings.values()].map((finding) => ({ ...finding, rivais: [] }));
    const sorted = this.byPlace(all).sort((a, b) => b.melhor - a.melhor);
    const kept: Listed[] = [];
    const distance = (one: Listed) => ['esperada', 'rara', 'longe', 'fora'].indexOf(one.situacao);
    for (const one of sorted) {
      const k = kept.findIndex(
        (other) =>
          sameMoments(one, other) &&
          (!this.situations ||
            (this.soundAlike(one.i, other.i) &&
              (distance(one) !== distance(other) || one.melhor < other.melhor * RULES.rival))),
      );
      const other = kept[k];
      if (!other) {
        kept.push(one);
      } else if (distance(one) < distance(other)) {
        one.rivais = [other.i, ...other.rivais.filter((j) => j !== one.i)];
        kept[k] = one;
      } else {
        other.rivais.push(one.i);
      }
    }
    // A similar one that got almost as high also lowers the certainty, even without being found.
    for (const one of kept) {
      for (const j of this.neighbours(one.i)) {
        const maximum = this.maxima[j] as number;
        if (
          !this.findings.has(j) &&
          maximum >= one.melhor * RULES.rival &&
          maximum >= 0.2 &&
          !one.rivais.includes(j) &&
          !this.ignore(j) &&
          this.situations?.[j] !== 'fora'
        ) {
          one.rivais.push(j);
        }
      }
    }
    // Twins that live here: the app always says that it may be the other one.
    for (const one of kept) {
      for (const j of this.twins[one.i] || []) {
        if (
          !one.rivais.includes(j) &&
          !kept.some((other) => other.i === j) &&
          !['fora', 'longe'].includes(this.situations?.[j] as string)
        ) {
          one.rivais.push(j);
        }
      }
    }
    return kept;
  }

  // Heard a species that is not expected here, and another with almost the same call is: it is
  // probably the one that lives here. The app names this one, with little certainty, and warns.
  private byPlace(all: Listed[]): Listed[] {
    const situations = this.situations;
    if (!situations) {
      return all;
    }
    const expected = new Map(
      all.filter((one) => one.situacao === 'esperada').map((one) => [one.i, one]),
    );
    for (const one of all) {
      if (
        one.situacao === 'esperada' ||
        (one.situacao === 'rara' && one.melhor >= RULES.veryClear)
      ) {
        continue;
      }
      const sisters = [
        ...new Set([...(this.twins[one.i] || []), ...(this.alike[one.i] || [])]),
      ].filter((j) => situations[j] === 'esperada' && !this.ignore(j));
      if (!sisters.length) {
        continue;
      }
      const j = sisters.reduce((x, y) =>
        (this.maxima[y] as number) > (this.maxima[x] as number) ? y : x,
      );
      const local = expected.get(j);
      if (!local) {
        expected.set(j, {
          ...one,
          i: j,
          situacao: 'esperada',
          treinada: this.isTrained(j),
          melhor: Math.min(one.melhor, 0.49),
          rivais: [one.i],
        });
      } else {
        Object.assign(local, {
          rivais: [...local.rivais, one.i],
          vezes: Math.max(one.vezes, local.vezes),
          ultima: Math.max(one.ultima, local.ultima),
          cantando: one.cantando || local.cantando,
          momentos: join([...one.momentos, ...local.momentos]),
        });
      }
      one.outra = true;
    }
    return [
      ...expected.values(),
      ...all.filter((one) => !one.outra && one.situacao !== 'esperada'),
    ];
  }

  private neighbours(i: number): number[] {
    return this.similar[i] || [];
  }

  private soundAlike(a: number, b: number): boolean {
    return this.neighbours(a).includes(b) || this.neighbours(b).includes(a);
  }
}

const strongest = (sums: Map<number, number>) =>
  [...sums]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([i]) => i);

// Stretches that touch become one.
function join(moments: [number, number][]): [number, number][] {
  const joined: [number, number][] = [];
  for (const [start, end] of moments
    .map((m): [number, number] => [m[0], m[1]])
    .sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    if (last && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      joined.push([start, end]);
    }
  }
  return joined;
}

// Did they sing at the same moments? (at least half of the time of the weaker one)
function sameMoments(a: Heard, b: Heard): boolean {
  let total = 0;
  let common = 0;
  for (const [start, end] of a.momentos) {
    total += end - start;
    for (const [from, to] of b.momentos) {
      common += Math.max(0, Math.min(end, to) - Math.max(start, from));
    }
  }
  return !total || common / total >= 0.5;
}

export type NameCheck = { bate: 'sim' | 'talvez' | 'nao'; texto: string };

/**
 * conferirNome(): someone said the recording is of a species. score is its highest score; finding,
 * it in the list of findings; bestOther, the other strongest one.
 */
export function checkName({
  score,
  finding,
  bestOther,
  trained,
}: {
  score: number;
  finding?: Pick<Heard, 'melhor' | 'situacao'> | null;
  bestOther?: { grau: number } | null;
  trained: boolean;
}): NameCheck {
  if (finding && finding.melhor >= RULES.place.semLugar.cut && finding.situacao !== 'fora') {
    return { bate: 'sim', texto: 'O app também ouviu esta espécie na gravação.' };
  }
  if (finding) {
    return { bate: 'talvez', texto: 'O app ouviu algo parecido, mas com pouca certeza.' };
  }
  if (bestOther && bestOther.grau >= 2 && score < 0.2) {
    return { bate: 'nao', texto: 'O app ouviu outra espécie, e esta não.' };
  }
  if (score >= 0.1) {
    return {
      bate: 'talvez',
      texto: 'Não dá para garantir: o canto apareceu fraco ou misturado.',
    };
  }
  if (!trained) {
    return {
      bate: 'talvez',
      texto:
        'O app conhece pouco o canto desta espécie. Compare de ouvido com uma gravação de referência.',
    };
  }
  return { bate: 'nao', texto: 'O app não ouviu esta espécie nesta gravação.' };
}
