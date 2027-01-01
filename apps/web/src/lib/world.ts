import { loadData } from './app-data';

/**
 * One species of dados/mundo.json: name, family (index in familias), IUCN status (index in
 * situacoes), countries and countries it was introduced to (codes separated by commas) and the
 * number of its page in AmphibiaWeb.
 */
export type WorldSpecies = [
  sci: string,
  family: number,
  status: number,
  countries: string,
  introduced: string,
  amphibiaWeb: number,
];

/** dados/mundo.json: every anuran of the world. */
export type World = {
  familias: string[];
  situacoes: string[];
  paises: Record<string, string>;
  especies: WorldSpecies[];
};

export function loadWorld(): Promise<World> {
  return loadData<World>('mundo');
}
