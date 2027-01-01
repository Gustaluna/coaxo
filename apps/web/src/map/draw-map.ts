// desenharMapa() of mapa.js: countries, probable area, field records, the finds and the person.
// The numbers are those of the current app.

import { loadData } from '@/lib/app-data';
import type { Place } from '@/lib/place';
import { loadOutlines, type Outline } from '@/lib/regions';
import { loadCells, type Point } from './cells';
import { type Found, frame, framingPoints } from './framing';

// A canvas cannot read CSS variables. The legend has the same colors, in map.tokens.css.
const COLORS = {
  sea: '#0a1a12',
  land: '#143022',
  border: '#0a1a12',
  country: '#2f6a4b',
  introduced: '#6e5526',
  area: 'rgba(174,211,126,.72)',
  stateBorder: 'rgba(10,26,18,.6)',
  record: '#e9ecdb',
  you: '#7cc7ff',
  youRing: '#fff8e0',
  found: '#e3ae4c',
  foundRing: '#1d1206',
};

/** dados/registros.json: places as [lat, lon] and, for each species, indexes of them. */
type RecordsFile = { lugares: Found[]; especies: Record<string, number[]> };

export type MapOptions = {
  sci: string;
  /** Country codes where it lives and where people took it. */
  countries?: string[];
  introduced?: string[];
  /** States of Brazil. */
  states?: string[];
  gbif?: number;
  place?: Place | null;
  /** Where the person already found the species. */
  found?: Found[];
  /** The whole world instead of the part where it lives. */
  world?: boolean;
  online?: boolean;
  /** Called once, when the first GBIF tile of this drawing arrives. */
  onPaint?: () => void;
};

export type MapResult = { area: boolean; records: number; seesPlace: boolean };

// Each canvas counts its drawings, so that an older one never paints over a newer one.
const turns = new WeakMap<HTMLCanvasElement, number>();

/** Stops whatever is still being drawn on the canvas. */
export function cancelMap(canvas: HTMLCanvasElement): void {
  turns.set(canvas, (turns.get(canvas) ?? 0) + 1);
}

