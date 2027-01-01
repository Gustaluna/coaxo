// What the album and one sticker show, without a screen: lista(), faseDe(), MEDALHAS, quandoMais()
// and the texts of abrir() and abrirFigurinha() of album.js.

import type { Place } from '@/lib/place';
import type { World } from '@/lib/world';
import type { Preferences } from '@/preferences/preferences';
import type { Situation } from '@/region/situations';
import type { Encounter } from '@/storage/types.ts';
import type { Album } from './album-store';

export type Scope = Preferences['escopo'];
export type Show = 'todas' | 'coladas' | 'faltam';

/** What the album needs from a species of the app. */
export type Card = { pop?: string; fam?: string; grupo?: string; inat?: number };

export type Sources = {
  album: Album;
  /** The species of the app, by scientific name. */
  species: ReadonlyMap<string, Card>;
  world: Pick<World, 'familias' | 'paises' | 'especies'>;
  /** dados/outras.json. */
  others: Record<string, { grupo?: string }>;
  /** Of the chosen place; null with no place or in no country. */
  country: string | null;
  /** daqui(): what is expected or rare at the place, the most likely first. */
  here: { sci: string; situation: Situation | null }[];
};

type Listed = { sci: string; situation: Situation | null; family: string; group: string };

export type Sticker = {
  sci: string;
  name?: string;
  group: string;
  number?: number;
  situation: Situation | null;
  has: boolean;
  times: number;
  /** For the photo: only a species of the app has one. */
  card?: Card;
};

export function listSpecies(which: Scope, sources: Sources): Listed[] {
  const { album, species, world, others, country, here } = sources;
  const rows = new Map(world.especies.map((row) => [row[0], row]));
  const whole = (sci: string, situation: Situation | null = null): Listed => {
    const card = species.get(sci);
    const row = rows.get(sci);
    return {
      sci,
      situation,
      family: card?.fam || (row && world.familias[row[1]]) || 'Família a definir',
      group: card?.grupo || others[sci]?.grupo || 'Rã',
    };
  };
  let list: Listed[];
  if (which === 'minhas') {
    list = [...album.bySpecies.keys()].map((sci) => whole(sci));
  } else if (which === 'pais') {
    list = country
      ? world.especies
          .filter((row) => `${row[3]},${row[4]}`.split(',').includes(country))
          .map((row) => whole(row[0]))
      : [];
  } else {
    list = here.map((one) => whole(one.sci, one.situation));
  }
  const count: Record<string, number> = {};
  for (const one of list) {
    count[one.family] = (count[one.family] || 0) + 1;
  }
  return list.sort(
    (a, b) =>
      (count[b.family] as number) - (count[a.family] as number) ||
      a.family.localeCompare(b.family) ||
      a.sci.localeCompare(b.sci),
  );
}

export function toSticker(
  one: { sci: string; group?: string; situation?: Situation | null; number?: number },
  sources: Pick<Sources, 'album' | 'species'>,
): Sticker {
  const card = sources.species.get(one.sci);
  const encounters = sources.album.bySpecies.get(one.sci);
  return {
    sci: one.sci,
    name: card?.pop,
    group: one.group || card?.grupo || '',
    number: one.number,
    situation: one.situation ?? null,
    has: !!encounters,
    times: encounters?.length ?? 0,
    card,
  };
}

// The phase grows with the number of different species: from egg to adult.
const PHASES: [from: number, name: string][] = [
  [0, 'Ovo'],
  [1, 'Girino'],
  [5, 'Girino com pernas'],
  [12, 'Filhote fora d’água'],
  [25, 'Adulto'],
  [50, 'Dono do brejo'],
  [100, 'Lenda do brejo'],
];

