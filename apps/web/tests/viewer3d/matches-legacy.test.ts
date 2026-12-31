// The accounts, shaders and file reading of src/viewer3d/ against the functions of bicho3d.js.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as camera from '@/viewer3d/camera';
import { coinDrawing, rulerDrawing } from '@/viewer3d/floor-drawings';
import { LOOKS, loadModel, type ModelName, partMask } from '@/viewer3d/model';
import * as shaders from '@/viewer3d/shaders';
import { stillWidths } from '@/viewer3d/still-layout';
import { LEGACY_DIR, sliceLegacy } from '../lib/legacy-source';

/** Runs a piece of bicho3d.js and returns the named things it declares. */
function legacy<T>(
  from: string,
  to: string,
  names: string,
  inputs: Record<string, unknown> = {},
): T {
  const source = sliceLegacy('bicho3d.js', from, to);
  const run = new Function(...Object.keys(inputs), `${source}\nreturn { ${names} };`);
  return run(...Object.values(inputs)) as T;
}

const NAMES: ModelName[] = ['sapo', 'ra', 'perereca'];
const modelFile = (name: string) => readFileSync(resolve(LEGACY_DIR, `bichos3d/${name}.bin`));
const serveModel = async (url: string | URL) =>
  new Response(modelFile(String(url).replace(/.*\/(\w+)\.bin$/, '$1')));

afterEach(() => vi.unstubAllGlobals());

describe('viewer3d', () => {
  it('has the shaders of bicho3d.js, character by character', () => {
    const old = legacy<Record<string, string>>(
      'const COMUM',
      '/* ------------------------------------------------------------- contas',
      'COMUM, PELE_V, PELE_F, BOLA_V, OLHO_F, PAPO_F, PLANO_V, PLANO_F, METAL_F, METAL_V',
    );
    expect(Object.values(old)).toEqual([
      shaders.COMMON,
      shaders.SKIN_VERTEX,
      shaders.SKIN_FRAGMENT,
      shaders.BALL_VERTEX,
      shaders.EYE_FRAGMENT,
      shaders.SAC_FRAGMENT,
      shaders.PLANE_VERTEX,
      shaders.PLANE_FRAGMENT,
      shaders.METAL_FRAGMENT,
      shaders.METAL_VERTEX,
    ]);
  });

  it('keeps the looks of each model and the direction of the light', () => {
    const old = legacy<{ JEITO: unknown }>('const JEITO', 'const guardados', 'JEITO');
    expect(LOOKS).toEqual(old.JEITO);
    const light = legacy<{ LUZ: number[] }>('const LUZ', '/* -----', 'LUZ');
    expect(camera.LIGHT).toEqual(light.LUZ);
  });

  it('does the camera accounts and shapes with the same results', () => {
    type Old = Record<string, (...args: unknown[]) => unknown>;
    const old = legacy<Old>(
      'const vezes',
      '// a régua',
      'vezes, lente, mirar, lugar, rgb, esfera, disco',
    );
    const view = camera.lookAt([3, 7, 11], [0, 1, 2]);
    const lens = camera.perspective(0.46, 1.7, 2, 400);
    expect(view).toEqual(old.mirar?.([3, 7, 11], [0, 1, 2]));
    expect(lens).toEqual(old.lente?.(0.46, 1.7, 2, 400));
    expect(camera.multiply(lens, view)).toEqual(old.vezes?.(lens, view));
    expect(camera.placement(1, 2, 0.6, 60, 2)).toEqual(old.lugar?.(1, 2, 0.6, 60, 2));
    expect(camera.rgb('#cf9a3a')).toEqual(old.rgb?.('#cf9a3a'));
    expect(camera.sphere()).toEqual(old.esfera?.());
    expect(camera.disc(2 / 13.5)).toEqual(old.disco?.(2 / 13.5));
  });

  it('reads the three .bin files and lights their parts as the current app', async () => {
    const jeito = legacy<{ JEITO: unknown }>('const JEITO', 'const guardados', 'JEITO').JEITO;
    const old = legacy<{ abrir(name: string): Promise<never> }>(
      'const guardados',
      '/* ------------------------------------------------------------- os pintores',
      'abrir',
      { aqui: (path: string) => path, JEITO: jeito, fetch: serveModel },
    );
    const mask = legacy<{ mascara(model: unknown, part: number): Uint8Array }>(
      'function mascara',
      '// tela: o canvas',
      'mascara',
      { entre: camera.clamp },
    );
    vi.stubGlobal('fetch', serveModel);
    for (const name of NAMES) {
      const model = await loadModel(name);
      expect(model).toEqual(await old.abrir(name));
      for (const part of [0, 3, 7]) {
        expect(partMask(model, part)).toEqual(mask.mascara(model, part));
      }
    }
  });

  it('forgets a model that failed, so the next call downloads it again', async () => {
    vi.resetModules();
    const fresh = await import('@/viewer3d/model');
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    await expect(fresh.loadModel('sapo')).rejects.toThrow('modelo 3D');
    vi.stubGlobal('fetch', serveModel);
    await expect(fresh.loadModel('sapo')).resolves.toHaveProperty('pontos');
  });

  it('draws the ruler and the coin with the same canvas calls', () => {
    /** A canvas that writes down every call and property set on its 2D context. */
    const recorder = () => {
      const log: unknown[] = [];
      const context = new Proxy(
        {},
        {
          get:
            (_, name) =>
            (...args: unknown[]) =>
              log.push([name, ...args.map(String)]),
          set: (_, name, value) => log.push([name, value]) > 0,
        },
      );
      return { width: 0, height: 0, log, getContext: () => context };
    };
    const document = { createElement: recorder };
    type Drawing = ReturnType<typeof recorder>;
    const old = legacy<{
      desenhoDaRegua(cm: number, width: number): Drawing;
      desenhoDaMoeda(): Drawing;
    }>(
      '// a régua',
      '/* ------------------------------------------------------------- pôr',
      'desenhoDaRegua, desenhoDaMoeda',
      {
        document,
      },
    );
    vi.stubGlobal('document', document);
    const shape = ({ width, height, log }: Drawing) => ({ width, height, log });
    for (const [cm, width] of [
      [4, 0.9],
      [9, 1.25],
      [40, 2.4],
    ] as const) {
      const mine = rulerDrawing(cm, width) as unknown as Drawing;
      expect(shape(mine)).toEqual(shape(old.desenhoDaRegua(cm, width)));
    }
    expect(shape(coinDrawing() as unknown as Drawing)).toEqual(shape(old.desenhoDaMoeda()));
  });

  it('sizes the still pictures as parado() does', () => {
    expect(stillWidths([60, 60, 60], false, 390)).toEqual({
      pictures: ['112px', '112px', '112px'],
      coin: null,
    });
    // One small toad and the coin: k = min(200 / 7.1, 350 / (7.1 * 1.25 + 34)).
    expect(stillWidths([7.1], true, 390)).toEqual({ pictures: ['70px'], coin: '220px' });
    expect(stillWidths([60], false, 1000)).toEqual({ pictures: ['240px'], coin: null });
  });
});
