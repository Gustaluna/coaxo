'use client';

// mostrarCantos() of cantos.js. First version: each song with its button and credit.

import { useEffect, useRef, useState } from 'react';
import controls from '@/styles/controls.module.css';
import { SongButton } from './SongButton';
import { SongCredit } from './SongCredit';
import { loadSongs, type Song } from './song-data';

export function SpeciesSongs({ sci, onCount }: { sci: string; onCount(count: number): void }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const report = useRef(onCount);
  report.current = onCount;
  useEffect(() => {
    let alive = true;
    loadSongs(sci)
      // A failure counts as no songs.
      .catch((): Song[] => [])
      .then((found) => {
        if (alive) {
          setSongs(found);
          report.current(found.length);
        }
      });
    return () => {
      alive = false;
    };
  }, [sci]);
  return (
    <div data-cantos-app="">
      {songs.map((song) => (
        <div key={song.url}>
          <h3>{song.typeName}</h3>
          <SongButton
            url={song.url}
            shape="round"
            label={`Tocar: ${song.typeName.toLowerCase()}`}
          />
          <p className={`${controls.source} fonte`}>
            <SongCredit song={song} />
          </p>
        </div>
      ))}
    </div>
  );
}
