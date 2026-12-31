import { sharedUrl } from './site-paths';

const cache = new Map<string, Promise<unknown>>();

/** Downloads a JSON file and remembers it; a failure is forgotten, so the next call retries. */
export function loadJson<T>(url: string): Promise<T> {
  let pending = cache.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(url.slice(url.lastIndexOf('/') + 1));
        }
        return response.json();
      })
      .catch((error: unknown) => {
        cache.delete(url);
        throw error;
      });
    cache.set(url, pending);
  }
  return pending as Promise<T>;
}

/** Same as dados() in catalogo.js. Receives a file of dados/, without folder or ".json". */
export function loadData<T>(name: string): Promise<T> {
  return loadJson<T>(sharedUrl(`dados/${name}.json`));
}
