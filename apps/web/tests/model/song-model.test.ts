// The song model beside ouvir() of ouvido.js, number by number, with the real models.
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { seededRandom } from '@/lib/seeded-random';
import { openSongModel, type SongModel, SUMMARY_SIZE } from '@/model/song-model';
import { LEGACY_DIR } from '../lib/legacy-source';
import { loadLegacyOrt } from './legacy-place-model';
import {
  headBytes,
  kitAssembly,
  type LegacyEar,
  modelInfo,
  openLegacyEar,
  songBytes,
} from './legacy-song-model';

const RATE = 32000;
const WINDOW = 3 * RATE;
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

/** 3 s windows of the example of the app, one second apart. */
function exampleWindows(): Float32Array[] {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'quiet', '-i', resolve(LEGACY_DIR, 'modelo/exemplo.mp3')].concat([
      '-ac',
      '1',
      '-ar',
      String(RATE),
      '-f',
      'f32le',
      '-',
    ]),
    { maxBuffer: 1 << 28 },
  );
  const sound = new Float32Array(new Uint8Array(raw).buffer);
  const windows: Float32Array[] = [];
  for (let i = 0; i + WINDOW <= sound.length; i += 4 * RATE) {
    windows.push(sound.slice(i, i + WINDOW));
  }
  return windows;
}

const tone = () =>
  Float32Array.from({ length: WINDOW }, (_, i) => 0.4 * Math.sin((2 * Math.PI * 1800 * i) / RATE));
const silence = () => new Float32Array(WINDOW);
function noise() {
  const random = seededRandom(42);
  return Float32Array.from({ length: WINDOW }, () => random() * 2 - 1);
}

let model: SongModel;
let legacy: LegacyEar;

beforeAll(async () => {
  const info = modelInfo();
  model = await openSongModel(await loadLegacyOrt(), {
    model: songBytes(),
    head: headBytes(),
    info,
    assembly: kitAssembly(),
  });
  legacy = await openLegacyEar();
}, 120_000);

async function same(sound: Float32Array) {
  const got = await model.listen(sound.slice(), true);
  const wanted = await legacy.ouvir(sound);
  expect(got.scores).toEqual(wanted.notas);
  expect(got.noise).toEqual(wanted.barulho);
  expect(got.frog).toBe(wanted.anuro);
  expect(got.summary).toEqual(wanted.resumo);
  return got;
}

describe('openSongModel', () => {
  it('gives the numbers of ouvido.js for a tone, silence and seeded noise', async () => {
    for (const sound of [tone(), silence(), noise()]) {
      const got = await same(sound);
      expect(got.summary).toHaveLength(SUMMARY_SIZE);
    }
  }, 120_000);

  it.skipIf(!hasFfmpeg)(
    'gives the numbers of ouvido.js for the example, window by window',
    async () => {
      const windows = exampleWindows();
      expect(windows.length).toBeGreaterThan(1);
      let heard = 0;
      for (const sound of windows) {
        const got = await same(sound);
        heard += got.scores.some((score) => score > 0.5) ? 1 : 0;
      }
      expect(heard).toBeGreaterThan(0);
    },
    300_000,
  );

  it('gives the same numbers with a taught line, which replaces the last call', async () => {
    const assembly = kitAssembly();
    const weights = Float32Array.from({ length: SUMMARY_SIZE }, (_, k) => Math.sin(k) / 20);
    model.assemble(assembly.total + 1, [{ species: assembly.total, weights, bias: 0.25 }]);
    await legacy.montar({
      ...assembly,
      total: assembly.total + 1,
      lines: [
        ...assembly.lines,
        { dono: assembly.total, aqui: true, teto: 1, pesos: weights, vies: 0.25 },
      ],
    });
    const got = await same(noise());
    expect(got.scores).toHaveLength(assembly.total + 1);
    expect(got.scores[assembly.total]).toBeGreaterThan(0);

    model.assemble(assembly.total, []);
    await legacy.montar(assembly);
    expect((await same(noise())).scores).toHaveLength(assembly.total);
  }, 120_000);

  it('does not open with a cabeca.bin of another size', async () => {
    await expect(
      openSongModel(await loadLegacyOrt(), {
        model: songBytes(),
        head: headBytes().slice(0, -4),
        info: modelInfo(),
        assembly: kitAssembly(),
      }),
    ).rejects.toThrow('cabeca.bin é de outra versão');
  });
});
