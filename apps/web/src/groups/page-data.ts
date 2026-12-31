import type { AppSpecies } from '@/lib/app-species';
import { type Group, groupOf } from './group-of';

/** One entry of dados/grupos.json. */
export type Reference = { curta: string; texto: string; link: string };
export type References = Record<string, Reference>;

/** dados/mundo.json: each species is [name, family index, ?, countries separated by commas]. */
export type World = {
  familias: string[];
  especies: [sci: string, family: number, unused: unknown, countries: string][];
};

export function brazilians(world: World): World['especies'] {
  return world.especies.filter((one) => one[3].split(',').includes('BR'));
}

/**
 * grupoPorFamilia() of grupos.js: the species the app does not recognize has no group, so it
 * takes the most common one of its family.
 */
function groupByFamily(
  world: World,
  species: AppSpecies[],
): (one: World['especies'][number]) => Group {
  const counts: Record<string, Partial<Record<Group, number>>> = {};
  for (const { fam, grupo } of species) {
    const group = groupOf(grupo || '');
    const family = counts[fam] ?? {};
    counts[fam] = family;
    family[group] = (family[group] || 0) + 1;
  }
  const known = new Map(species.map((one) => [one.sci, one]));
  return ([sci, family]) => {
    const one = known.get(sci);
    if (one) {
      return groupOf(one.grupo || '');
    }
    const count = counts[world.familias[family] ?? ''];
    if (!count) {
      return 'ra';
    }
    const [first] = Object.entries(count).sort((a, b) => b[1] - a[1]);
    return first?.[0] as Group;
  };
}

/** The species of Brazil that carry the name of a group, counted by family, largest first. */
export function brazilFamilies(
  world: World,
  species: AppSpecies[],
  group: Group,
): { total: number; families: [name: string, count: number][] } {
  const groupFor = groupByFamily(world, species);
  const own = brazilians(world).filter((one) => groupFor(one) === group);
  const counts: Record<string, number> = {};
  for (const [, family] of own) {
    const name = world.familias[family] as string;
    counts[name] = (counts[name] || 0) + 1;
  }
  return { total: own.length, families: Object.entries(counts).sort((a, b) => b[1] - a[1]) };
}

export function formatCount(count: number): string {
  return count.toLocaleString('pt-BR');
}

/** The address of a reference as it is shown: without "https://", "www." and the last slash. */
export function shortLink(link: string): string {
  return link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}
