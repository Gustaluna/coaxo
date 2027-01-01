// The bookkeeping of fontes() in pagina.js.

import type { Source } from '../dossier';

/** The keys that have a source, each once, in the order they first appear. */
export function knownKeys(keys: (string | undefined)[], sources: Record<string, Source>): string[] {
  return [...new Set(keys)].filter((key): key is string => !!key && !!sources[key]);
}
