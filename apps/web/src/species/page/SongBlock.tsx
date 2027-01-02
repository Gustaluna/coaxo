'use client';

// "Canto": the songs of the app, what to know before trusting, other examples and how it learned.

import { useState } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useToast } from '@/frame/toast';
import { isInTesting } from '@/lib/app-species';
import { isListening } from '@/lib/listening';
import { InternetSongs } from '@/songs/InternetSongs';
import { SpeciesSongs } from '@/songs/SpeciesSongs';
import controls from '@/styles/controls.module.css';
import type { Dossier } from '../dossier';
import { usePageExtras } from '../page-extras';
import { SpeciesRow } from '../SpeciesRow';
import { Block } from './Block';
import { joinList } from './format';
import { Sources } from './Sources';
import { learnedText, songNotice } from './song-notes';

// Above this many names the rest folds away. Values of autores() in the current app.
const MANY_AUTHORS = 6;
const SHOWN_AUTHORS = 5;

/** autores(): who recorded what the app learned from, as the open licenses ask. */
function Authors({ credits = [] }: { credits?: string[] }) {
  const names = [...new Set(credits)];
  if (!names.length) {
    return null;
  }
  const many = names.length > MANY_AUTHORS;
  const shown = many
    ? `${names.slice(0, SHOWN_AUTHORS).join(', ')} e mais ${names.length - SHOWN_AUTHORS}.`
    : `${joinList(names)}.`;
  return (
    <>
      <p className={`${controls.source} fonte`}>{`Gravações de ${shown}`}</p>
      {many && (
        <details>
          <summary className={controls.summary}>Todos os autores</summary>
          <p className={`${controls.source} fonte`}>{`${names.join(', ')}.`}</p>
        </details>
      )}
    </>
  );
}

export function SongBlock({ dossier }: { dossier: Dossier }) {
  const { sci, inat, species, song, sources } = dossier;
  const { similar, byPhoto } = usePageExtras();
  const toast = useToast();
  // Null until SpeciesSongs answers.
  const [appSongs, setAppSongs] = useState<number | null>(null);
  const taught = species?.ensinada;
  const notice = songNotice(species, byPhoto);
  // podeEnsinar() of ensino.js. Teaching itself is E12.
  const teach = (!species || isInTesting(species)) && (
    <div className={`${controls.actions} acoes`}>
      <button
        type="button"
        className={`${controls.quiet} quieto`}
        data-ensinar={sci}
        onClick={() =>
          toast(isListening() ? 'Pare a escuta antes de ensinar.' : NOT_MIGRATED_MESSAGE)
        }
      >
        Ensinar este canto
      </button>
    </div>
  );
  return (
    <Block title="Canto">
      <SpeciesSongs sci={sci} onCount={setAppSongs} />
      {notice && <p>{notice}</p>}
      {song && (
        <>
          <p>{song[0]}</p>
          <Sources keys={[song[1]]} sources={sources} />
        </>
      )}
      <InternetSongs species={{ sci, inat }} appSongs={appSongs} />
      {similar.length > 0 && (
        <>
          <h3>Cantos parecidos</h3>
          <ul className={`${controls.list} lista`}>
            {similar.map((other) => (
              <li key={other.sci}>
                <SpeciesRow species={other} />
              </li>
            ))}
          </ul>
        </>
      )}
      {species ? (
        <details open={taught?.aqui || undefined}>
          <summary className={controls.summary}>Como o app aprendeu este canto</summary>
          <p>{learnedText(species)}</p>
          <p>
            {byPhoto
              ? 'Ele também reconhece esta espécie por foto.'
              : 'Por foto, o app ainda não a reconhece.'}
          </p>
          <Authors credits={taught?.creditos} />
          {teach}
        </details>
      ) : (
        teach
      )}
    </Block>
  );
}
