// curta() and the bookkeeping of fontes() in pagina.js.

import type { Source } from '../dossier';

/** "Author, year", from a full citation. */
export function shortCitation(citation: string): string {
  return (/^(.*?\d{4})\./.exec(citation) || ['', citation.split(/[,:]/)[0] as string])[1] as string;
}

/** The keys that have a source, each once, in the order they first appear. */
export function knownKeys(keys: (string | undefined)[], sources: Record<string, Source>): string[] {
  return [...new Set(keys)].filter((key): key is string => !!key && !!sources[key]);
}