/** Draws the map; null if another drawing took its place or the canvas is not on screen. */
export async function drawMap(
  canvas: HTMLCanvasElement,
  options: MapOptions,
): Promise<MapResult | null> {
  const { sci, countries = [], introduced = [], states = [], gbif, place } = options;
  const { found = [], world = false, online = true, onPaint } = options;
  const turn = (turns.get(canvas) ?? 0) + 1;
  turns.set(canvas, turn);
  const isCurrent = () => turns.get(canvas) === turn;

  const [outlines, cells, file] = await Promise.all([
    loadOutlines(),
    loadCells(sci),
    loadData<RecordsFile>('registros'),
  ]);
  const records: Point[] = (file.especies[sci] || []).map((i) => {
    const [lat, lon] = file.lugares[i] as Found;
    return [lon, lat];
  });
  const points = framingPoints({
    cells,
    records,
    countries,
    introduced,
    states,
    found,
    outlines,
  });
  if (!isCurrent()) {
    return null;
  }

  const scale = Math.min(3, devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width) {
    return null;
  }
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const view = world ? frame([], width / height) : frame(points, width / height, place);
  const kx = width / (view.east - view.west);
  const ky =
    world || view.east - view.west >= 360 ? Math.min(kx, height / (view.north - view.south)) : kx;
  const background = Object.assign(document.createElement('canvas'), {
    width: canvas.width,
    height: canvas.height,
  });
  const back = background.getContext('2d') as CanvasRenderingContext2D;
  const front = canvas.getContext('2d') as CanvasRenderingContext2D;
  back.setTransform(scale, 0, 0, scale, 0, 0);
  back.lineJoin = 'round';
  const top = (height - (view.north - view.south) * ky) / 2;
  const x = (lon: number) => (lon - view.west) * kx;
  const y = (lat: number) => top + (view.north - lat) * ky;

  const trace = (rings: Outline[], fill: string | null, line?: string, thickness = 1) => {
    back.beginPath();
    for (const { points: p, box } of rings) {
      if (box[2] < view.west || box[0] > view.east || box[3] < view.south || box[1] > view.north) {
        continue;
      }
      for (let i = 0; i < p.length; i += 2) {
        if (i) {
          back.lineTo(x(p[i] as number), y(p[i + 1] as number));
        } else {
          back.moveTo(x(p[i] as number), y(p[i + 1] as number));
        }
      }
      back.closePath();
    }
    if (fill) {
      back.fillStyle = fill;
      back.fill();
    }
    if (line) {
      back.strokeStyle = line;
      back.lineWidth = thickness;
      back.stroke();
    }
  };
  const ringsOf = (codes: string[]) => codes.flatMap((code) => outlines.countries.get(code) || []);
  const allCountries = [...outlines.countries.values()].flat();

  // The outlines cost the most: drawn once here, and each GBIF tile is only pasted over them.
  back.fillStyle = COLORS.sea;
  back.fillRect(0, 0, width, height);
  trace(allCountries, COLORS.land);
  trace(ringsOf(introduced), COLORS.introduced);
  // With a list of states, Brazil is painted state by state.
  trace(ringsOf(countries.filter((code) => !(code === 'BR' && states.length))), COLORS.country);
  if (states.length) {
    trace(
      states.flatMap((state) => outlines.states.get(state) || []),
      COLORS.country,
    );
  }
  back.fillStyle = COLORS.area;
  back.beginPath();
  for (const [lon, lat] of cells) {
    back.rect(x(lon - 0.5), y(lat + 0.5), kx + 0.3, ky + 0.3);
  }
  back.fill();
  if (kx > 4) {
    trace([...outlines.states.values()].flat(), null, COLORS.stateBorder, 0.6);
  }
  trace(allCountries, null, COLORS.border, kx > 4 ? 1.1 : 0.6);

  const tiles: { image: HTMLImageElement; west: number; north: number; size: number }[] = [];
  const circle = (lon: number, lat: number, radius: number) => {
    front.beginPath();
    front.arc(x(lon), y(lat), radius, 0, 7);
  };
  const ringed = (lon: number, lat: number, radius: number, fill: string, ring: string) => {
    circle(lon, lat, radius);
    front.fillStyle = fill;
    front.fill();
    front.lineWidth = 2.5;
    front.strokeStyle = ring;
    front.stroke();
  };
  let queued = 0;
  const paint = () => {
    queued = 0;
    if (!isCurrent()) {
      return;
    }
    front.setTransform(1, 0, 0, 1, 0, 0);
    front.drawImage(background, 0, 0);
    front.setTransform(scale, 0, 0, scale, 0, 0);
    for (const tile of tiles) {
      if (tile.image.complete && tile.image.naturalWidth) {
        const { image, west, north, size } = tile;
        front.drawImage(image, x(west), y(north), size * kx, size * ky);
      }
    }
    front.fillStyle = COLORS.record;
    for (const [lon, lat] of records) {
      circle(lon, lat, 1.7);
      front.fill();
    }
    for (const [lat, lon] of found) {
      ringed(lon, lat, 6.5, COLORS.found, COLORS.foundRing);
    }
    if (place) {
      ringed(place.lon, place.lat, 6, COLORS.you, COLORS.youRing);
    }
  };
  paint();

  // Real records of GBIF, when there is internet: ready-made map tiles pasted on top.
  let painted = false;
  if (gbif && online && navigator.onLine !== false) {
    const zoom = Math.max(
      0,
      Math.min(6, Math.round(Math.log2(((180 / (view.east - view.west)) * width) / 420))),
    );
    const size = 180 / 2 ** zoom;
    const first = Math.max(0, Math.floor((view.west + 180) / size));
    const last = Math.min(2 ** (zoom + 1) - 1, Math.floor((view.east + 180) / size));
    const firstRow = Math.max(0, Math.floor((90 - view.north) / size));
    const lastRow = Math.min(2 ** zoom - 1, Math.floor((90 - view.south) / size));
    for (let column = first; column <= last; column++) {
      for (let row = firstRow; row <= lastRow; row++) {
        const image = new Image();
        image.onload = () => {
          if (!isCurrent()) {
            return;
          }
          if (!painted) {
            painted = true;
            onPaint?.();
          }
          // One repaint per frame, however many tiles arrive in it.
          if (!queued) {
            queued = requestAnimationFrame(paint);
          }
        };
        image.src =
          `https://api.gbif.org/v2/map/occurrence/density/${zoom}/${column}/${row}@2x.png` +
          `?srs=EPSG:4326&taxonKey=${+gbif}&bin=hex&hexPerTile=57&style=orange.poly`;
        tiles.push({ image, west: column * size - 180, north: 90 - row * size, size });
      }
    }
  }
  return {
    area: cells.length > 0,
    records: records.length,
    seesPlace:
      !!place &&
      place.lon > view.west &&
      place.lon < view.east &&
      place.lat > view.south &&
      place.lat < view.north,
  };
}
