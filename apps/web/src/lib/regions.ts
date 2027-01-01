// The outlines of countries and of the states of Brazil, as in catalogo.js.

import { loadData } from './app-data';

/** One ring of a border: points is [lon, lat, lon, lat...], in degrees. */
export type Outline = {
  points: Float32Array;
  box: [west: number, south: number, east: number, north: number];
};

type Outlines = { countries: Map<string, Outline[]>; states: Map<string, Outline[]> };

/** dados/mapa.json: each ring is [x, y, dx, dy...], in units of passo degrees. */
type MapFile = {
  passo: number;
  paises: Record<string, number[][]>;
  estados: Record<string, number[][]>;
};

// In degrees: how far from every border a point may fall and still count. Value of the current app.
const MARGIN = 0.35;

function openRing(ring: number[], step: number): Outline {
  const points = new Float32Array(ring.length);
  let x = ring[0] as number;
  let y = ring[1] as number;
  let box: Outline['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    if (i) {
      x += ring[i] as number;
      y += ring[i + 1] as number;
    }
    // The box takes the exact numbers and points the rounded ones of Float32, as catalogo.js does.
    const lon = x * step;
    const lat = y * step;
    points[i] = lon;
    points[i + 1] = lat;
    box = [
      Math.min(box[0], lon),
      Math.min(box[1], lat),
      Math.max(box[2], lon),
      Math.max(box[3], lat),
    ];
  }
  return { points, box };
}

let outlines: Promise<Outlines> | undefined;

async function openOutlines(): Promise<Outlines> {
  const file = await loadData<MapFile>('mapa');
  const open = (regions: Record<string, number[][]>) =>
    new Map(
      Object.entries(regions).map(([code, rings]) => [
        code,
        rings.map((ring) => openRing(ring, file.passo)),
      ]),
    );
  return { countries: open(file.paises), states: open(file.estados) };
}

/** abrirContornos(): opened once; a failure is forgotten, so the next call retries. */
export function loadOutlines(): Promise<Outlines> {
  outlines ??= openOutlines().catch((error: unknown) => {
    outlines = undefined;
    throw error;
  });
  return outlines;
}

function isInside({ points: p, box }: Outline, lon: number, lat: number): boolean {
  if (lon < box[0] || lon > box[2] || lat < box[1] || lat > box[3]) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [x0, y0, x1, y1] = [p[i], p[i + 1], p[j], p[j + 1]] as [number, number, number, number];
    if (y0 > lat !== y1 > lat && lon < ((x1 - x0) * (lat - y0)) / (y1 - y0) + x0) {
      inside = !inside;
    }
  }
  return inside;
}

/** Distance, in degrees, from a point to the line of the outline. */
function distanceToLine({ points: p }: Outline, lon: number, lat: number): number {
  let shortest = Infinity;
  const shrink = Math.cos((lat * Math.PI) / 180);
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = ((p[j] as number) - lon) * shrink;
    const ay = (p[j + 1] as number) - lat;
    const bx = ((p[i] as number) - lon) * shrink;
    const by = (p[i + 1] as number) - lat;
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
    shortest = Math.min(shortest, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return shortest;
}

// On a beach the simplified outline may miss by little: the nearest one then counts.
function regionAt(regions: Map<string, Outline[]>, lon: number, lat: number): string | null {
  for (const [code, rings] of regions) {
    if (rings.some((ring) => isInside(ring, lon, lat))) {
      return code;
    }
  }
  let best: string | null = null;
  let nearest = MARGIN;
  for (const [code, rings] of regions) {
    for (const ring of rings) {
      const [west, south, east, north] = ring.box;
      if (lon < west - 1 || lon > east + 1 || lat < south - 1 || lat > north + 1) {
        continue;
      }
      const distance = distanceToLine(ring, lon, lat);
      if (distance < nearest) {
        nearest = distance;
        best = code;
      }
    }
  }
  return best;
}

/** ondeFica(): the country of a point and, in Brazil only, its state. */
export async function findRegion(
  lat: number,
  lon: number,
): Promise<{ country: string | null; state: string | null }> {
  const { countries, states } = await loadOutlines();
  const country = regionAt(countries, lon, lat);
  return { country, state: country === 'BR' ? regionAt(states, lon, lat) : null };
}

/** km() of catalogo.js: distance in kilometers over the globe. */
export function distanceKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const radians = Math.PI / 180;
  const s =
    Math.sin(((latB - latA) * radians) / 2) ** 2 +
    Math.cos(latA * radians) *
      Math.cos(latB * radians) *
      Math.sin(((lonB - lonA) * radians) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
}
