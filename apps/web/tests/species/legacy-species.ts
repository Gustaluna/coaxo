// Runs montarEspecies of app.js with nothing taught on the device.
import { readLegacy, sliceLegacy } from '../lib/legacy-source';

export type LegacySpecies = Record<string, unknown> & { sci: string; grupo: string; pop?: string };

const json = (path: string) => JSON.parse(readLegacy(path));

export async function legacyModel(): Promise<{
  species: LegacySpecies[];
  similar: Record<number, number[]>;
}> {
  const extra = json('modelo/extra.json');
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
    'parecidasDoModelo',
    `const cofre = { ensinadas: async () => [] }, portoes = {}, REGRAS = { tetoUma: 0.49 };
     let especies, indice, parecidas, gemeas;
     ${source}
     return montarEspecies().then(() => ({ species: especies, similar: parecidas }));`,
  );
  return run(
    json('modelo/especies.json'),
    extra.especies,
    extra.lugares ?? {},
    extra.teto ?? {},
    json('dados/parecidas.json'),
  );
}
