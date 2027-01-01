import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

type Species = { sci: string; am: number; ensinada?: { uma: boolean } };

/** Answers fetch with the files of the current app. */
const serveLegacy = () =>
  vi.stubGlobal('fetch', async (url: string) => {
    const path = url.replace('/coaxo/', '');
    return new Response(readLegacy(path));
  });

const readData = (path: string) => JSON.parse(readLegacy(path));

/** Runs contarEspecies of app.js and returns the HTML it writes in the fold. */
async function legacyFold(species: Species[], country: string): Promise<string> {
  const box = { innerHTML: '' };
  const source = sliceLegacy('app.js', 'async function contarEspecies()', '// Uma folha');
  const clean = sliceLegacy('app.js', 'const limpo', 'const relogio');
  const thousands = sliceLegacy('app.js', 'const milhar', 'const LIMITE');
  const rules = sliceLegacy('decisao.js', 'poucasAmostras:', 'temAnuro:');
  const run = new Function(
    'document',
    'dados',
    'asDaFoto',
    'especies',
    'prefs',
    `const modeloPronto = null, paisDaqui = null, REGRAS = {${rules}};
     const indice = new Map(especies.map((e, i) => [e.sci, i]));
     ${clean} ${thousands} ${source}
     return contarEspecies();`,
  );
  await run(
    { querySelector: () => box },
    async () => readData('dados/mundo.json'),
    async () => new Set(readData('modelo/olho.json').sci),
    species,
    { pais: country },
  );
  return box.innerHTML;
}

describe('countSpecies', () => {
  let countSpecies: typeof import('@/settings/species-count').countSpecies;
  let species: Species[];

  beforeEach(async () => {
    vi.resetModules();
    serveLegacy();
    ({ countSpecies } = await import('@/settings/species-count'));
    // Proved equal to montarEspecies() in tests/lib/app-species.test.ts.
    species = await (await import('@/lib/app-species')).loadAppSpecies();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['BR', 'CO', 'PT', 'US'])('gives the fold of the current app for %s', async (country) => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { SpeciesCountText } = await import('@/settings/SpeciesCountText');
    const counts = await countSpecies(country);
    expect(renderToStaticMarkup(createElement(SpeciesCountText, { counts }))).toBe(
      await legacyFold(species, country),
    );
  });
});
