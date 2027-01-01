// The list and the search of listarEspecies() in app.js.

import type { AppSpecies } from '@/lib/app-species';
import { formatCount, toSearchKey, withoutAccents } from '@/lib/text';
import type { World, WorldSpecies } from '@/lib/world';

export type NearbyItem = AppSpecies | { sci: string; family: string };

export type NearbyLists = {
  species: AppSpecies[];
  world: World;
  /** Names of the species the photo model knows. */
  byPhoto: Set<string>;
};

const outside = (world: World, [sci, family]: WorldSpecies): NearbyItem => ({
  sci,
  family: world.familias[family] as string,
});

/** key: toSearchKey() of what was typed. The app's species first, then the others of the world. */
export function searchSpecies(
  key: string,
  { species, world }: Pick<NearbyLists, 'species' | 'world'>,
): NearbyItem[] {
  const known = new Set(species.map((one) => one.sci));
  const found = species.filter((one) =>
    toSearchKey(
      `${one.sci} ${one.pop || ''} ${one.ap || ''} ${one.en || ''} ${one.fam} ${one.grupo}`,
    ).includes(key),
  );
  const others = world.especies
    // The name from outside the model keeps its hyphens and dots, as in the current app.
    .filter(([sci]) => !known.has(sci) && withoutAccents(sci).includes(key))
    .map((one) => outside(world, one));
  return [...found, ...others];
}

export function countText(count: number): string {
  return `${formatCount(count)} ${count === 1 ? 'encontrada' : 'encontradas'}`;
}

/** "Todas": the species known by song, by name, then those known only by photo; and #conta. */
export function listAll({ species, world, byPhoto }: NearbyLists): {
  items: NearbyItem[];
  text: string;
} {
  const known = new Set(species.map((one) => one.sci));
  const label = (one: AppSpecies) => one.pop || one.sci;
  const photoOnly = world.especies
    .filter(([sci]) => !known.has(sci) && byPhoto.has(sci))
    .map((one) => outside(world, one));
  const total = formatCount(species.length + photoOnly.length);
  return {
    items: [...species.toSorted((a, b) => label(a).localeCompare(label(b), 'pt')), ...photoOnly],
    text:
      `O app reconhece ${total} anuros do mundo: ${formatCount(species.length)} pelo canto ` +
      `e ${formatCount(byPhoto.size)} pela foto.`,
  };
}