export function phaseOf(count: number): { name: string; part: number; next: string } {
  const k = PHASES.findLastIndex(([from]) => count >= from);
  const [from, name] = PHASES[k] as [number, string];
  const after = PHASES[k + 1];
  if (!after) {
    return { name, part: 1, next: '' };
  }
  const missing = after[0] - count;
  return {
    name,
    part: (count - from) / (after[0] - from),
    next: ` Falta${missing > 1 ? 'm' : ''} ${missing} para “${after[1]}”.`,
  };
}

type Counts = Album & { byRecording: number[]; wholeGenus: boolean };

type Medal = {
  name: string;
  rule: string;
  /** The drawing: one simple line, in 24 by 24. */
  path: string;
  progress(counts: Counts): [done: number, of: number];
};

const yes = (condition: boolean): [number, number] => [condition ? 1 : 0, 1];

// RARIDADE of juntar.js has one entry for each of these.
const UNCOMMON: (Situation | undefined)[] = ['rara', 'longe', 'fora'];

const MEDALS: Medal[] = [
  {
    name: 'Primeiro coaxo',
    rule: 'Cole a primeira figurinha',
    path: 'M12 4v9M8.5 9.5 12 13l3.5-3.5M6 18h12',
    progress: (c) => [c.bySpecies.size, 1],
  },
  {
    name: 'Trio da noite',
    rule: 'Três espécies na mesma gravação',
    path: 'M5 15v-4M12 18V6M19 15v-4',
    progress: (c) => [Math.max(0, ...c.byRecording), 3],
  },
  {
    name: 'Coruja',
    rule: 'Um encontro entre meia-noite e 4 da manhã',
    path: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z',
    progress: (c) => yes(c.encounters.some((e) => new Date(e.quando).getHours() < 4)),
  },
  {
    name: 'Olho vivo',
    rule: 'Cinco espécies com foto sua',
    path: 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
    progress: (c) => [new Set(c.encounters.filter((e) => e.foto).map((e) => e.sci)).size, 5],
  },
  {
    name: 'Som e imagem',
    rule: 'A mesma espécie pela foto e pelo canto, no mesmo encontro',
    path: 'M4 10v4M7.5 8v8M11 10v4M14 7h6v10h-6zM14 14l2-2 4 4',
    progress: (c) => yes(c.encounters.some((e) => e.como === 'canto e foto')),
  },
  {
    name: 'Viajante',
    rule: 'Encontros em três lugares',
    path: 'M12 21s6-5.6 6-10A6 6 0 0 0 6 11c0 4.4 6 10 6 10ZM12 9v4M10 11h4',
    progress: (c) => [new Set(c.encounters.map((e) => e.lugar?.nome).filter(Boolean)).size, 3],
  },
  {
    name: 'Raridade',
    rule: 'Uma espécie incomum ou rara no lugar',
    path: 'm12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9Z',
    progress: (c) => yes(c.encounters.some((e) => UNCOMMON.includes(e.situacao as Situation))),
  },
  {
    name: 'Velho conhecido',
    rule: 'A mesma espécie dez vezes',
    path: 'M12 20s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.5C19 15.6 12 20 12 20Z',
    progress: (c) => [Math.max(0, ...[...c.bySpecies.values()].map((l) => l.length)), 10],
  },
  {
    name: 'Gênero completo',
    rule: 'Todas as espécies de um gênero da sua região (três ou mais)',
    path: 'M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z',
    progress: (c) => yes(c.wholeGenus),
  },
];

export const genusOf = (sci: string): string => sci.split(' ')[0] as string;

function byGenus<T extends { sci: string }>(list: T[]): [genus: string, items: T[]][] {
  const genera = new Map<string, T[]>();
  for (const one of list) {
    const same = genera.get(genusOf(one.sci));
    if (same) {
      same.push(one);
    } else {
      genera.set(genusOf(one.sci), [one]);
    }
  }
  return [...genera];
}

export type MedalState = { name: string; rule: string; path: string; earned: boolean };

