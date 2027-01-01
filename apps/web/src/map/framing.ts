// What part of the world the map shows: enquadrar() of mapa.js and the points it receives.
// All the numbers are those of the current app.

import type { Outline } from '@/lib/regions';
import type { Point } from './cells';

export type View = { west: number; east: number; north: number; south: number };

/** A find of the person, [lat, lon], as the current app keeps it. */
export type Found = [lat: number, lon: number];

const wholeWorld = (): View => ({ west: -180, east: 180, north: 78, south: -58 });

/**
 * Where to look when there is no probable area: the corners of the countries and states where the
 * species lives. `points` are the cells and the survey records; the finds of the person weigh more.
 */
export function framingPoints(options: {
  cells: Point[];
  records: Point[];
  countries: string[];
  introduced: string[];
  states: string[];
  found: Found[];
  outlines: { countries: Map<string, Outline[]>; states: Map<string, Outline[]> };
}): Point[] {
  const { cells, records, countries, introduced, states, found, outlines } = options;
  const points: Point[] = [...cells, ...records];
  if (!cells.length) {
    for (const code of countries.length ? countries : introduced) {
      const rings = outlines.countries.get(code) || [];
      const shown =
        code === 'BR' && states.length
          ? states.flatMap((state) => outlines.states.get(state) || [])
          : rings;
      for (const ring of shown) {
        // Small islands do not stretch the view, unless the country is made of very few rings.
        if (ring.points.length > 20 || rings.length < 4) {
          points.push([ring.box[0], ring.box[1]], [ring.box[2], ring.box[3]]);
        }
      }
    }
  }
  const weight = Math.max(1, Math.round(points.length * 0.02));
  return [...points, ...found.flatMap(([lat, lon]) => Array<Point>(weight).fill([lon, lat]))];
}

/**
 * Returns the view, with the given width/height ratio, that fits the points and, if near them,
 * the place of the person. Species on both sides of the map keep the whole world.
 */
export function frame(
  points: Point[],
  ratio: number,
  you?: { lat: number; lon: number } | null,
): View {
  if (!points.length) {
    return wholeWorld();
  }
  const xs = points.map((p) => p[0]).sort((a, b) => a - b);
  const ys = points.map((p) => p[1]).sort((a, b) => a - b);
  // A quantile: the few points far from all others are left out.
  const at = (list: number[], f: number) => list[Math.round((list.length - 1) * f)] as number;
  let west = at(xs, 0.004);
  let east = at(xs, 0.996);
  let south = at(ys, 0.004);
  let north = at(ys, 0.996);
  if (
    you &&
    you.lon > west - 14 &&
    you.lon < east + 14 &&
    you.lat > south - 12 &&
    you.lat < north + 12
  ) {
    west = Math.min(west, you.lon);
    east = Math.max(east, you.lon);
    south = Math.min(south, you.lat);
    north = Math.max(north, you.lat);
  }
  const margin = Math.max(3, (east - west) * 0.1, (north - south) * 0.1);
  west -= margin;
  east += margin;
  south -= margin;
  north += margin;
  let width = east - west;
  let height = north - south;
  const cx = (west + east) / 2;
  const cy = (south + north) / 2;
  if (width / height > ratio) {
    height = width / ratio;
  } else {
    width = height * ratio;
  }
  if (width > 340) {
    return wholeWorld();
  }
  return {
    west: cx - width / 2,
    east: cx + width / 2,
    north: cy + height / 2,
    south: cy - height / 2,
  };
}
