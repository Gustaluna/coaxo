// ouvir() of ouvido.js: the model of the calls and the lines of weights over it, apart from the
// worker so that it can be tested. The sums are copied without changing any of them.

import { RULES } from '@/certainty/decider';
import type { Ort, OrtSession } from './ort-types';

/** D in aprender.js: how many numbers the model gives for 3 s of sound. */
export const SUMMARY_SIZE = 1280;

// The same options as ouvido.js.
const SESSION_OPTIONS = {
  executionProviders: ['wasm'],
  extra: { session: { disable_quant_qdq: '1' } },
};

/** The part of especies.json that the sums use, with the names of the file. */
export type SongInfo = {
  /** Who each line of cabeca.bin belongs to: 0, 1, 2... a species; -1, -2... a noise. */
  dono: number[];
  ajuste?: number[];
  anuro: { pesos: string; vies: number };
  media: number[];
  ruidos: string[];
};

/** A line taught on the computer (the kit) or on this device (aqui). */
export type Line = {
  dono: number;
  aqui: boolean;
  teto: number;
  /** 16-bit floats in base64, as in extra.json, or the numbers themselves. */
  pesos: string | Float32Array;
  vies: number;
};

/** What montarEspecies() in app.js gives to the worker, without what was taught on the device. */
export type Assembly = {
  total: number;
  lines: Line[];
  /** portao of extra.json, by number of the species. */
  gates: [number, number][];
  /** teto of extra.json, by number of the species. */
  ceilings: [number, number][];
};

/** For E12: a line taught on this device. */
export type TaughtLine = { species: number; weights: Float32Array; bias: number };

export type Heard = {
  /** One per species, in the order of loadAppSpecies(). */
  scores: Float32Array;
  /** One per name of noiseNames(). */
  noise: Float32Array;
  /** "Tem anuro?" */
  frog: number;
  /** The 1,280 numbers, only when asked. */
  summary?: Float32Array;
};

export type SongModel = {
  /** 3 s at 32 kHz, mono. */
  listen(sound: Float32Array, withSummary?: boolean): Promise<Heard>;
  assemble(total: number, taught: TaughtLine[]): void;
};

