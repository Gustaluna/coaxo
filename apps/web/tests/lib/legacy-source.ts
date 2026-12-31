// Reads the current app's source, to run the very functions the new ones must match.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const LEGACY_DIR = resolve(import.meta.dirname, '../../../legacy');

export function readLegacy(path: string): string {
  return readFileSync(resolve(LEGACY_DIR, path), 'utf8');
}

/** Returns the source that starts at `from` and stops before `to`; fails if either is gone. */
export function sliceLegacy(path: string, from: string, to: string): string {
  const source = readLegacy(path);
  const start = source.indexOf(from);
  const end = source.indexOf(to, start + from.length);
  if (start === -1 || end === -1) {
    throw new Error(`"${from}" … "${to}" not found in ${path}`);
  }
  return source.slice(start, end);
}
