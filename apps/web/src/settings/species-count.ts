// contarEspecies() of app.js, without the DOM. The numbers come from the files of the training, so
// they change by themselves when the app learns more.

import { isInTesting, loadAppSpecies } from '@/lib/app-species';
import { loadPhotoSpecies } from '@/lib/photo-species';
import { loadWorld } from '@/lib/world';

export type SpeciesCounts = {
  countryName: string;
  song: { total: number; country: number; wellKnown: number; single: number };
  photo: { total: number; country: number };
  either: { total: number; world: number; country: number; countryWorld: number };
};

/** How many species the app knows, in all and in a country (a code such as "BR"). */
export async function countSpecies(country: string): Promise<SpeciesCounts> {
  const [species, world, photo] = await Promise.all([
    loadAppSpecies(),
    loadWorld(),
    loadPhotoSpecies(),
  ]);
  const living = new Set(
    world.especies
      .filter(([, , , countries, introduced]) =>
        `${countries},${introduced}`.split(',').includes(country),
      )
      .map(([sci]) => sci),
  );
  const bySong = new Set(species.map((one) => one.sci));
  const photoOnly = [...photo].filter((sci) => !bySong.has(sci));
  const livingBySong = species.filter((one) => living.has(one.sci)).length;
  return {
    countryName: world.paises[country] ?? '',
    song: {
      total: species.length,
      country: livingBySong,
      wellKnown: species.filter((one) => !isInTesting(one)).length,
      single: species.filter((one) => one.ensinada?.uma && isInTesting(one)).length,
    },
    photo: { total: photo.size, country: [...photo].filter((sci) => living.has(sci)).length },
    either: {
      total: species.length + photoOnly.length,
      world: world.especies.length,
      country: livingBySong + photoOnly.filter((sci) => living.has(sci)).length,
      countryWorld: living.size,
    },
  };
}
