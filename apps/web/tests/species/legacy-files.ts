// fetch() that answers with the files of the current app, for the tests of the species.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { LEGACY_DIR, readLegacy } from '../lib/legacy-source';

export async function fetchLegacy(url: string): Promise<Response> {
  const path = url.replace('/coaxo/', '');
  return existsSync(resolve(LEGACY_DIR, path))
    ? new Response(readLegacy(path))
    : new Response('no', { status: 404 });
}
