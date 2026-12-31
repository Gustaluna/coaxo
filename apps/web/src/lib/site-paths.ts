export const APP_BASE = '/coaxo/';

/** Folders of apps/legacy that both apps serve at the same addresses, never copied into this app. */
export const SHARED_FOLDERS = [
  'modelo',
  'dados',
  'cantos',
  'fotos',
  'fontes',
  'icones',
  'bichos3d',
  'vendor',
] as const;

/** Receives a path inside one of SHARED_FOLDERS (no leading slash) and returns its public URL. */
export function sharedUrl(path: string): string {
  if (path.startsWith('/')) {
    throw new Error(`Shared path must not have a leading slash: ${path}`);
  }
  if (path.includes('..')) {
    throw new Error(`Shared path must not contain "..": ${path}`);
  }
  if (!SHARED_FOLDERS.some((folder) => path.startsWith(`${folder}/`))) {
    throw new Error(`Shared path must be inside a shared folder: ${path}`);
  }
  return `${APP_BASE}${path}`;
}
