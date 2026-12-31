import { loadJson } from './app-data';
import { sharedUrl } from './site-paths';

export type AppSpecies = {
  sci: string;
  pop?: string;
  ap?: string;
  en?: string;
  fam: string;
  grupo: string;
  am: number;
};

type SpeciesFile = { especies: AppSpecies[] };
// In extra.json the names of a new species may sit inside "ficha".
type TaughtSpecies = AppSpecies & { ficha?: AppSpecies };

function toSpecies({ sci, pop, ap, en, fam, grupo }: AppSpecies, am: number): AppSpecies {
  return {
    sci,
    fam,
    grupo,
    am,
    ...(pop !== undefined && { pop }),
    ...(ap !== undefined && { ap }),
    ...(en !== undefined && { en }),
  };
}

async function merge(): Promise<AppSpecies[]> {
  const [model, extra] = await Promise.all([
    loadJson<SpeciesFile>(sharedUrl('modelo/especies.json')),
    // As iniciar() in app.js: without extra.json the app goes on with the model's species.
    loadJson<{ especies: TaughtSpecies[] }>(sharedUrl('modelo/extra.json')).catch(() => ({
      especies: [],
    })),
  ]);
  const species = model.especies.map((one) => toSpecies(one, one.am));
  const index = new Map(species.map((one, i) => [one.sci, i]));
  for (const taught of extra.especies) {
    let i = index.get(taught.sci);
    if (i === undefined) {
      i = species.length;
      index.set(taught.sci, i);
      species.push(toSpecies({ ...(taught.ficha || taught), sci: taught.sci }, 0));
    }
    const known = species[i] as AppSpecies;
    species[i] = { ...known, am: (known.am || 0) + taught.am };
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
