// The city search of lugar.js. First version, from E3-P1; P2 completes this folder.

import { loadData } from '@/lib/app-data';
import type { Place } from '@/lib/place';
import { withoutAccents } from '@/lib/text';
import { loadWorld } from '@/lib/world';

type CityRow = [name: string, where: string, lat: number, lon: number];
type City = Place & { key: string };

let cities: City[] | undefined;

async function loadCities(): Promise<City[]> {
  if (cities) {
    return cities;
  }
  const [rows, { paises }] = await Promise.all([loadData<CityRow[]>('cidades'), loadWorld()]);
  // Brazil comes as "BR-" and the state; elsewhere, the country code.
  cities = rows.map(([name, where, lat, lon]) => ({
    nome: `${name}, ${where.startsWith('BR-') ? where.slice(3) : paises[where] || where}`,
    lat,
    lon,
    key: withoutAccents(name),
  }));
  return cities;
}

/** Up to 8 cities for a text of 2 letters or more: first those that start with it. */
export async function searchCities(text: string): Promise<Place[]> {
  const wanted = withoutAccents(text.trim());
  if (wanted.length < 2) {
    return [];
  }
  const all = await loadCities();
  const starting = all.filter((city) => city.key.startsWith(wanted));
  const holding = all.filter((city) => !city.key.startsWith(wanted) && city.key.includes(wanted));
  return [...starting, ...holding].slice(0, 8).map(({ nome, lat, lon }) => ({ nome, lat, lon }));
}
