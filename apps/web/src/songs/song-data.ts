// First version, made by P1: no songs yet. P5 brings cantosDoApp() of cantos.js.

export type Song = {
  file: string;
  type: string;
  typeName: string;
  seconds: number;
  author: string;
  license: string;
  link: string;
  place?: string;
  note?: string;
  url: string;
};

/** cantosDoApp(): every song of a species, the advertisement call first. */
export async function loadSongs(_sci: string): Promise<Song[]> {
  return [];
}

/** cantoPrincipal(): the song used to check by ear, or null. */
export async function loadMainSong(sci: string): Promise<Song | null> {
  const songs = await loadSongs(sci).catch(() => []);
  return songs[0] ?? null;
}
