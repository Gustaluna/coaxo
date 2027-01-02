// The real ouvido.onnx and cabeca.bin in Node, and ouvido.js of the current app run as written.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Assembly, SongInfo } from '@/model/song-model';
import { LEGACY_DIR, readLegacy, sliceLegacy } from '../lib/legacy-source';
import { loadLegacyOrt } from './legacy-place-model';

const bytes = (path: string) => new Uint8Array(readFileSync(resolve(LEGACY_DIR, path)));

export const songBytes = () => bytes('modelo/ouvido.onnx');
export const headBytes = () => bytes('modelo/cabeca.bin');

type Kit = {
  especies: { sci: string; uma?: number; pesos: string; vies: number }[];
  portao?: Record<string, number>;
  teto?: Record<string, number>;
};

export type ModelInfo = SongInfo & {
  especies: { sci: string }[];
  com_mapa: number[];
  versao: string;
};

export const modelInfo = (): ModelInfo => JSON.parse(readLegacy('modelo/especies.json'));

/** What montarEspecies() of app.js gives to the worker, with nothing taught on the device. */
export function kitAssembly(): Assembly {
  const info = modelInfo();
  const kit: Kit = JSON.parse(readLegacy('modelo/extra.json'));
  const index = new Map(info.especies.map((one, i) => [one.sci, i]));
  for (const one of kit.especies) {
    if (!index.has(one.sci)) {
      index.set(one.sci, index.size);
    }
  }
  const byNumber = (values: Record<string, number> = {}) =>
    Object.entries(values).flatMap(([sci, value]): [number, number][] => {
      const i = index.get(sci);
      return i === undefined ? [] : [[i, value]];
    });
  return {
    total: index.size,
    lines: kit.especies.map((one) => ({
      dono: index.get(one.sci) as number,
      aqui: false,
      teto: one.uma ? 0.49 : 1,
      pesos: one.pesos,
      vies: one.vies,
    })),
    gates: byNumber(kit.portao),
    ceilings: byNumber(kit.teto),
  };
}

type Answer = { notas: Float32Array; barulho: Float32Array; anuro: number; resumo?: Float32Array };

export type LegacyEar = {
  montar(assembly: Assembly): Promise<void>;
  ouvir(sound: Float32Array): Promise<Answer>;
};

/** Runs ouvido.js: the imports become the parameters, and fetch reads from the disk. */
export async function openLegacyEar(): Promise<LegacyEar> {
  const ort = await loadLegacyOrt();
  const aprender = await import(resolve(LEGACY_DIR, 'aprender.js'));
  const { REGRAS } = await import(resolve(LEGACY_DIR, 'decisao.js'));
  const source = sliceLegacy('ouvido.js', 'const aqui', 'const tarefas').replace(
    /^const aqui = .*$/m,
    'const aqui = (nome) => nome;',
  );
  const tasks = new Function(
    'ort',
    'D',
    'ensinar',
    'normalizar',
    'REGRAS',
    'juntarIguais',
    'fetch',
    'postMessage',
    'self',
    'navigator',
    `${source}; return { carregar, montar, ouvir };`,
  )(
    // The wasm files are already loaded by loadLegacyOrt.
    { ...ort, env: { wasm: { wasmPaths: undefined }, logLevel: 'error' } },
    aprender.D,
    aprender.ensinar,
    aprender.normalizar,
    REGRAS,
    () => undefined,
    async (address: string) => new Response(bytes(address.split('?')[0] as string)),
    () => undefined,
    { crossOriginIsolated: false },
    { hardwareConcurrency: 1 },
  ) as {
    carregar(data: object): Promise<void>;
    montar(data: object): void;
    ouvir(data: { som: Float32Array; comResumo: boolean }): Promise<Answer>;
  };
  const asLegacy = ({ total, lines, gates, ceilings }: Assembly) => ({
    total,
    linhas: lines,
    portao: gates,
    tetos: ceilings,
  });
  await tasks.carregar({ info: modelInfo(), somar: asLegacy(kitAssembly()), tamanho: 34e6 });
  return {
    montar: async (assembly) => tasks.montar(asLegacy(assembly)),
    ouvir: (sound) => tasks.ouvir({ som: sound.slice(), comResumo: true }),
  };
}
