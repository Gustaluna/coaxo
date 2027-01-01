// situacoesEm() of catalogo.js. It joins three sources: the model of the place (GBIF records), the
// list of countries of each species and the surveys of the Atlantic Forest. The model alone is
// wrong both ways: it forgets species that are seldom photographed and sometimes puts one where it
// does not live. The surveys correct that where they exist.

import { loadData } from '@/lib/app-data';
import type { AppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { distanceKm, findRegion } from '@/lib/regions';

export type Situation = 'esperada' | 'rara' | 'longe' | 'fora';

// Closer than this to a recording checked by hand, the species is expected, whatever the map says.
const RECORDED_KM = 100;

/** What fichas.json and outras.json say of a species that matters here. */
type Card = { uf?: string[]; ufa?: string[] };
type CardsFile = { fichas: Record<string, Card> };
/** dados/registros.json: places of the surveys and, per species, the places where it was found. */
type RecordsFile = { lugares: [lat: number, lon: number][]; especies: Record<string, number[]> };

/** semCanto: a species the app only knows by photo. None of the app's species has it. */
type Considered = AppSpecies & { semCanto?: boolean };

const codes = (text: string | undefined) => (text ? text.split(',') : []);

const genus = (sci: string) => sci.split(' ')[0] as string;

/** For each species, in the same order: how much it is expected at the place at this time. */
export async function situationsAt(
  species: Considered[],
  place: Place,
  chances: (number | null)[] | null,
): Promise<Situation[]> {
  const [{ fichas }, records, { country, state }, others] = await Promise.all([
    loadData<CardsFile>('fichas'),
    loadData<RecordsFile>('registros'),
    findRegion(place.lat, place.lon),
    species.some((one) => one.semCanto)
      ? loadData<Record<string, Card>>('outras').catch((): Record<string, Card> => ({}))
      : ({} as Record<string, Card>),
  ]);
  const distance = ([lat, lon]: [number, number]) => distanceKm(place.lat, place.lon, lat, lon);
  const surveys = records.lugares.map(distance);
  const wellStudied = surveys.filter((d) => d < 160).length >= 10;
  const nearby = species.map((one) => {
    const found = (records.especies[one.sci] || []).map((k) => surveys[k] as number);
    return {
      within60: found.filter((d) => d < 60).length,
      within160: found.filter((d) => d < 160).length,
      within300: found.filter((d) => d < 300).length,
    };
  });
  // The chances of the species found by here, by genus.
  const genera: Record<string, number[]> = {};
  species.forEach((one, i) => {
    if (nearby[i]?.within160) {
      genera[genus(one.sci)] ??= [];
      genera[genus(one.sci)]?.push(chances?.[i] ?? 0);
    }
  });
  return species.map((one, i): Situation => {
    // Taught with recordings made nearby, or already recorded right here.
    if (
      one.pontos?.some((point) => distance(point) < 300) ||
      one.gravada?.some((point) => distance(point) < RECORDED_KM)
    ) {
      return 'esperada';
    }
    const known = chances?.[i] ?? null;
    // With no chance, every comparison below is false, as with null in the current app.
    const chance = known ?? 0;
    const found = nearby[i] as (typeof nearby)[number];
    const card = fichas[one.sci] || others[one.sci] || {};
    const countries = [...codes(one.pa), ...codes(one.intro)];
    const inCountry = countries.length && country ? countries.includes(country) : null;
    // A well studied place where nobody saw the species: either the model is wrong, or the species
    // changed name (and then there are records of a relative the model does not expect).
    const strange =
      wellStudied &&
      !found.within300 &&
      chance < 0.3 &&
      !(genera[genus(one.sci)] || []).some((other) => other < chance / 4);
    if (
      found.within60 >= 2 ||
      found.within160 >= 4 ||
      (found.within160 && chance >= 0.003) ||
      (chance >= 0.02 && inCountry !== false && !strange)
    ) {
      return 'esperada';
    }
    if (
      found.within160 ||
      chance >= 0.02 ||
      (chance >= 0.003 && inCountry !== false) ||
      (state && [...(card.uf || []), ...(card.ufa || [])].includes(state))
    ) {
      return 'rara';
    }
    // Taught without saying where it was recorded.
    if (one.ensinada && known === null && !one.pontos?.length && inCountry !== false) {
      return 'esperada';
    }
    return inCountry === false || (inCountry === null && known !== null) ? 'fora' : 'longe';
  });
}
