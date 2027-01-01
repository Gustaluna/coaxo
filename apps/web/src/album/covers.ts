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
