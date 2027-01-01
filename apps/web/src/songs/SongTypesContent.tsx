'use client';

import { Fragment } from 'react';
import controls from '@/styles/controls.module.css';
import { PlayButton } from './SongButton';
import { SongCredit } from './SongCredit';
import type { SongTypesPage } from './song-types-page';
import styles from './songs.module.css';

/** The content of the sheet "Que tipos de canto existem?". Texts copied from cantos.js. */
export function SongTypesContent({ types, sources }: SongTypesPage) {
  return (
    <>
      <div>
        <h2>Que tipos de canto existem?</h2>
        <p className={`${controls.soft} ${styles.intro} suave`}>
          Quase tudo o que se ouve no brejo é canto de anúncio. Mas o mesmo sapo pode ter outros
          sons, para outras horas.
        </p>
      </div>
      {types.map(({ key, name, text, example }, i) => (
        <section key={key} className={`${styles.songType} tipo`}>
          <h3>{name}</h3>
          <p>{text}</p>
          {example && (
            <div className={`${styles.withDrawing} canto-app`}>
              <PlayButton
                url={example.song.url}
                shape="round"
                label={`Ouvir um exemplo de ${name.toLowerCase()}`}
                data-exemplo={i}
              />
              <p>
                Um exemplo: {example.commonName ? example.commonName : <i>{example.sci}</i>}
                <span className={`${controls.source} ${styles.credit} fonte`}>
                  <SongCredit song={example.song} />
                </span>
              </p>
            </div>
          )}
        </section>
      ))}
      <p className={`${controls.source} fonte`}>
        {'Fontes: '}
        {sources.map(([citation, link], i) => (
          <Fragment key={link}>
            {i > 0 && '; '}
            <a target="_blank" rel="noopener" href={link}>
              {citation}
            </a>
          </Fragment>
        ))}
        .
      </p>
      <button type="button" className={`${controls.quiet} quieto`} data-fechar="">
        Fechar
      </button>
    </>
  );
}
