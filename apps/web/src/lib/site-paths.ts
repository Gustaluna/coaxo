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
  const folder = SHARED_FOLDERS.find((name) => path.startsWith(`${name}/`));
  if (!folder) {
    throw new Error(`Shared path must be inside a shared folder: ${path}`);
  }
  // Resolved as a browser would: "%2e%2e" or a tab between two dots also climb out of the
  // folder. The host is a placeholder, only the path matters.
  const url = `${APP_BASE}${path}`;
  if (!new URL(url, 'http://localhost').pathname.startsWith(`${APP_BASE}${folder}/`)) {
    throw new Error(`Shared path must not contain "..": ${path}`);
  }
  return url;
}
