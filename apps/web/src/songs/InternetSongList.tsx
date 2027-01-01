'use client';

// The examples from the internet of abrirPagina() in pagina.js. Texts copied from there.

import type { InternetSong } from '@/photos/internet-songs';
import controls from '@/styles/controls.module.css';
import { PlayButton } from './SongButton';
import styles from './songs.module.css';

type Props = {
  /** Undefined while searching; null when the search failed. */
  songs: InternetSong[] | null | undefined;
  /** How many songs of the app the species has; null while not known. */
  appSongs: number | null;
};

export function InternetSongList({ songs, appSongs }: Props) {
  // As in the current app, nothing is said before both lists are known.
  if (songs === undefined || appSongs === null) {
    return <p className={`${controls.soft} suave`}>Procurando mais exemplos…</p>;
  }
  if (!songs?.length) {
    return appSongs ? null : (
      <p className={`${controls.soft} suave`}>
        {songs
          ? 'Não achei gravações livres desta espécie.'
          : 'Os outros exemplos precisam de internet.'}
      </p>
    );
  }
  return (
    <details open={!appSongs}>
      <summary className={controls.summary}>
        {appSongs ? 'Mais exemplos, da internet' : 'Exemplos da internet'}
      </summary>
      <p className={`${controls.soft} suave`}>
        Gravações de pessoas do iNaturalist, sem limpeza. Não passaram pela conferência do app.
      </p>
      <ul className={`${styles.internetSongs} cantos`}>
        {songs.map((song, k) => (
          <li key={song.link}>
            <PlayButton url={song.url} shape="round" label="Tocar" data-canto={k} />
            <span>
              {song.onde}
              <a
                className={`${controls.subtitle} ${styles.author} sub`}
                target="_blank"
                rel="noopener"
                href={song.link}
              >
                {`${song.autor}, ${song.lic}`}
              </a>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