/** The nine achievements, in order. `here` is the list of the region. */
export function medalsOf(album: Album, here: { sci: string }[]): MedalState[] {
  const byRecording = new Map<unknown, number>();
  for (const e of album.encounters) {
    if (e.gravacao) {
      byRecording.set(e.gravacao, (byRecording.get(e.gravacao) || 0) + 1);
    }
  }
  const counts: Counts = {
    ...album,
    byRecording: [...byRecording.values()],
    wholeGenus: byGenus(here).some(
      ([, list]) => list.length >= 3 && list.every((one) => album.bySpecies.has(one.sci)),
    ),
  };
  return MEDALS.map(({ name, rule, path, progress }) => {
    const [done, of] = progress(counts);
    const earned = done >= of;
    const partial = !earned && of > 1 ? ` (${Math.min(done, of)} de ${of})` : '';
    return { name, rule: rule + partial, path, earned };
  });
}

export function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
}

export type Family = {
  name: string;
  have: number;
  total: number;
  text?: string;
  genera: [genus: string, stickers: Sticker[]][];
};

export type AlbumModel = {
  scope: Scope;
  show: Show;
  noPlace: boolean;
  species: number;
  phase: ReturnType<typeof phaseOf>;
  encounters: number;
  /** null in "As minhas". */
  score: { have: number; total: number; where: string } | null;
  medals: MedalState[];
  families: Family[];
  /** Found, but not in the list of this place. */
  outside: Sticker[];
  /** The page is only made again when this changes. */
  key: string;
};

export type AlbumChoice = {
  scope: Scope;
  show: Show;
  place: Place | null;
  covers: Record<string, number | 'app'>;
  /** dados/fichas.json. */
  familyTexts: Record<string, string[]>;
};

export function albumModel(sources: Sources, choice: AlbumChoice): AlbumModel {
  const { album, world } = sources;
  const { show, place, covers, familyTexts } = choice;
  // With no place there is no list of a region or country; the choice saved stays as it was.
  const scope = !place && choice.scope !== 'minhas' ? 'minhas' : choice.scope;
  const country = place ? sources.country : null;
  const list = listSpecies(scope, { ...sources, country });
  const here = scope === 'aqui' ? list : listSpecies('aqui', sources);
  const has = (sci: string) => album.bySpecies.has(sci);

  const totals: Record<string, [have: number, total: number]> = {};
  const shown = new Map<string, Sticker[]>();
  list.forEach((one, i) => {
    let total = totals[one.family];
    if (!total) {
      total = [0, 0];
      totals[one.family] = total;
    }
    total[1] += 1;
    if (has(one.sci)) {
      total[0] += 1;
    }
    if (show === 'coladas' ? !has(one.sci) : show === 'faltam' && has(one.sci)) {
      return;
    }
    const sticker = toSticker({ ...one, number: i + 1 }, sources);
    const same = shown.get(one.family);
    if (same) {
      same.push(sticker);
    } else {
      shown.set(one.family, [sticker]);
    }
  });

  const listed = new Set(list.map((one) => one.sci));
  const outside =
    scope === 'minhas' || show === 'faltam'
      ? []
      : listSpecies('minhas', sources)
          .filter((one) => !listed.has(one.sci))
          .map((one) => toSticker(one, sources));

  const where = {
    aqui: place ? `em ${place.nome}` : '',
    pais: country ? `em ${world.paises[country] || ''}` : '',
    minhas: '',
  }[scope];
  const last = album.encounters.at(-1);
  return {
    scope,
    show,
    noPlace: !place,
    species: album.bySpecies.size,
    phase: phaseOf(album.bySpecies.size),
    encounters: album.encounters.length,
    score:
      scope === 'minhas'
        ? null
        : { have: list.filter((one) => has(one.sci)).length, total: list.length, where },
    medals: medalsOf(album, here),
    families: [...shown].map(([name, stickers]) => ({
      name,
      have: (totals[name] as [number, number])[0],
      total: (totals[name] as [number, number])[1],
      text: familyTexts[name]?.[0],
      genera: byGenus(stickers),
    })),
    outside,
    key: JSON.stringify([
      scope,
      show,
      place?.nome,
      sources.country,
      list.length,
      list[0]?.sci,
      list.at(-1)?.sci,
      album.encounters.length,
      last?.id,
      covers,
    ]),
  };
}

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const DAY = { day: 'numeric', month: 'short', year: 'numeric' } as const;

