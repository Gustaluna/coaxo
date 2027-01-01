// The songs that come with the app, as in cantos.js: the clearest excerpts of each species.

import { loadData } from '@/lib/app-data';
import { sharedUrl } from '@/lib/site-paths';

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

/** dados/tipos.json, only the fields that the songs use. */
export type SongTypes = {
  ordem: string[];
  tipos: Record<string, { nome: string; curto: string; texto: string; fontes: string[] }>;
  fontes: Record<string, [citation: string, link: string]>;
  exemplos?: Record<string, string>;
  /** For each species, the song types that science described. */
  especies?: Record<string, [type: string, text: string, source: string][]>;
};

/** A row of dados/cantos.json. */
type SongRow = [
  file: string,
  type: string,
  seconds: number,
  author: string,
  license: string,
  link: string,
  place?: string,
  note?: string,
];

export function loadSongTypeData(): Promise<SongTypes> {
  return loadData<SongTypes>('tipos');
}

/** cantosDoApp(): every song of a species, the advertisement call first. */
export async function loadSongs(sci: string): Promise<Song[]> {
  const [list, types] = await Promise.all([
    // A missing list counts as no songs, as in the current app.
    loadData<Record<string, SongRow[]>>('cantos').catch((): Record<string, SongRow[]> => ({})),
    loadSongTypeData(),
  ]);
  const songs = (list[sci] ?? []).map(
    ([file, type, seconds, author, license, link, place, note]): Song => ({
      file,
      type,
      // Every type of cantos.json is described in tipos.json.
      typeName: types.tipos[type]?.nome as string,
      seconds,
      author,
      license,
      link,
      place,
      note,
      url: sharedUrl(`cantos/${file}.mp3`),
    }),
  );
  return songs.sort((a, b) => types.ordem.indexOf(a.type) - types.ordem.indexOf(b.type));
}

/** cantoPrincipal(): the song used to check by ear, or null. */
export async function loadMainSong(sci: string): Promise<Song | null> {
  const songs = await loadSongs(sci).catch(() => []);
  return songs[0] ?? null;
}
