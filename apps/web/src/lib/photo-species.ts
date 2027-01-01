import { loadJson } from './app-data';
import { sharedUrl } from './site-paths';

let list: Promise<Set<string>> | undefined;

/**
 * asDaFoto() of foto.js: the species known by photo, from modelo/olho.json. A failure gives an
 * empty set, and the next call tries again.
 */
export function loadPhotoSpecies(): Promise<Set<string>> {
  list ??= loadJson<{ sci: string[] }>(sharedUrl('modelo/olho.json'))
    .then((model) => new Set(model.sci))
    .catch(() => {
      list = undefined;
      return new Set<string>();
    });
  return list;
}
