// The real lugar.onnx, opened in Node with the ort.mjs of the current app.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Ort } from '@/model/ort-types';
import { type Chances, openPlaceModel, type PlaceAndWeek } from '@/model/place-model';
import { LEGACY_DIR, readLegacy } from '../lib/legacy-source';

const bytes = (path: string) => new Uint8Array(readFileSync(resolve(LEGACY_DIR, path)));

export async function loadLegacyOrt(): Promise<Ort> {
  const url = pathToFileURL(resolve(LEGACY_DIR, 'vendor/ort/ort.mjs')).href;
  const ort = (await import(url)) as Ort;
  ort.env.wasm.wasmBinary = bytes('vendor/ort/ort.wasm');
  ort.env.wasm.numThreads = 1;
  ort.env.logLevel = 'error';
  return ort;
}

export const mappedSpecies = (): number[] =>
  JSON.parse(readLegacy('modelo/especies.json')).com_mapa;

export async function openLegacyPlaceModel(
  total: number,
): Promise<(at: PlaceAndWeek) => Promise<Chances>> {
  return openPlaceModel(await loadLegacyOrt(), {
    model: bytes('modelo/lugar.onnx'),
    mapped: mappedSpecies(),
    total,
  });
}
