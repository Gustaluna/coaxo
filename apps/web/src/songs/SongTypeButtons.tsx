'use client';

// The buttons at the top of abrirPagina(): one for each type of song there is. First version.

import { useEffect, useState } from 'react';
import controls from '@/styles/controls.module.css';
import { SongButton } from './SongButton';
import { loadSongs, type Song } from './song-data';

export function SongTypeButtons({ sci }: { sci: string }) {
  const [songs, setSongs] = useState<Song[]>([]);
  useEffect(() => {
    let alive = true;
    loadSongs(sci)
      .catch((): Song[] => [])
      .then((found) => {
        if (alive) {
          setSongs(found.filter((one, i) => found.findIndex((x) => x.type === one.type) === i));
        }
      });
    return () => {
      alive = false;
    };
  }, [sci]);
  return (
    <div className={`${controls.songRow} ouvir`} data-ouvir="" hidden={!songs.length}>
      {songs.map((song) => (
        <SongButton key={song.url} url={song.url} shape="pill">
          <span>{song.type === 'anuncio' ? 'Ouvir o canto' : song.typeName}</span>
        </SongButton>
      ))}
    </div>
  );
}
