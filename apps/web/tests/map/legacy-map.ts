// Runs the very functions of the current mapa.js, and reads the data it reads.

import type { Found, View } from '@/map/framing';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

export const data = <T>(name: string): T => JSON.parse(readLegacy(`dados/${name}.json`)) as T;

type Point = [number, number];

export const legacyCells = new Function(
  'dados',
  `${sliceLegacy('mapa.js', 'async function celulas', '\n// Que pedaço')}; return celulas;`,
)(async (name: string) => data(name)) as (sci: string) => Promise<Point[]>;

type LegacyView = { oeste: number; leste: number; norte: number; sul: number };
type You = { lat: number; lon: number } | null;

const enquadrar = new Function(
  `${sliceLegacy('mapa.js', 'function enquadrar', '\nexport async function')}; return enquadrar;`,
)() as (points: Point[], ratio: number, you?: You) => LegacyView;

/** enquadrar() with the names of the new View. */
export function legacyFrame(points: Point[], ratio: number, you?: You): View {
  const view = enquadrar(points, ratio, you);
  return { west: view.oeste, east: view.leste, north: view.norte, south: view.sul };
}

// Everything after the imports, without "export".
const source = readLegacy('mapa.js');
export const legacyDrawMapSource = source
  .slice(source.indexOf('const COR'))
  .replace('export async function', 'async function');

export type LegacyOptions = {
  sci: string;
  paises?: string[];
  levada?: string[];
  ufs?: string[];
  gbif?: number;
  lugar?: { lat: number; lon: number } | null;
  meus?: Found[];
  mundo?: boolean;
};
