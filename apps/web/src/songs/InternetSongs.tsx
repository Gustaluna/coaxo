'use client';

// cantosDe() on the species page of the current app: examples from iNaturalist.

import { useEffect, useState } from 'react';
import { type InternetSong, loadInternetSongs } from '@/photos/internet-songs';
import { InternetSongList } from './InternetSongList';

type Result = { sci: string; songs: InternetSong[] | null };

export function InternetSongs({
  species,
  appSongs,
}: {
  species: { sci: string; inat?: number };
  appSongs: number | null;
}) {
  const { sci, inat } = species;
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    let alive = true;
    loadInternetSongs({ sci, inat })
      .catch(() => null)
      .then((songs) => {
        if (alive) {
          setResult({ sci, songs });
        }
      });
    return () => {
      alive = false;
    };
  }, [sci, inat]);
  return (
    <div data-cantos="">
      <InternetSongList
        songs={result?.sci === sci ? result.songs : undefined}
        appSongs={appSongs}
      />
    </div>
  );
}