const HOW: Record<string, string> = {
  canto: 'Pelo canto',
  foto: 'Pela foto',
  'canto e foto': 'Pelo canto e pela foto',
  visto: 'Anotado por você',
};

export type Bar = { title: string; axis: string; count: number };

export function bestHours(hours: number[]): string {
  const total = hours.reduce((sum, count) => sum + count, 0);
  if (total < 3) {
    return 'Com mais encontros, aparece aqui o melhor horário para procurar.';
  }
  let best = 0;
  let most = -1;
  for (let i = 0; i < 24; i++) {
    const sum =
      (hours[i] as number) + (hours[(i + 1) % 24] as number) + (hours[(i + 2) % 24] as number);
    if (sum > most) {
      most = sum;
      best = i;
    }
  }
  const percent = Math.round((most / total) * 100);
  return `${percent}% dos seus encontros foram entre ${best} h e ${(best + 3) % 24} h.`;
}

export type Entry = {
  id: number | undefined;
  recording: Encounter['gravacao'];
  when: string;
  how: string;
  place?: string;
};

export type History = {
  since: string;
  total: number;
  heard: number;
  seen: number;
  /** [lat, lon] of each place. */
  points: [number, number][];
  /** From noon to noon. */
  hours: Bar[];
  best: string;
  months: Bar[];
  places: [name: string, count: number][];
  /** The newest first. */
  entries: Entry[];
};

/** The story of the encounters with one species; `list` has the oldest first and is not empty. */
export function historyOf(list: Encounter[]): History {
  const hours = Array<number>(24).fill(0);
  const months = Array<number>(12).fill(0);
  const places = new Map<string, { count: number; place: Place | null }>();
  for (const one of list) {
    const date = new Date(one.quando);
    hours[date.getHours()] = (hours[date.getHours()] as number) + 1;
    months[date.getMonth()] = (months[date.getMonth()] as number) + 1;
    const name = one.lugar?.nome || 'Lugar não informado';
    const known = places.get(name) ?? { count: 0, place: one.lugar };
    known.count += 1;
    places.set(name, known);
  }
  const hour = (i: number) => (i + 12) % 24;
  return {
    since: new Date((list[0] as Encounter).quando).toLocaleDateString('pt-BR', DAY),
    total: list.length,
    heard: list.filter((one) => one.como.includes('canto')).length,
    seen: list.filter((one) => one.como.includes('foto') || one.como === 'visto').length,
    points: [...places.values()].flatMap(({ place }) =>
      place ? [[place.lat, place.lon] as [number, number]] : [],
    ),
    hours: Array.from({ length: 24 }, (_, i) => ({
      title: `${hour(i)} h`,
      axis: hour(i) % 6 === 0 ? `${hour(i)} h` : '',
      count: hours[hour(i)] as number,
    })),
    best: bestHours(hours),
    months: MONTHS.map((month, i) => ({
      title: month,
      axis: (month[0] as string).toUpperCase(),
      count: months[i] as number,
    })),
    places: [...places]
      .sort((a, b) => b[1].count - a[1].count)
      .map(([name, { count }]) => [name, count]),
    entries: list
      .slice()
      .reverse()
      .map((one) => ({
        id: one.id,
        recording: one.gravacao,
        when: new Date(one.quando).toLocaleString('pt-BR', {
          ...DAY,
          hour: '2-digit',
          minute: '2-digit',
        }),
        how:
          (HOW[one.como] || '') +
          (one.certeza ? `, ${one.certeza.pct}% (${one.certeza.texto})` : ''),
        place: one.lugar?.nome,
      })),
  };
}
