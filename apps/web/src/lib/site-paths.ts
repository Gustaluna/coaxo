export const APP_BASE = '/coaxo/novo/';
export const SHARED_BASE = '/coaxo/';

/** Receives a path inside apps/legacy (no leading slash) and returns its public URL. */
export function sharedUrl(path: string): string {
  if (path.startsWith('/')) {
    throw new Error(`Shared path must not have a leading slash: ${path}`);
  }
  if (path.includes('..')) {
    throw new Error(`Shared path must not contain "..": ${path}`);
  }
  return `${SHARED_BASE}${path}`;
}
