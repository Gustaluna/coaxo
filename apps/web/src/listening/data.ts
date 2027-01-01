// What the decision needs besides the sounds, and newDecisor() of app.js.

import { Decider } from '@/certainty/decider';
import {
  type AppSpecies,
  isInTesting,
  loadAppSpecies,
  loadNeighbours,
  type Neighbours,
} from '@/lib/app-species';
import { readPreferences } from '@/preferences/preferences';
import { readRegion } from '@/region/region';

const FEW_SAMPLES = 10;

export type ListeningData = { species: AppSpecies[]; neighbours: Neighbours };

export async function loadListeningData(): Promise<ListeningData> {
  const [species, neighbours] = await Promise.all([loadAppSpecies(), loadNeighbours()]);
  return { species, neighbours };
}

/** situacoes of app.js, by number of the species; null with no place or no count yet. */
export function situationsNow(species: AppSpecies[]): string[] | null {
  const region = readRegion();
  return region ? species.map((one) => region.situations.get(one.sci) as string) : null;
}

export function newDecider(
  { species, neighbours }: ListeningData,
  situations: string[] | null,
): Decider {
  const { sensibilidade, teste } = readPreferences();
  const at = (i: number) => species[i] as AppSpecies;
  return new Decider({
    total: species.length,
    situations,
    sensitivity: sensibilidade,
    ...neighbours,
    ignore: (i) => !teste && isInTesting(at(i)),
    isTrained: (i) => !isInTesting(at(i)),
    isNew: (i) => {
      const taught = at(i).ensinada;
      return !!taught && !taught.aqui && !taught.uma && taught.antes < FEW_SAMPLES;
    },
  });
}
