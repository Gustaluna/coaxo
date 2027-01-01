import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEGACY_DIR, sliceLegacy } from '../lib/legacy-source';
import { loadLegacyOrt, mappedSpecies, openLegacyPlaceModel } from './legacy-place-model';

const TOTAL = 2100;

/** chances() of ouvido.js, run as written over a session of the same model. */
async function legacyChances() {
  const ort = await loadLegacyOrt();
  const model = new Uint8Array(readFileSync(resolve(LEGACY_DIR, 'modelo/lugar.onnx')));
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    extra: { session: { disable_quant_qdq: '1' } },
  });
  const source = sliceLegacy('ouvido.js', 'async function chances', '// Contraexemplos');
  return new Function('ort', 'lugar', 'total', 'comMapa', `${source} return chances;`)(
    ort,
    session,
    TOTAL,
    mappedSpecies(),
  ) as (at: { lat: number; lon: number; semana: number }) => Promise<(number | null)[]>;
}

describe('openPlaceModel', () => {
  it('gives the chances of chances() in ouvido.js', async () => {
    const chances = await openLegacyPlaceModel(TOTAL);
    const legacy = await legacyChances();
    for (const [lat, lon, week] of [
      [-8.05, -34.9, 48],
      [-3.1, -60.02, 23],
      [64.17, -51.73, 1],
    ] as const) {
      const got = await chances({ lat, lon, week });
      expect(got).toEqual(await legacy({ lat, lon, semana: week }));
      expect(got).toHaveLength(TOTAL);
      expect(got.filter((chance) => chance !== null)).toHaveLength(mappedSpecies().length);
    }
  });
});
