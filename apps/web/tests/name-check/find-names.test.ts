// The search of "Conferir um nome", beside acharNomes() of the current app.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { findNames } from '@/name-check/find-names';
import { fetchLegacy } from '../species/legacy-files';
import { legacyFindNames } from './legacy-check';

let species: AppSpecies[];
// A place that puts each situation somewhere among the species, by number.
let situations: string[];

beforeAll(async () => {
  vi.stubGlobal('fetch', fetchLegacy);
  species = await loadAppSpecies();
  situations = species.map((_, i) => ['esperada', 'rara', 'longe', 'fora'][(i * 7) % 4] as string);
});
afterAll(() => {
  vi.unstubAllGlobals();
});

const TYPED = [
  'sapo cururu',
  'Sapo Cururu',
  'boana boans',
  'pererequinha-do-brejo',
  'pererequinha do brejo',
  'rãzinha-rugosa-do-brejo',
  'RAZINHA RUGOSA DO BREJO',
  'sapo.parteiro_comum',
  'rã',
  'ra ',
  'rã-',
  'sapo',
  'perereca',
  'Rhinella marina',
  'rhinella_marina',
  'l. fuscus',
  'nome que não existe',
  '   ',
  '..-',
  'bo',
];

describe.each([['with no place'], ['with a place']])('findNames %s', (name) => {
  it.each(TYPED)('answers "%s" as the current app', (text) => {
    const now = name === 'with a place' ? situations : null;
    const old = legacyFindNames(species, now)(text);
    expect(findNames(text, species, now)).toEqual({
      key: old.t,
      list: old.l,
      sameName: old.grupo,
    });
  });
});

it('has something to compare in the searches above', () => {
  expect(findNames('sapo cururu', species, null).sameName.length).toBeGreaterThan(1);
  expect(findNames('sapo', species, null).list.length).toBeGreaterThan(20);
  expect(findNames('razinha rugosa do brejo', species, null).list.length).toBeGreaterThan(0);
  expect(findNames('nome que não existe', species, null).list).toEqual([]);
});
