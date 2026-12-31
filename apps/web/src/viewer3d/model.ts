// The three models of bichos3d/ (sculpted by esculpir.py): reading the file and lighting a part.
// Field names are the ones of the file, so they stay in Portuguese.

import { sharedUrl } from '../lib/site-paths';
import { clamp, type Vec3 } from './camera';

export type ModelName = 'sapo' | 'ra' | 'perereca';

type Four = [number, number, number, number];

/** How each one looks. Skin: warts, shine and grain; iris: the two colors of the eye; mouth: where
 * the line runs; nostril and ear: x, y, z and radius; sac: where the vocal sac swells from.
 * Colors are numbers for WebGL, so they are written here and not in CSS. */
export const LOOKS: Record<
  ModelName,
  {
    pele: Vec3;
    iris: [string, string];
    boca: Four;
    narina: Four;
    ouvido: Four;
    papo: Four;
    cor_papo: string;
  }
> = {
  sapo: {
    pele: [1, 0.22, 30],
    iris: ['#cf9a3a', '#5e3110'],
    boca: [0.25, 0.2, 0.2, -0.02],
    narina: [0.044, 0.346, 0.405, 0.0085],
    ouvido: [0.19, 0.292, 0.186, 0.024],
    papo: [0, 0.21, 0.29, 0.15],
    cor_papo: '#cbb07a',
  },
  ra: {
    pele: [0.28, 0.75, 46],
    iris: ['#d6a744', '#6d3c12'],
    boca: [0.327, 0.19, 0.2, -0.02],
    narina: [0.036, 0.412, 0.425, 0.007],
    ouvido: [0.15, 0.372, 0.16, 0.031],
    papo: [0, 0.285, 0.305, 0.122],
    cor_papo: '#ddd0a6',
  },
  perereca: {
    pele: [0.14, 1, 60],
    iris: ['#e3b046', '#8f4518'],
    boca: [0.3, 0.16, 0.2, -0.02],
    narina: [0.04, 0.372, 0.452, 0.007],
    ouvido: [0.148, 0.322, 0.2, 0.018],
    papo: [0, 0.262, 0.335, 0.14],
    cor_papo: '#e2d58c',
  },
};

type Header = {
  pontos: number;
  triangulos: number;
  chao: number;
  meio: number;
  de: Vec3;
  ate: Vec3;
  olho: { c: Vec3; g: Vec3; r: number };
};

export type Model = Header &
  (typeof LOOKS)[ModelName] & {
    pos: Uint16Array;
    nor: Int8Array;
    cor: Uint8Array;
    oclusao: Uint8Array;
    luz: Uint8Array;
    parte: Uint8Array;
    tri: Uint16Array;
    sombra: Uint8Array;
  };

const loaded = new Map<ModelName, Promise<Model>>();

/** Downloads and reads bichos3d/<name>.bin once; a failure is forgotten, so the next call retries. */
export function loadModel(name: ModelName): Promise<Model> {
  let pending = loaded.get(name);
  if (!pending) {
    pending = readModel(name).catch((error: unknown) => {
      loaded.delete(name);
      throw error;
    });
    loaded.set(name, pending);
  }
  return pending;
}

async function readModel(name: ModelName): Promise<Model> {
  const response = await fetch(sharedUrl(`bichos3d/${name}.bin`));
  if (!response.ok) {
    throw new Error('modelo 3D');
  }
  const full = await response.arrayBuffer();
  const signature = new Uint8Array(full, 0, 2);
  // The file comes compressed; some servers already deliver it open.
  const bytes =
    signature[0] === 0x1f && signature[1] === 0x8b
      ? await new Response(
          new Blob([full]).stream().pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer()
      : full;
  const length = new DataView(bytes).getUint32(0, true);
  const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)));
  const points = header.pontos;
  let offset = 4 + length;
  const take = <T>(
    Type: { new (buffer: ArrayBuffer): T; BYTES_PER_ELEMENT: number },
    count: number,
  ): T => {
    const array = new Type(bytes.slice(offset, offset + count * Type.BYTES_PER_ELEMENT));
    offset += count * Type.BYTES_PER_ELEMENT;
    return array;
  };
  // The order of these reads is the layout of the file.
  return {
    ...header,
    ...LOOKS[name],
    pos: take(Uint16Array, points * 3),
    nor: take(Int8Array, points * 2),
    cor: take(Uint8Array, points * 3),
    oclusao: take(Uint8Array, points),
    luz: take(Uint8Array, points),
    parte: take(Uint8Array, points),
    tri: take(Uint16Array, header.triangulos * 3),
    sombra: take(Uint8Array, header.chao * header.chao * 2),
  };
}

/** Which points belong to the lit part, with the border smoothed so it is not jagged. */
export function partMask(
  model: Pick<Model, 'pontos' | 'parte' | 'tri'>,
  part: number,
): Uint8Array<ArrayBuffer> {
  let values = Float32Array.from(model.parte, (p) => (p === part ? 1 : 0));
  const count = new Float32Array(model.pontos);
  const triangles = model.tri;
  for (let pass = 0; pass < 3; pass++) {
    const sum = values.slice();
    count.fill(1);
    for (let i = 0; i < triangles.length; i += 3) {
      const a = triangles[i] as number;
      const b = triangles[i + 1] as number;
      const c = triangles[i + 2] as number;
      for (const [x, y] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        sum[x] = (sum[x] as number) + (values[y] as number);
        sum[y] = (sum[y] as number) + (values[x] as number);
        count[x] = (count[x] as number) + 1;
        count[y] = (count[y] as number) + 1;
      }
    }
    values = sum.map((x, i) => x / (count[i] as number));
  }
  return Uint8Array.from(values, (x) => Math.round(clamp(x * 1.15, 0, 1) * 255));
}
