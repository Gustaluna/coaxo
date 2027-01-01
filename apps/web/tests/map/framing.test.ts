import { describe, expect, it } from 'vitest';
import { type AreasFile, decodeCells } from '@/map/cells';
import { frame } from '@/map/framing';
import { data, legacyFrame } from './legacy-map';

const areas = data<AreasFile>('areas');
// The map of a phone of 390 px and of the two columns of a computer.
const RATIOS = [390 / 304.2, 528 / 380];

describe('frame', () => {
  it('gives the view of enquadrar() for every species of areas.json, in two ratios', () => {
    for (const [sci, text] of Object.entries(areas.especies)) {
      const cells = decodeCells(text, areas.colunas, areas.sul);
      // A person inside the area, another near its edge and another far from it.
      const [lon, lat] = cells[0] as [number, number];
      for (const you of [
        null,
        { lat, lon },
        { lat: lat - 9, lon: lon - 9 },
        { lat: 60, lon: 60 },
      ]) {
        for (const ratio of RATIOS) {
          expect(frame(cells, ratio, you), sci).toEqual(legacyFrame(cells, ratio, you));
        }
      }
    }
  });

  it('shows the whole world without points, as "Ver o mundo" does', () => {
    expect(frame([], 2)).toEqual(legacyFrame([], 2));
  });
});
