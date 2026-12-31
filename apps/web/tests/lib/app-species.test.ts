import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLegacy, sliceLegacy } from './legacy-source';

type Species = Record<string, unknown> & { sci: string };

const model = JSON.parse(readLegacy('modelo/especies.json')) as { especies: Species[] };
const extra = JSON.parse(readLegacy('modelo/extra.json')) as { especies: Species[] };
const FIELDS = ['sci', 'pop', 'ap', 'en', 'fam', 'grupo', 'am'] as const;

const pick = (species: Species) =>
  Object.fromEntries(FIELDS.flatMap((f) => (species[f] === undefined ? [] : [[f, species[f]]])));

/** Runs montarEspecies of app.js with nothing taught on the device. */
async function legacySpecies(info: unknown, kit: unknown): Promise<Species[]> {
  const source = sliceLegacy(
    'app.js',
    'async function montarEspecies()',
    'async function atualizarEspecies',
  );
  const run = new Function(
    'info',
    'doKit',
    `const cofre = { ensinadas: async () => [] }, gravadas = {}, tetos = {}, portoes = {},
       parecidasDoModelo = {}, REGRAS = { tetoUma: 0.49 };
     let especies, indice, parecidas, gemeas;
     ${source}
     return montarEspecies().then(() => especies);`,
  );
  return run(info, kit) as Promise<Species[]>;
}

const ok = (body: unknown) => new Response(JSON.stringify(body));

describe('loadAppSpecies', () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  let loadAppSpecies: typeof import('@/lib/app-species').loadAppSpecies;
  const serve = (files: Record<string, unknown>) =>
    fetchMock.mockImplementation(async (url) =>
      url in files ? ok(files[url]) : new Response('no', { status: 404 }),
    );
  const MODEL_URL = '/coaxo/modelo/especies.json';
  const EXTRA_URL = '/coaxo/modelo/extra.json';

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetchMock);
    ({ loadAppSpecies } = await import('@/lib/app-species'));
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('gives the same list, in the same order, as montarEspecies', async () => {
    serve({ [MODEL_URL]: model, [EXTRA_URL]: extra });
    const expected = (await legacySpecies(model, extra.especies)).map(pick);

    expect(expected.length).toBeGreaterThan(model.especies.length);
    expect(await loadAppSpecies()).toEqual(expected);
  });

  it('counts a missing extra.json as an empty list', async () => {
    serve({ [MODEL_URL]: model });
    expect(await loadAppSpecies()).toEqual((await legacySpecies(model, [])).map(pick));
  });

  it('downloads each file once, and tries again after especies.json fails', async () => {
    serve({ [EXTRA_URL]: extra });
    await expect(loadAppSpecies()).rejects.toThrow('especies.json');
    serve({ [MODEL_URL]: model, [EXTRA_URL]: extra });
    fetchMock.mockClear();
    await Promise.all([loadAppSpecies(), loadAppSpecies()]);
    await loadAppSpecies();
    // extra.json had already arrived in the failed attempt.
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([MODEL_URL]);
  });
});
