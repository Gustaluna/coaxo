'use client';

import { type ReactNode, useState } from 'react';
import controls from '@/styles/controls.module.css';
import { useSongPlayer } from './use-song-player';

type Props = {
  url: string;
  shape: 'pill' | 'round';
  label?: string;
  children?: ReactNode;
};

/** A play button. It carries the mark "tocando" while its song plays. */
export function SongButton(props: Props) {
  // Another sound is another button, as when the current app writes the page again: a new one
  // never shows as playing.
  return <PlayButton key={props.url} {...props} />;
}

/** SongButton that also takes the data-* marks of the current app; only for src/songs/. */
export function PlayButton({
  url,
  shape,
  label,
  children,
  ...marks
}: Props & { [mark: `data-${string}`]: string | number }) {
  const { play, playing } = useSongPlayer();
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const active = button !== null && playing === button;
  const style = shape === 'pill' ? `${controls.pill} pilula` : `${controls.round} bola`;
  return (
    <button
      {...marks}
      ref={setButton}
      type="button"
      className={`${style} ${active ? 'tocando' : ''}`}
      aria-label={label}
      onClick={(event) => play(url, event.currentTarget)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="tocar" d="M8 5v14l11-7z" />
        <path className="pausar" d="M8 5v14M16 5v14" />
      </svg>
      {children}
    </button>
  );
}
