'use client';

// cartao() and botao() of perto.js: one species of "Aqui", in a spot of lantern light.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import { RarityMark } from '@/region/RarityMark';
import type { Here } from '@/region/region';
import { SongButton } from '@/songs/SongButton';
import { loadMainSong } from '@/songs/song-data';
import { Portrait } from '@/species/Portrait';
import { useNearInOrder } from '@/species/use-near-in-order';
import styles from './here.module.css';

export function HereCard({ species, situation, found }: Here & { found: boolean }): ReactNode {
  const { open } = useNavigation();
  const { sci, pop, grupo, inat } = species;
  const show = () => open('especie', { sci });
  return (
    <li className={`${styles.card} bicho`}>
      <button
        type="button"
        className={`${styles.photo} foto-bicho`}
        data-sci={sci}
        aria-label={pop || sci}
        onClick={show}
      >
        <Portrait sci={sci} group={grupo} inat={inat} />
      </button>
      {found && (
        <span className={`${styles.found} tem`} title="No seu álbum">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5 12 5 5 9-10" />
          </svg>
        </span>
      )}
      <ListenButton sci={sci} />
      <button
        type="button"
        className={`${styles.name} nome-bicho`}
        data-sci={sci}
        tabIndex={-1}
        onClick={show}
      >
        {pop ? (
          <>
            <b>{pop}</b>
            <i>{sci}</i>
          </>
        ) : (
          <b>
            <i>{sci}</i>
          </b>
        )}
        <RarityMark situation={situation} as="span" />
      </button>
    </li>
  );
}

/** The play button, only for a species with a checked song, once the card is near. */
function ListenButton({ sci }: { sci: string }): ReactNode {
  const place = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useNearInOrder(place, () => {
    loadMainSong(sci).then(
      (song) => {
        if (song && mounted.current) {
          setUrl(song.url);
        }
      },
      (error: unknown) => console.error(error),
    );
  });

  return url ? (
    <SongButton url={url} shape="round" label="Ouvir o canto" />
  ) : (
    <span ref={place} data-ouvir-de={sci} />
  );
}
