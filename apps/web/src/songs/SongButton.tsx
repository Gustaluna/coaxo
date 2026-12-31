'use client';

import { type ReactNode, useState } from 'react';
import controls from '@/styles/controls.module.css';
import { useSongPlayer } from './use-song-player';

/** A play button. It carries the mark "tocando" while its song plays. */
export function SongButton({
  url,
  shape,
  label,
  children,
}: {
  url: string;
  shape: 'pill' | 'round';
  label?: string;
  children?: ReactNode;
}) {
  const { play, playing } = useSongPlayer();
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const active = button !== null && playing === button;
  const style = shape === 'pill' ? `${controls.pill} pilula` : `${controls.round} bola`;
  return (
    <button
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