/** abrir16(): 16-bit floats, as they are in the files, into 32-bit ones. */
function readHalfFloats(bytes: Uint8Array, n: number): Float32Array {
  const halves = new Uint16Array(bytes.buffer, bytes.byteOffset, n);
  const out = new Float32Array(n);
  const power = Float32Array.from({ length: 32 }, (_, k) => 2 ** (k - 15));
  for (let i = 0; i < n; i++) {
    const h = halves[i] as number;
    const exponent = (h >> 10) & 31;
    const mantissa = h & 1023;
    const v =
      exponent === 0 ? mantissa * 2 ** -24 : (1 + mantissa / 1024) * (power[exponent] as number);
    out[i] = h & 0x8000 ? -v : v;
  }
  return out;
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

type Weights = Omit<Line, 'pesos'> & { pesos: Float32Array };

const openLine = <T extends { pesos: string | Float32Array }>(line: T) => ({
  ...line,
  pesos:
    typeof line.pesos === 'string'
      ? readHalfFloats(fromBase64(line.pesos), SUMMARY_SIZE)
      : line.pesos,
});

/** normalizar() of aprender.js: without the mean and with length 1. */
export function normalize(x: ArrayLike<number>, mean: ArrayLike<number>): Float32Array {
  const u = new Float32Array(x.length);
  for (let i = 0; i < x.length; i += SUMMARY_SIZE) {
    let q = 0;
    for (let k = 0; k < SUMMARY_SIZE; k++) {
      const v = (x[i + k] as number) - (mean[k] as number);
      u[i + k] = v;
      q += v * v;
    }
    q = Math.sqrt(q) || 1;
    for (let k = 0; k < SUMMARY_SIZE; k++) {
      u[i + k] = (u[i + k] as number) / q;
    }
  }
  return u;
}

const sigmoid = (s: number) => 1 / (1 + Math.exp(-s));

/**
 * Opens ouvido.onnx and reads cabeca.bin. A cabeca.bin of another size is of another version: the
 * model does not open, instead of giving wrong names.
 */
export async function openSongModel(
  ort: Ort,
  {
    model,
    head,
    info,
    assembly,
  }: { model: Uint8Array; head: Uint8Array; info: SongInfo; assembly: Assembly },
): Promise<SongModel> {
  const n = info.dono.length;
  if (head.byteLength !== n * SUMMARY_SIZE * 2 + n * 4) {
    throw new Error('modelo/cabeca.bin é de outra versão');
  }
  const weights = readHalfFloats(head, n * SUMMARY_SIZE);
  const biases = new Float32Array(head.slice(n * SUMMARY_SIZE * 2).buffer);
  // The ruler of each species: with it, 0.20 means the same for all.
  if (info.ajuste) {
    const adjust = info.ajuste;
    info.dono.forEach((species, r) => {
      if (species >= 0) {
        biases[r] = (biases[r] as number) + (adjust[species] as number);
      }
    });
  }
  const mean = Float32Array.from(info.media);
  const frogLine = openLine(info.anuro);
  const noises = info.ruidos.length;

  const gates = new Map(assembly.gates);
  const ceilings = new Map(assembly.ceilings);
  const kit: Weights[] = assembly.lines.map(openLine);
  let total = assembly.total;
  let extras = kit;

  const session: OrtSession = await ort.InferenceSession.create(model, SESSION_OPTIONS);

  return {
    assemble(next, taught) {
      total = next;
      extras = [
        ...kit,
        ...taught.map((line) => ({
          dono: line.species,
          aqui: true,
          teto: 1,
          pesos: line.weights,
          vies: line.bias,
        })),
      ];
    },
    async listen(sound, withSummary = false) {
      const input = new ort.Tensor('float32', sound, [1, sound.length]);
      const { embeddings } = await session.run({ input });
      const x = (embeddings as NonNullable<typeof embeddings>).data as Float32Array;
      const scores = new Float32Array(total);
      const noise = new Float32Array(noises);
      const u = normalize(x, mean);
      const score = (line: { pesos: Float32Array; vies: number }) => {
        let s = line.vies;
        for (let k = 0; k < SUMMARY_SIZE; k++) {
          s += (line.pesos[k] as number) * (u[k] as number);
        }
        return sigmoid(s);
      };
      // If nothing sounds like an anuran, only the scores the model has no doubt about count, and
      // those of what was taught on this device.
      const frog = score(frogLine);
      const opens = (species: number, ceiling: number) =>
        frog >= Math.min(gates.get(species) ?? RULES.noFrog, ceiling);
      // The lines of the open model look at the summary as it is.
      for (let r = 0, p = 0; r < n; r++) {
        let s = biases[r] as number;
        for (let k = 0; k < SUMMARY_SIZE; k++, p++) {
          s += (weights[p] as number) * (x[k] as number);
        }
        const species = info.dono[r] as number;
        let value = sigmoid(s);
        if (species < 0) {
          noise[-1 - species] = Math.max(noise[-1 - species] as number, value);
        } else {
          value = Math.min(value, ceilings.get(species) ?? 1);
          if (
            value > (scores[species] as number) &&
            (value >= RULES.certain || opens(species, RULES.noFrog))
          ) {
            scores[species] = value;
          }
        }
      }
      // What was taught looks at the summary normalized; the highest score wins.
      for (const line of extras) {
        if (line.aqui || opens(line.dono, 1)) {
          scores[line.dono] = Math.max(
            scores[line.dono] as number,
            Math.min(line.teto ?? 1, score(line)),
          );
        }
      }
      return {
        scores,
        noise,
        frog,
        summary: withSummary ? Float32Array.from(x) : undefined,
      };
    },
  };
}
