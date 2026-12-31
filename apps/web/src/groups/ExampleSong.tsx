'use client';

import { useEffect, useState } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import { SongButton } from '@/songs/SongButton';
import { SongCredit } from '@/songs/SongCredit';
import { loadMainSong, type Song } from '@/songs/song-data';
import controls from '@/styles/controls.module.css';
import type { Group } from './group-of';
import { EXAMPLE_SPECIES, HEAR } from './group-texts';

/** A song of a common species of the group. The row stays hidden when there is none. */
export function ExampleSong({ group, species }: { group: Group; species: AppSpecies[] }) {
  const [song, setSong] = useState<Song | null>(null);
  const sci = EXAMPLE_SPECIES[group];
  const popular = species.find((one) => one.sci === sci)?.pop;

  useEffect(() => {
    let alive = true;
    loadMainSong(sci)
      // As in grupos.js: a failure here only means no example.
      .catch(() => null)
      .then((found) => {
        if (alive) {
          setSong(found);
        }
      });
    return () => {
      alive = false;
    };
  }, [sci]);

  return (
    <div className={`${controls.songRow} ouvir`} data-ouvir-grupo="" hidden={!song}>
      {song && (
        <>
          <SongButton url={song.url} shape="pill">
            <span>{`Ouvir ${HEAR[group]}`}</span>
          </SongButton>
          <p className={`${controls.source} fonte`}>
            {popular ? `${popular}. ` : [<i key={sci}>{sci}</i>, '. ']}
            <SongCredit song={song} />
          </p>
        </>
      )}
    </div>
  );
}
