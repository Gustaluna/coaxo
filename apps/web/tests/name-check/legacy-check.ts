// acharNomes() and julgar() of app.js, run from its own source.
import type { AppSpecies } from '@/lib/app-species';
import { legacyDecider } from '../certainty/legacy-rules';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

// The names are those of the current app; only the tests use them.
// biome-ignore lint/suspicious/noExplicitAny: untyped code of the current app
type Legacy = any;

const accents = () =>
  sliceLegacy('catalogo.js', 'export const semAcento', '\n').replace('export ', '');

export function legacyFindNames(species: AppSpecies[], situations: string[] | null): Legacy {
  return new Function(
    'especies',
    'situacoes',
    `${accents()}
     ${sliceLegacy('app.js', 'const chaveNome', 'function folhaConferir')}
     return acharNomes;`,
  )(species, situations);
}

export function legacyJudge(species: AppSpecies[]): Legacy {
  const { certeza, conferirNome } = legacyDecider();
  const few = /poucasAmostras: (\d+)/.exec(readLegacy('decisao.js'))?.[1];
  return new Function(
    'especies',
    'certeza',
    'conferirNome',
    `const emTeste = e => (e.am || 0) < ${few};
     ${sliceLegacy('app.js', 'function julgar', '/* -------------------------------------------------------------- espécies')}
     return julgar;`,
  )(species, certeza, conferirNome);
}
