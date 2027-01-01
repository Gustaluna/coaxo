// celulas() of mapa.js: the cells of one degree where the place model expects a species.

import { loadData } from '@/lib/app-data';

export type Point = [lon: number, lat: number];

/** dados/areas.json: runs of cells as "start.count", in base 36, each start after the last one. */
export type AreasFile = { sul: number; colunas: number; especies: Record<string, string> };

/** Returns the center of every cell written in `text`. */
export function decodeCells(text: string, columns: number, south: number): Point[] {
  const cells: Point[] = [];
  let position = 0;
  for (const run of text.split(' ')) {
    const [start, count] = run.split('.') as [string, string?];
    position += Number.parseInt(start, 36);
    const length = count ? Number.parseInt(count, 36) : 1;
    for (let k = 0; k < length; k++) {
      const cell = position + k;
      cells.push([(cell % columns) - 179.5, Math.floor(cell / columns) + south]);
    }
    position += length - 1;
  }
  return cells;
}

export async function loadCells(sci: string): Promise<Point[]> {
  const areas = await loadData<AreasFile>('areas');
  const text = areas.especies[sci];
  return text ? decodeCells(text, areas.colunas, areas.sul) : [];
}
