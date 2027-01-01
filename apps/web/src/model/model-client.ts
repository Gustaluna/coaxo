// The page side of worker.ts: pedir() of app.js, and what iniciar() sends to open the model.

import { loadJson } from '@/lib/app-data';
import { loadAppSpecies } from '@/lib/app-species';
import { sharedUrl } from '@/lib/site-paths';
import type { Reply, TaskName, Tasks } from './messages';
import type { Chances, PlaceAndWeek } from './place-model';

type ModelInfo = { versao: number; com_mapa: number[] };

type Waiting = { done(value: unknown): void; fail(error: Error): void };

const waiting = new Map<number, Waiting>();
let worker: Worker | undefined;
let lastRequest = 0;
// A worker that stopped does not come back until the app is reloaded.
let broken: Error | undefined;

function startWorker(): Worker {
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<Reply>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) {
      request?.fail(new Error(data.error));
    } else {
      request?.done(data.value);
    }
  };
  started.onerror = () => {
    broken = new Error('o navegador não conseguiu abrir o modelo');
    for (const request of waiting.values()) {
      request.fail(broken);
    }
    waiting.clear();
  };
  return started;
}

function ask<Name extends TaskName>(
  task: Name,
  data: Tasks[Name]['data'],
): Promise<Tasks[Name]['value']> {
  return new Promise((done, fail) => {
    if (broken) {
      fail(broken);
      return;
    }
    worker ??= startWorker();
    lastRequest += 1;
    waiting.set(lastRequest, { done: done as Waiting['done'], fail });
    worker.postMessage({ id: lastRequest, task, data });
  });
}

const absolute = (path: string) => new URL(sharedUrl(path), location.href).href;

async function open(): Promise<void> {
  const [info, species] = await Promise.all([
    loadJson<ModelInfo>(sharedUrl('modelo/especies.json')),
    loadAppSpecies(),
  ]);
  await ask('open', {
    ortUrl: absolute('vendor/ort/ort.mjs'),
    wasmUrl: absolute('vendor/ort/ort.wasm'),
    modelUrl: `${absolute('modelo/lugar.onnx')}?v=${info.versao}`,
    mapped: info.com_mapa,
    total: species.length,
  });
}

let opening: Promise<void> | undefined;

/** Opens the model of the place, once: a failure lasts until the app is reloaded. */
export function openModel(): Promise<void> {
  opening ??= open();
  return opening;
}

/** One chance per species of loadAppSpecies(), in its order; null: not in the map. */
export async function placeChances(at: PlaceAndWeek): Promise<Chances> {
  await openModel();
  return ask('chances', at);
}
