import { loadData, loadJson } from './app-data';
import { sharedUrl } from './site-paths';

// decisao.js (poucasAmostras): below this a species is shown as "em teste".
const FEW_SAMPLES = 10;

type Point = [lat: number, lon: number];
type Test = { acertou: number; de: number };

/** What was taught to the app about a species. The field names are those of the current app. */
export type Taught = {
  aqui: boolean;
  am: number;
  gravacoes: number;
  noites: number;
  antes: number;
  uma: boolean;
  teste?: Test;
  creditos: string[];
};

export type AppSpecies = {
  sci: string;
  pop?: string;
  ap?: string;
  en?: string;
  fam: string;
  grupo: string;
  am: number;
  inat?: number;
  gbif?: number;
  pa?: string;
  intro?: string;
  pontos?: Point[];
  gravada?: Point[];
  trocado: boolean;
  ensinada?: Taught;
};

type Card = Pick<
  AppSpecies,
  'sci' | 'pop' | 'ap' | 'en' | 'fam' | 'grupo' | 'inat' | 'gbif' | 'pa' | 'intro'
>;
type ModelFile = { especies: (Card & { am: number })[] };

/** One entry of extra.json. The names of a new species may sit inside "ficha". */
type TaughtEntry = Card & {
  ficha?: Card;
  am: number;
  pontos?: Point[];
  gravacoes: number;
  noites?: number;
  uma?: number;
  teste?: Test;
  creditos?: string[];
};

type ExtraFile = {
  especies: (TaughtEntry & { parecidas?: string[]; gemeas?: string[] })[];
  teto?: Record<string, number>;
  lugares?: Record<string, Point[]>;
};

async function merge(): Promise<AppSpecies[]> {
  const [model, extra] = await Promise.all([
    loadJson<ModelFile>(sharedUrl('modelo/especies.json')),
    // As iniciar() in app.js: without extra.json the app goes on with the model's species.
    loadJson<ExtraFile>(sharedUrl('modelo/extra.json')).catch((): ExtraFile => ({ especies: [] })),
  ]);
  const ceilings = extra.teto ?? {};
  const recorded = extra.lugares ?? {};
  const species: AppSpecies[] = model.especies.map((one) => ({
    ...one,
    gravada: recorded[one.sci],
    trocado: one.sci in ceilings,
  }));
  const index = new Map(species.map((one, i) => [one.sci, i]));
  for (const entry of extra.especies) {
    let i = index.get(entry.sci);
    if (i === undefined) {
      i = species.length;
      index.set(entry.sci, i);
      const { pop, ap, en, fam, grupo, inat, gbif, pa, intro } = entry.ficha || entry;
      const card = { sci: entry.sci, pop, ap, en, fam, grupo, inat, gbif, pa, intro };
      species.push({ ...card, am: 0, trocado: false });
    }
    const known = species[i] as AppSpecies;
    species[i] = {
      ...known,
      am: (known.am || 0) + entry.am,
      pontos: [...(known.pontos ?? []), ...(entry.pontos ?? [])],
      ensinada: {
        // What is taught on this device comes from the database, which this app does not read yet.
        aqui: false,
        am: entry.am,
        gravacoes: entry.gravacoes,
        noites: entry.noites || entry.am,
        antes: known.am || 0,
        uma: !!entry.uma,
        teste: entry.teste,
        creditos: [...(known.ensinada?.creditos ?? []), ...(entry.creditos ?? [])],
      },
    };
  }
  return species;
}

let merged: Promise<AppSpecies[]> | undefined;

/**
 * modelo/especies.json, then the species that only exist in extra.json: the list of
 * montarEspecies() in app.js, without what was taught on this device.
 */
export function loadAppSpecies(): Promise<AppSpecies[]> {
  merged ??= merge().catch((error: unknown) => {
    merged = undefined;
    throw error;
  });
  return merged;
}

/** Who sounds like whom, by number of the species of loadAppSpecies(). */
export type Neighbours = {
  /** parecidas of app.js: dados/parecidas.json with those of extra.json. */
  similar: Record<number, number[]>;
  /** gemeas: calls that not even the training could tell apart. */
  twins: Record<number, number[]>;
  /** quaseIguais: dados/iguais.json. */
  alike: Record<number, number[]>;
};

async function mergeNeighbours(): Promise<Neighbours> {
  const optional = (name: string) =>
    loadData<Record<string, number[]>>(name).catch((): Record<string, number[]> => ({}));
  const [species, extra, similar, alike] = await Promise.all([
    loadAppSpecies(),
    loadJson<ExtraFile>(sharedUrl('modelo/extra.json')).catch((): ExtraFile => ({ especies: [] })),
    optional('parecidas'),
    optional('iguais'),
  ]);
  const index = new Map(species.map((one, i) => [one.sci, i]));
  const numbers = (names: string[]) =>
    names.map((sci) => index.get(sci)).filter((j): j is number => j !== undefined);
  const merged: Record<number, number[]> = { ...similar };
  const twins: Record<number, number[]> = {};
  for (const entry of extra.especies) {
    const i = index.get(entry.sci) as number;
    if (entry.parecidas) {
      merged[i] = [
        ...new Set([...(merged[i] ?? []), ...numbers(entry.parecidas).filter((j) => j !== i)]),
      ];
    }
    if (entry.gemeas) {
      twins[i] = numbers(entry.gemeas);
    }
  }
  return { similar: merged, twins, alike };
}

let neighbours: Promise<Neighbours> | undefined;

export function loadNeighbours(): Promise<Neighbours> {
  neighbours ??= mergeNeighbours().catch((error: unknown) => {
    neighbours = undefined;
    throw error;
  });
  return neighbours;
}

/** emTeste() of app.js. */
export function isInTesting(species: AppSpecies): boolean {
  return (species.am || 0) < FEW_SAMPLES;
}
