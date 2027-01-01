'use client';

// What mostrarCantos() of cantos.js writes. Texts copied from there.

import controls from '@/styles/controls.module.css';
import { PlayButton } from './SongButton';
import { SongCredit } from './SongCredit';
import { SongDrawing } from './SongDrawing';
import type { Song, SongTypes } from './song-data';
import styles from './songs.module.css';

const ADVERTISEMENT = 'O macho chama a fêmea e avisa os outros. É o que você mais vai ouvir.';

type Props = {
  sci: string;
  songs: Song[];
  types: SongTypes;
  onExplain(): void;
};

export function SpeciesSongsContent({ sci, songs, types, onExplain }: Props) {
  const recorded = new Set(songs.map((song) => song.type));
  // Song types that science described and that have no open recording here.
  const missing = (types.especies?.[sci] ?? []).filter(([key]) => !recorded.has(key));
  const seen: Record<string, number> = {};
  return (
    <>
      {songs.map((song, k) => {
        const number = (seen[song.type] ?? 0) + 1;
        seen[song.type] = number;
        const several = songs.filter((other) => other.type === song.type).length > 1;
        return (
          <div key={song.file} className={`${styles.card} canto-cartao`}>
            <h3>{`${song.typeName}${several ? `, exemplo ${number}` : ''}`}</h3>
            {number === 1 && (
              <p className={`${controls.soft} suave`}>
                {song.type === 'anuncio' ? ADVERTISEMENT : types.tipos[song.type]?.texto}
              </p>
            )}
            {song.note && <p className={`${controls.soft} suave`}>{song.note}</p>}
            <div className={`${styles.withDrawing} canto-app`}>
              <PlayButton
                url={song.url}
                shape="round"
                label={`Tocar: ${song.typeName.toLowerCase()}`}
                data-canto-app={k}
              />
              <SongDrawing url={song.url} index={k} />
            </div>
            <p className={`${controls.source} fonte`}>
              <SongCredit song={song} />
            </p>
          </div>
        );
      })}
      {missing.length > 0 && (
        <details className="outros-cantos">
          <summary className={controls.summary}>
            {missing.length === 1
              ? 'Outro canto já descrito'
              : `Outros ${missing.length} cantos já descritos`}
          </summary>
          <p className={`${controls.soft} suave`}>
            A ciência já gravou, mas ainda não achei uma gravação aberta para pôr aqui.
          </p>
          <ul className={styles.missing}>
            {missing.map(([key, text, source], i) => {
              // Every type and source of "especies" is in tipos.json.
              const type = types.tipos[key] as SongTypes['tipos'][string];
              const [citation, link] = types.fontes[source] as [string, string];
              return (
                // A species may have two entries of one type.
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of a file
                <li key={i}>
                  <b>{type.nome}</b>
                  {/* One text node, as in the current app: two would be drawn a subpixel apart. */}
                  {`${`: ${type.curto}. ${text}`.trim()} `}
                  <a
                    className={`${controls.source} fonte`}
                    target="_blank"
                    rel="noopener"
                    href={link}
                  >
                    {citation.split('.')[0]}
                  </a>
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {(songs.length > 0 || missing.length > 0) && (
        <button
          type="button"
          className={`${controls.textLink} ligado`}
          data-tipos-de-canto=""
          onClick={onExplain}
        >
          Que tipos de canto existem?
        </button>
      )}
    </>
  );
}
