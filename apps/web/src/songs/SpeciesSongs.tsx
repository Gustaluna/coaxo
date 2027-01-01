'use client';

// mostrarCantos() of cantos.js: the songs that come with the app, on the species page.

import { useEffect, useRef, useState } from 'react';
import { SpeciesSongsContent } from './SpeciesSongsContent';
import { loadSongs, loadSongTypeData, type Song, type SongTypes } from './song-data';
import styles from './songs.module.css';
import { useSongTypesSheet } from './use-song-types-sheet';

type Found = { sci: string; songs: Song[]; types: SongTypes };

/** onCount: how many songs of the app there are, once known; a failure counts as none. */
export function SpeciesSongs({ sci, onCount }: { sci: string; onCount(count: number): void }) {
  const [found, setFound] = useState<Found | null>(null);
  const explain = useSongTypesSheet();
  const report = useRef(onCount);
  report.current = onCount;
  useEffect(() => {
    let alive = true;
    Promise.all([loadSongs(sci), loadSongTypeData()]).then(
      ([songs, types]) => {
        if (alive) {
          setFound({ sci, songs, types });
          report.current(songs.length);
        }
      },
      // As in the current app, nothing is written when the files do not arrive.
      (error: unknown) => {
        console.error(error);
        if (alive) {
          report.current(0);
        }
      },
    );
    return () => {
      alive = false;
    };
  }, [sci]);
  return (
    <div className={styles.appSongs} data-cantos-app="">
      {found?.sci === sci && <SpeciesSongsContent {...found} onExplain={explain} />}
    </div>
  );
}
