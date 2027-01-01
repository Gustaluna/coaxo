import { describe, expect, it } from 'vitest';
import { groupOf } from '@/groups/group-of';
import { numberReferences } from '@/groups/number-references';
import { brazilFamilies, shortLink } from '@/groups/page-data';
import type { World } from '@/lib/world';
import { sliceLegacy } from '../lib/legacy-source';

describe('rules of the groups page', () => {
  it('names the group of a species as grupoDe() does', () => {
    const source = sliceLegacy('grupos.js', 'export const grupoDe', 'const NOMES');
    const current = new Function(`${source.replace('export ', '')}return grupoDe;`)();
    for (const name of ['Sapo', 'Sapinho', 'Rã', 'Rãzinha', 'Perereca-de-vidro', '', 'Jia']) {
      expect(groupOf(name), name).toBe(current(name));
    }
  });

  it('numbers each source at its first citation', () => {
    expect([...numberReferences(['a{x}{y}.', 'b{x}', 'c{z}'])]).toEqual([
      ['x', 1],
      ['y', 2],
      ['z', 3],
    ]);
  });

  it('gives the species the app does not know the group of its family', () => {
    const world: World = {
      familias: ['Hylidae', 'Nova'],
      situacoes: [],
      paises: {},
      especies: [
        ['Sem ficha', 0, 0, 'BR', '', 0],
        ['Sem família conhecida', 1, 0, 'BR,AR', '', 0],
        ['De fora', 0, 0, 'AR', '', 0],
      ],
    };
    const species = [{ sci: 'Outra', fam: 'Hylidae', grupo: 'Perereca', am: 1, trocado: false }];

    expect(brazilFamilies(world, species, 'perereca')).toEqual({
      total: 1,
      families: [['Hylidae', 1]],
    });
    expect(brazilFamilies(world, species, 'ra')).toEqual({ total: 1, families: [['Nova', 1]] });
    // Without the list of the app everything counts as "rã".
    expect(brazilFamilies(world, [], 'ra').total).toBe(2);
  });

  it('shortens the address of a source', () => {
    expect(shortLink('https://www.example.org/a/')).toBe('example.org/a');
  });
});
