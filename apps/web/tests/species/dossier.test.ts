import { beforeAll, describe, expect, it, vi } from 'vitest';
import { type Dossier, loadDossier } from '@/species/dossier';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';
import { fetchLegacy } from './legacy-files';
import { type LegacySpecies, legacyModel } from './legacy-species';

const json = (path: string) => JSON.parse(readLegacy(path));

type Note = { de: string; valor: [string, string[]] } | undefined;
type Legacy = LegacySpecies & {
  [field: string]: unknown;
  paises: string[];
  levada: string[];
  nomePais(code: string): string;
  veneno?: { de: string; valor: [number, string, string[]] };
  comida: Note;
  sexo: Note;
};

const dossie = new Function(
  'dados',
  'codigos',
  `${sliceLegacy('catalogo.js', 'export async function dossie', '\n}').replace('export ', '')}\n}
   return dossie;`,
)(
  // Each file is read once.
  (() => {
    const files = new Map<string, unknown>();
    return async (name: string) => {
      files.set(name, files.get(name) ?? json(`dados/${name}.json`));
      return files.get(name);
    };
  })(),
  (text: string) => (text ? text.split(',') : []),
) as (sci: string, species: LegacySpecies | null) => Promise<Legacy>;

const note = (one: Note) => one && { from: one.de, text: one.valor[0], sources: one.valor[1] };

const sheets = json('dados/fichas.json');
const outras = json('dados/outras.json');

/** What the new dossier must be, from the object of dossie(). */
function expected(old: Legacy, species: LegacySpecies | null, codes: string[]) {
  const facts = sheets.fichas[old.sci] || outras[old.sci] || {};
  return {
    sci: old.sci,
    species,
    pop: old.pop,
    ap: old.ap,
    en: old.en,
    fam: old.fam,
    grupo: old.grupo,
    inat: old.inat,
    gbif: old.gbif,
    facts,
    countries: old.paises,
    introduced: old.levada,
    countryNames: codes.map(old.nomePais),
    iucn: old.iucn,
    amphibiaWeb: old.aweb,
    poison: old.veneno && {
      from: old.veneno.de,
      level: old.veneno.valor[0],
      text: old.veneno.valor[1],
      sources: old.veneno.valor[2],
    },
    food: note(old.comida),
    sexes: note(old.sexo),
    song: old.canto,
    about: old.sobre,
    familyText: old.familia,
    sources: old.fontes,
  };
}

function plain(dossier: Dossier, codes: string[]) {
  const { countryName, species, ...rest } = dossier;
  return {
    ...rest,
    species: species && { ...species, trocado: !!species.trocado },
    countryNames: codes.map(countryName),
  };
}

describe('loadDossier', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', fetchLegacy);
  });

  it('gives what dossie() gives, for every species of the model and 200 others', async () => {
    const { species } = await legacyModel();
    const known = new Map(species.map((one) => [one.sci, one]));
    const others = (json('dados/mundo.json').especies as [string][])
      .map(([sci]) => sci)
      .filter((sci) => !known.has(sci));
    const step = Math.floor(others.length / 200);
    const names = [...known.keys(), ...others.filter((_, i) => i % step === 0).slice(0, 200)];
    expect(names.length).toBe(species.length + 200);

    for (const sci of [...names, 'Nada assim']) {
      const model = known.get(sci) ?? null;
      const old = await dossie(sci, model);
      const codes = [...old.paises, ...old.levada, 'XX'];
      // montarEspecies leaves "trocado" out of the new species, which the new app writes as false.
      const want = expected(old, model && { ...model, trocado: !!model.trocado }, codes);
      expect(plain(await loadDossier(sci), codes), sci).toEqual(want);
    }
  }, 300_000);
});
