// The search of listarEspecies() in app.js.

import type { AppSpecies } from '@/lib/app-species';
import { toSearchKey, withoutAccents } from '@/lib/text';
import type { World } from '@/lib/world';

export type NearbyItem = AppSpecies | { sci: string; family: string };

/** key: toSearchKey() of what was typed. The app's species first, then the others of the world. */
export function searchSpecies(
  key: string,
  lists: { species: AppSpecies[]; world: World },
): NearbyItem[] {
  const { species, world } = lists;
  const known = new Set(species.map((one) => one.sci));
  const found = species.filter((one) =>
    toSearchKey(
      `${one.sci} ${one.pop || ''} ${one.ap || ''} ${one.en || ''} ${one.fam} ${one.grupo}`,
    ).includes(key),
  );
  const others = world.especies
    // The name from outside the model keeps its hyphens and dots, as in the current app.
    .filter(([sci]) => !known.has(sci) && withoutAccents(sci).includes(key))
    .map(([sci, family]) => ({ sci, family: world.familias[family] as string }));
  return [...found, ...others];
}
