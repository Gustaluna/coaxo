// dossie() of catalogo.js: everything the files say about a species, known to the app or not.

import { loadData } from '@/lib/app-data';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { loadWorld } from '@/lib/world';

export type Source = [citation: string, link: string];

/** nota(): the note about the species, its genus, its family or all anurans. */
export type Note = {
  /** Which one it is: "s:name", "g:genus", "f:family" or "*". */
  from: string;
  text: string;
  sources: string[];
};

type Range = [from: number, to: number];

/** The row of fichas.json or outras.json. The field names are those of the data. */
export type SpeciesFacts = {
  tam?: number;
  macho?: Range;
  femea?: Range;
  n_sexo?: [males: number, females: number];
  come?: string;
  onde?: string;
  hora?: string;
  nasce?: string;
  ovos?: Range;
  vida?: number;
  uf?: string[];
  ufa?: string[];
  fonte_sexo?: string;
  fonte_tam?: string;
  grupo?: string;
  en?: string;
  iucn?: string;
  aweb?: number;
};

export type Dossier = {
  sci: string;
  /** Null: the app does not know it by its song. */
  species: AppSpecies | null;
  pop?: string;
  ap?: string;
  en?: string;
  fam: string;
  grupo: string;
  inat?: number;
  gbif?: number;
  facts: SpeciesFacts;
  /** Country codes. */
  countries: string[];
  introduced: string[];
  countryName(code: string): string;
  iucn: string;
  amphibiaWeb: number;
  poison?: Note & { level: number };
  food?: Note;
  sexes?: Note;
  song?: [text: string, source: string];
  about?: [text: string, sources: string[]];
  familyText?: [text: string, sources: string[]];
  sources: Record<string, Source>;
};

type Notes<T> = Record<string, T>;

/** dados/fichas.json. */
type Sheets = {
  fichas: Record<string, SpeciesFacts>;
  fontes: Record<string, Source>;
  veneno: Notes<[level: number, text: string, sources: string[]]>;
  comida: Notes<[text: string, sources: string[]]>;
  sexo: Notes<[text: string, sources: string[]]>;
  canto: Record<string, [text: string, source: string]>;
  sobre: Record<string, [text: string, sources: string[]]>;
  familias: Record<string, [text: string, sources: string[]]>;
};

function findNote<T>(notes: Notes<T>, sci: string, family: string) {
  const genus = sci.split(' ')[0];
  for (const from of [`s:${sci}`, `g:${genus}`, `f:${family}`, '*']) {
    const value = notes[from];
    if (value) {
      return { from, value };
    }
  }
  return undefined;
}

const textNote = (found: { from: string; value: [string, string[]] } | undefined) =>
  found && { from: found.from, text: found.value[0], sources: found.value[1] };

const codes = (text: string | undefined) => (text ? text.split(',') : []);

export async function loadDossier(sci: string): Promise<Dossier> {
  const [sheets, world, all] = await Promise.all([
    loadData<Sheets>('fichas'),
    loadWorld(),
    // As in the current app: without the model's list the page says the app does not know it.
    loadAppSpecies().catch((): AppSpecies[] => []),
  ]);
  const row = world.especies.find((one) => one[0] === sci);
  const facts =
    sheets.fichas[sci] ||
    (
      await loadData<Record<string, SpeciesFacts>>('outras').catch(
        (): Record<string, SpeciesFacts> => ({}),
      )
    )[sci] ||
    {};
  const species = all.find((one) => one.sci === sci) ?? null;
  // What the model says wins over the row, even when it says nothing, as the spread of dossie().
  const merged: SpeciesFacts & Partial<AppSpecies> = { ...facts, ...species };
  const fam = species?.fam || (row && world.familias[row[1]]) || '';
  const poison = findNote(sheets.veneno, sci, fam);
  return {
    sci,
    species,
    pop: merged.pop,
    ap: merged.ap,
    en: merged.en || facts.en,
    fam,
    grupo: merged.grupo || facts.grupo || 'Anuro',
    inat: merged.inat,
    gbif: merged.gbif,
    facts,
    countries: codes(row ? row[3] : species?.pa),
    introduced: codes(row ? row[4] : species?.intro),
    countryName: (code) => world.paises[code] || code,
    iucn: facts.iucn || (row && world.situacoes[row[2]]) || '',
    amphibiaWeb: facts.aweb || row?.[5] || 0,
    poison: poison && {
      from: poison.from,
      level: poison.value[0],
      text: poison.value[1],
      sources: poison.value[2],
    },
    food: textNote(findNote(sheets.comida, sci, fam)),
    sexes: textNote(findNote(sheets.sexo, sci, fam)),
    song: sheets.canto[sci],
    about: sheets.sobre[sci],
    familyText: sheets.familias[fam],
    sources: sheets.fontes,
  };
}
