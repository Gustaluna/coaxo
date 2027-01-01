// The page side of worker.ts: pedir() of app.js, and what iniciar() sends to open the models.

import { RULES } from '@/certainty/decider';
import { loadJson } from '@/lib/app-data';
import { loadAppSpecies } from '@/lib/app-species';
import { sharedUrl } from '@/lib/site-paths';
import type { Reply, TaskName, Tasks } from './messages';
import type { Chances, PlaceAndWeek } from './place-model';
import type { Assembly, Heard, SongInfo, TaughtLine } from './song-model';

export type { Heard, TaughtLine } from './song-model';

type ModelInfo = SongInfo & { versao: string | number; com_mapa: number[] };

/** What of extra.json goes to the worker. */
type Kit = {
  especies: { sci: string; uma?: number; pesos: string; vies: number }[];
  portao?: Record<string, number>;
  teto?: Record<string, number>;
};

type Waiting = { done(value: unknown): void; fail(error: Error): void };

const waiting = new Map<number, Waiting>();
let worker: Worker | undefined;
let lastRequest = 0;
// A worker that stopped does not come back until the app is reloaded.
let broken: Error | undefined;

let arrived = 0;
const progressListeners = new Set<(part: number) => void>();

function progress(part: number): void {
  // Only grows, whatever order the pieces of the three files come in.
  arrived = Math.max(arrived, part);
  for (const listener of [...progressListeners]) {
    listener(arrived);
  }
}

/** From 0 to 1, over the 34 MB of the current app. Called at once with the last value. */
export function onOpening(listener: (part: number) => void): () => void {
  progressListeners.add(listener);
  listener(arrived);
  return () => {
    progressListeners.delete(listener);
  };
}

function startWorker(): Worker {
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<Reply>) => {
    if ('progress' in data) {
      progress(data.progress);
      return;
    }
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
  transfer: Transferable[] = [],
): Promise<Tasks[Name]['value']> {
  return new Promise((done, fail) => {
    if (broken) {
      fail(broken);
      return;
    }
    worker ??= startWorker();
    lastRequest += 1;
    waiting.set(lastRequest, { done: done as Waiting['done'], fail });
    worker.postMessage({ id: lastRequest, task, data }, transfer);
  });
}

const absolute = (path: string) => new URL(sharedUrl(path), location.href).href;

/** montarEspecies() of app.js, the part that goes to the worker. */
async function assemblyOfKit(): Promise<Assembly> {
  const [species, kit] = await Promise.all([
    loadAppSpecies(),
    loadJson<Kit>(sharedUrl('modelo/extra.json')).catch((): Kit => ({ especies: [] })),
  ]);
  const index = new Map(species.map((one, i) => [one.sci, i]));
  const byNumber = (values: Record<string, number> = {}) =>
    Object.entries(values).flatMap(([sci, value]): [number, number][] => {
      const i = index.get(sci);
      return i === undefined ? [] : [[i, value]];
    });
  return {
    total: species.length,
    lines: kit.especies.map((one) => ({
      dono: index.get(one.sci) as number,
      aqui: false,
      teto: one.uma ? RULES.oneRecordingCeiling : 1,
      pesos: one.pesos,
      vies: one.vies,
    })),
    gates: byNumber(kit.portao),
    ceilings: byNumber(kit.teto),
  };
}

let info: ModelInfo | undefined;

async function open(): Promise<void> {
  const [model, assembly] = await Promise.all([
    loadJson<ModelInfo>(sharedUrl('modelo/especies.json')),
    assemblyOfKit(),
  ]);
  info = model;
  const version = `?v=${model.versao}`;
  await ask('open', {
    ortUrl: absolute('vendor/ort/ort.mjs'),
    wasmUrl: absolute('vendor/ort/ort.wasm'),
    songUrl: `${absolute('modelo/ouvido.onnx')}${version}`,
    placeUrl: `${absolute('modelo/lugar.onnx')}${version}`,
    headUrl: `${absolute('modelo/cabeca.bin')}${version}`,
    mapped: model.com_mapa,
    info: {
      dono: model.dono,
      ajuste: model.ajuste,
      anuro: model.anuro,
      media: model.media,
      ruidos: model.ruidos,
    },
    assembly,
  });
  progress(1);
}

let opening: Promise<void> | undefined;

/** Opens the song and the place models together, once: a failure lasts until the app reloads. */
export function openModel(): Promise<void> {
  opening ??= open();
  return opening;
}

/** One chance per species of loadAppSpecies(), in its order; null: not in the map. */
export async function placeChances(at: PlaceAndWeek): Promise<Chances> {
  await openModel();
  return ask('chances', at);
}

/** 3 s at 32 kHz, mono: 96,000 samples. The array is handed over and cannot be used again. */
export async function listen(sound: Float32Array, withSummary = false): Promise<Heard> {
  await openModel();
  return ask('listen', { sound, withSummary }, [sound.buffer]);
}

export async function noiseNames(): Promise<string[]> {
  await openModel();
  return (info as ModelInfo).ruidos;
}

/** For E12: the lines taught on this device, over the ones of the kit. Replaces the last call. */
export async function assemble(total: number, taught: TaughtLine[]): Promise<void> {
  await openModel();
  await ask('assemble', { total, taught });
}
