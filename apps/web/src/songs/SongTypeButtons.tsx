'use client';

// The buttons at the top of abrirPagina() in pagina.js: one for each type of song there is.

import { useEffect, useState } from 'react';
import controls from '@/styles/controls.module.css';
import { PlayButton } from './SongButton';
import { loadSongs, type Song } from './song-data';

/** The row of pills for the songs of a species: the first song of each type. */
export function SongTypeRow({ songs }: { songs: Song[] }) {
  const first = songs.filter((song, i) => songs.findIndex((x) => x.type === song.type) === i);
  return (
    <div className={`${controls.songRow} ouvir`} data-ouvir="" hidden={!first.length}>
      {first.map((song, k) => (
        <PlayButton key={song.url} url={song.url} shape="pill" data-ouvir-tipo={k}>
          <span>{song.type === 'anuncio' ? 'Ouvir o canto' : song.typeName}</span>
        </PlayButton>
      ))}
    </div>
  );
}

export function SongTypeButtons({ sci }: { sci: string }) {
  const [found, setFound] = useState<{ sci: string; songs: Song[] } | null>(null);
  useEffect(() => {
    let alive = true;
    loadSongs(sci)
      // As in the current app, a failure only means no buttons.
      .catch((): Song[] => [])
      .then((songs) => {
        if (alive) {
          setFound({ sci, songs });
        }
      });
    return () => {
      alive = false;
    };
  }, [sci]);
  return <SongTypeRow songs={found?.sci === sci ? found.songs : []} />;
}
