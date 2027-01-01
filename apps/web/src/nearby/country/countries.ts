// listarPais() of app.js. Simple version of P1: P3 owns it.

import { findRegion } from '@/lib/regions';
import { formatCount } from '@/lib/text';
import type { World } from '@/lib/world';
import { readPreferences } from '@/preferences/preferences';
import type { NearbyItem, NearbyLists } from '../search';

export type CountryOption = { code: string; name: string; count: number };

const countriesOf = (countries: string, introduced: string) =>
  `${countries},${introduced}`.split(',').filter(Boolean);

/** Every country with anurans, by name, with how many: native and introduced. */
export function countryOptions(world: World): CountryOption[] {
  const counts: Record<string, number> = {};
  for (const [, , , countries, introduced] of world.especies) {
    for (const code of new Set(countriesOf(countries, introduced))) {
      counts[code] = (counts[code] ?? 0) + 1;
    }
  }
  return Object.keys(counts)
    .map((code) => ({ code, name: world.paises[code] as string, count: counts[code] as number }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
}

/** The last one chosen, or else that of the place, or else Brazil. */
export async function firstCountry(options: CountryOption[]): Promise<string> {
  const { pais, lugar } = readPreferences();
  const found =
    pais ||
    (lugar &&
      (await findRegion(lugar.lat, lugar.lon).then(
        (region) => region.country,
        // Without the outlines, Brazil.
        () => null,
      )));
  return options.some((one) => one.code === found) ? (found as string) : 'BR';
}

/** The list of a country and the text of #conta. */
export function listCountry(
  code: string,
  { species, world, byPhoto }: NearbyLists,
): { items: NearbyItem[]; text: string } {
  const here = world.especies.filter(([, , , countries, introduced]) =>
    countriesOf(countries, introduced).includes(code),
  );
  const known = new Map(species.map((one) => [one.sci, one]));
  const label = (one: { sci: string; pop?: string }) => one.pop || one.sci;
  const heard = here
    .flatMap(([sci]) => known.get(sci) ?? [])
    .sort((a, b) => label(a).localeCompare(label(b), 'pt'));
  const others = here
    .filter(([sci]) => !known.has(sci))
    .sort(([a], [b]) => Number(byPhoto.has(b)) - Number(byPhoto.has(a)))
    .map(([sci, family]): NearbyItem => ({ sci, family: world.familias[family] as string }));
  const seen = here.filter(([sci]) => byPhoto.has(sci)).length;
  return {
    items: [...heard, ...others],
    text:
      `${formatCount(here.length)} ` +
      `${here.length === 1 ? 'anuro registrado' : 'anuros registrados'}. ` +
      `O app reconhece ${formatCount(heard.length)} pelo canto e ${formatCount(seen)} pela foto.`,
  };
}
