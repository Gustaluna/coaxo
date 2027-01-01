// chances() of ouvido.js: the model of the place, apart from the worker so that it can be tested.

import type { Ort } from './ort-types';

// The same options as ouvido.js.
const SESSION_OPTIONS = {
  executionProviders: ['wasm'],
  extra: { session: { disable_quant_qdq: '1' } },
};

/** week: 1 to 48, as weekOfYear() gives it. */
export type PlaceAndWeek = { lat: number; lon: number; week: number };

/** One chance per species of the app; null where the species is not in the map. */
export type Chances = (number | null)[];

/**
 * Opens lugar.onnx. mapped (com_mapa of especies.json) says which species each output of the
 * model is; total is how many species the app has.
 */
export async function openPlaceModel(
  ort: Ort,
  { model, mapped, total }: { model: Uint8Array; mapped: number[]; total: number },
): Promise<(at: PlaceAndWeek) => Promise<Chances>> {
  const session = await ort.InferenceSession.create(model, SESSION_OPTIONS);
  return async ({ lat, lon, week }) => {
    const input = new ort.Tensor('float32', Float32Array.of(lat, lon, week), [1, 3]);
    const { probabilities } = await session.run({ input });
    const chances: Chances = new Array(total).fill(null);
    mapped.forEach((species, k) => {
      chances[species] = (probabilities as NonNullable<typeof probabilities>).data[k] as number;
    });
    return chances;
  };
}
