import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLegacy, sliceLegacy } from './legacy-source';

type Species = Record<string, unknown> & { sci: string };
type Extra = { especies: Species[]; teto?: object; lugares?: object };

const modelText = readLegacy('modelo/especies.json');
const extraText = readLegacy('modelo/extra.json');
const model = JSON.parse(modelText) as { especies: Species[] };
const extra = JSON.parse(extraText) as Extra;

/** Runs montarEspecies of app.js with nothing taught on the device. */
async function legacySpecies(info: unknown, kit: Extra): Promise<Species[]> {
  const source = sliceLegacy(
    'app.js',
    'async function montarEspecies()',
    'async function atualizarEspecies',
  );
  const run = new Function(
    'info',
    'doKit',
    'gravadas',
    'tetos',
    `const cofre = { ensinadas: async () => [] }, portoes = {}, parecidasDoModelo = {},
       REGRAS = { tetoUma: 0.49 };
     let especies, indice, parecidas, gemeas;
     ${source}
     return montarEspecies().then(() => especies);`,
  );
  const species = await (run(info, kit.especies, kit.lugares ?? {}, kit.teto ?? {}) as Promise<
    Species[]
  >);
  // montarEspecies leaves "trocado" out of the new species, which the new app writes as false.
  return species.map((one) => ({ ...one, trocado: !!one.trocado }));
}

describe('loadAppSpecies', () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  let loadAppSpecies: typeof import('@/lib/app-species').loadAppSpecies;
  let isInTesting: typeof import('@/lib/app-species').isInTesting;
  // The files go as they are on disk: writing them again would turn a -0 into 0.
  const serve = (files: Record<string, string>) =>
    fetchMock.mockImplementation(async (url) =>
      url in files ? new Response(files[url]) : new Response('no', { status: 404 }),
    );
  const MODEL_URL = '/coaxo/modelo/especies.json';
  const EXTRA_URL = '/coaxo/modelo/extra.json';

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetchMock);
    ({ loadAppSpecies, isInTesting } = await import('@/lib/app-species'));
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('gives the same list, in the same order, as montarEspecies', async () => {
    serve({ [MODEL_URL]: modelText, [EXTRA_URL]: extraText });
    const expected = await legacySpecies(model, extra);

    expect(expected.length).toBeGreaterThan(model.especies.length);
    expect(expected.some((one) => one.trocado)).toBe(true);
    expect(expected.some((one) => one.gravada)).toBe(true);
    expect(await loadAppSpecies()).toEqual(expected);
  });

  it('counts a missing extra.json as an empty list', async () => {
    serve({ [MODEL_URL]: modelText });
    expect(await loadAppSpecies()).toEqual(await legacySpecies(model, { especies: [] }));
  });

  it('says a species is in testing as emTeste() does', async () => {
    serve({ [MODEL_URL]: modelText, [EXTRA_URL]: extraText });
    const rules = sliceLegacy('decisao.js', 'poucasAmostras:', 'temAnuro:');
    const line = sliceLegacy('app.js', 'const emTeste', 'const medida');
    const emTeste = new Function(`const REGRAS = {${rules}}; ${line} return emTeste;`)();
    const species = await loadAppSpecies();

    expect(species.map(isInTesting)).toEqual(species.map(emTeste));
    expect(species.some(isInTesting) && !species.every(isInTesting)).toBe(true);
  });

  it('downloads each file once, and tries again after especies.json fails', async () => {
    serve({ [EXTRA_URL]: extraText });
    await expect(loadAppSpecies()).rejects.toThrow('especies.json');
    serve({ [MODEL_URL]: modelText, [EXTRA_URL]: extraText });
    fetchMock.mockClear();
    await Promise.all([loadAppSpecies(), loadAppSpecies()]);
    await loadAppSpecies();
    // extra.json had already arrived in the failed attempt.
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([MODEL_URL]);
  });
});
