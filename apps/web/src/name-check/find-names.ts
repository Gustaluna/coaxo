// acharNomes() of app.js: which species the app knows by song have the name that was typed.

import type { AppSpecies } from '@/lib/app-species';
import { toSearchKey } from '@/lib/text';

// Under this many letters, nothing is searched.
export const MINIMUM_LETTERS = 3;

// Expected at the place first; a species with no situation counts as expected.
const ORDER: Record<string, number> = { esperada: 0, rara: 1, longe: 2, fora: 3 };

/**
 * key: what was compared. list: the numbers of the species that match, the likely ones first.
 * sameName: those whose common names match, in the order of the list of species.
 */
export function findNames(
  text: string,
  species: AppSpecies[],
  situations: string[] | null,
): { key: string; list: number[]; sameName: number[] } {
  const key = toSearchKey(text);
  if (key.length < MINIMUM_LETTERS) {
    return { key, list: [], sameName: [] };
  }
  const at = (i: number) => species[i] as AppSpecies;
  const common = (i: number) => `${at(i).pop || ''}, ${at(i).ap || ''}`;
  const matches = species
    .map((_, i) => i)
    .filter((i) => toSearchKey(`${common(i)}, ${at(i).sci}`).includes(key));
  const sameName = matches.filter((i) => toSearchKey(common(i)).includes(key));
  const weight = (i: number) => ORDER[situations?.[i] as string] ?? 0;
  const list = matches.sort((a, b) => weight(a) - weight(b) || (at(b).am || 0) - (at(a).am || 0));
  return { key, list, sameName };
}
