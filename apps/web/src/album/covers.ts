// The photo the person chose for each sticker (capas() of album.js).

/** coaxo-capas, read again at each call, as the current app does. */
export function readCovers(): Record<string, number | 'app'> {
  try {
    return JSON.parse(localStorage.getItem('coaxo-capas') as string) ?? {};
  } catch {
    // Broken text, or a browser that forbids the storage.
    return {};
  }
}

/** Adds the ones of species without a cover here. */
export function addCovers(covers: Record<string, number | 'app'>): void {
  const here = readCovers();
  const missing = Object.entries(covers).filter(([sci]) => !Object.hasOwn(here, sci));
  if (!missing.length) {
    return;
  }
  try {
    localStorage.setItem(
      'coaxo-capas',
      JSON.stringify({ ...here, ...Object.fromEntries(missing) }),
    );
  } catch {
    // The album is saved; importing again completes the covers.
  }
}
