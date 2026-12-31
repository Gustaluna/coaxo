'use client';

import { useEffect, useState } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import { SongButton } from '@/songs/SongButton';
import { SongCredit } from '@/songs/SongCredit';
import { loadMainSong, type Song } from '@/songs/song-data';
import controls from '@/styles/controls.module.css';
import type { Group } from './group-of';
import { EXAMPLE_SPECIES, HEAR } from './group-texts';

/**
 * A song of a common species of the group. The row stays hidden when there is none, and, as in
 * grupos.js, the song is only asked for after the model of the group loaded or gave up.
 */
export function ExampleSong({
  group,
  species,
  modelSettled,
}: {
  group: Group;
  species: AppSpecies[];
  modelSettled: boolean;
}) {
  const [song, setSong] = useState<Song | null>(null);
  const sci = EXAMPLE_SPECIES[group];
  const popular = species.find((one) => one.sci === sci)?.pop;

  useEffect(() => {
    if (!modelSettled) {
      return;
    }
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
  }, [sci, modelSettled]);

  return (
    <div className={`${controls.songRow} ouvir`} data-ouvir-grupo="" hidden={!song}>
      {song && (
        <>
          <SongButton url={song.url} shape="pill">
            <span>{`Ouvir ${HEAR[group]}`}</span>
          </SongButton>
          <p className={`${controls.source} fonte`}>
            {!popular && <i>{sci}</i>}
            <SongCredit song={song} lead={popular ? `${popular}. ` : '. '} />
          </p>
        </>
      )}
    </div>
  );
}
