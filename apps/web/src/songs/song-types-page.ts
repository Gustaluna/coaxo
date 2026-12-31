// What the sheet of song types shows, gathered before it opens, as explicarTipos() does.

import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { loadSongs, loadSongTypeData, type Song, type SongTypes } from './song-data';

export type SongTypeEntry = {
  key: string;
  name: string;
  text: string;
  /** Absent when the type has no open recording. */
  example?: { sci: string; commonName?: string; song: Song };
};

export type SongTypesPage = {
  types: SongTypeEntry[];
  sources: SongTypes['fontes'][string][];
};

export async function loadSongTypesPage(): Promise<SongTypesPage> {
  const [data, species] = await Promise.all([
    loadSongTypeData(),
    // Without the list, the examples go by their scientific names.
    loadAppSpecies().catch((): AppSpecies[] => []),
  ]);
  const used = new Set<string>();
  const types = await Promise.all(
    data.ordem.map(async (key): Promise<SongTypeEntry> => {
      // Every key of "ordem" is in "tipos".
      const { nome, texto, fontes } = data.tipos[key] as SongTypes['tipos'][string];
      const sci = data.exemplos?.[key];
      const song = sci ? (await loadSongs(sci)).find((each) => each.type === key) : undefined;
      // After the wait, as in the current app: it decides the order of the sources.
      for (const source of fontes) {
        used.add(source);
      }
      const example =
        sci && song
          ? { sci, commonName: species.find((each) => each.sci === sci)?.pop, song }
          : undefined;
      return { key, name: nome, text: texto, example };
    }),
  );
  return { types, sources: [...used].map((key) => data.fontes[key] as [string, string]) };
}
