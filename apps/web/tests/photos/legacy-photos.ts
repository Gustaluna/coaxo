// Runs fotos.js of the current app with the fetch() of the test.
import { readLegacy } from '../lib/legacy-source';

export type Photos = Record<
  'miniatura' | 'fotosDe' | 'cantosDe',
  (species: { sci: string; inat?: number }) => Promise<unknown>
>;

/** A new copy each time: the caches of fotos.js start empty. No `caches` on the device. */
export function legacyPhotos(): Photos {
  const source = readLegacy('fotos.js')
    .replace(/^import .*$/m, '')
    .replace(/^export /gm, '')
    .replaceAll('import.meta.url', '"http://app.test/coaxo/"');
  const run = new Function('dados', 'fetch', `${source}\nreturn { miniatura, fotosDe, cantosDe };`);
  const data = (name: string) => Promise.resolve(JSON.parse(readLegacy(`dados/${name}.json`)));
  return run(data, (url: string | URL, init?: RequestInit) => fetch(url, init));
}
