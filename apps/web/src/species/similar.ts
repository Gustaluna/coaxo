// The "Cantos parecidos" of montarEspecies() in app.js, without what is taught on this device.

import { loadData, loadJson } from '@/lib/app-data';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { sharedUrl } from '@/lib/site-paths';

/** parecidas.json: positions in the species list of the model. */
type Lookalikes = Record<string, number[]>;
type ExtraFile = { especies: { sci: string; parecidas?: string[] }[] };

async function build() {
  const [species, file, extra] = await Promise.all([
    loadAppSpecies(),
    loadData<Lookalikes>('parecidas').catch((): Lookalikes => ({})),
    loadJson<ExtraFile>(sharedUrl('modelo/extra.json')).catch((): ExtraFile => ({ especies: [] })),
  ]);
  const index = new Map(species.map((one, i) => [one.sci, i]));
  const similar: Lookalikes = { ...file };
  for (const { sci, parecidas } of extra.especies) {
    const i = index.get(sci) as number;
    if (parecidas) {
      const added = parecidas
        .map((other) => index.get(other))
        .filter((j): j is number => j !== undefined && j !== i);
      similar[i] = [...new Set([...(similar[i] ?? []), ...added])];
    }
  }
  return { species, index, similar };
}

let built: ReturnType<typeof build> | undefined;

/** The species whose song may be mistaken for this one; none for a species the app does not know. */
export async function loadSimilar(sci: string): Promise<AppSpecies[]> {
  built ??= build().catch((error: unknown) => {
    built = undefined;
    throw error;
  });
  const { species, index, similar } = await built;
  const i = index.get(sci);
  return i === undefined ? [] : (similar[i] ?? []).map((j) => species[j] as AppSpecies);
}
