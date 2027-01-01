// The city search and the name of a point, as in lugar.js.

import { loadData } from '@/lib/app-data';
import type { Place } from '@/lib/place';
import { distanceKm } from '@/lib/regions';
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

// In km, the values of the current app: closer than the first, the point takes the name of the
// city; closer than the second, "Perto de".
const SAME_CITY_KM = 25;
const NEAR_CITY_KM = 120;

/** nomeDoPonto(): the nearest city, or the coordinates when none is near or the list fails. */
export async function placeName(lat: number, lon: number): Promise<string> {
  let nearest: { km: number; nome: string } | undefined;
  for (const city of await loadCities().catch(() => [])) {
    const km = distanceKm(lat, lon, city.lat, city.lon);
    if (!nearest || km < nearest.km) {
      nearest = { km, nome: city.nome };
    }
  }
  if (nearest && nearest.km < SAME_CITY_KM) {
    return nearest.nome;
  }
  if (nearest && nearest.km < NEAR_CITY_KM) {
    return `Perto de ${nearest.nome}`;
  }
  const latitude = `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}`;
  return `${latitude}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'O' : 'L'}`;
}
