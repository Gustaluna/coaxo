'use client';

// abrirPagina() of pagina.js. First version: the names and one of each part, in the order of the
// current app. The texts, the size and the sources are still to come.

import { useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import type { Place } from '@/lib/place';
import { SpeciesMap } from '@/map/SpeciesMap';
import { PhotoStrip } from '@/photos/PhotoStrip';
import { InternetSongs } from '@/songs/InternetSongs';
import { SongTypeButtons } from '@/songs/SongTypeButtons';
import { SpeciesSongs } from '@/songs/SpeciesSongs';
import controls from '@/styles/controls.module.css';
import type { Dossier } from '../dossier';

export type Situation = 'esperada' | 'rara' | 'longe' | 'fora';

export function SpeciesPage({
  dossier,
  place,
}: {
  dossier: Dossier;
  situation: Situation | null;
  place: Place | null;
}) {
  const { back } = useNavigation();
  const { sci, pop, grupo, inat } = dossier;
  const [appSongs, setAppSongs] = useState<number | null>(null);
  return (
    <>
      <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
        ‹ Voltar
      </button>
      <PhotoStrip species={{ sci, inat, pop }} group={grupo} />
      <header>
        {pop ? (
          <>
            <h1>{pop}</h1>
            <p>
              <i>{sci}</i>
            </p>
          </>
        ) : (
          <h1>
            <i>{sci}</i>
          </h1>
        )}
        <SongTypeButtons sci={sci} />
      </header>
      <section className={`${controls.block} bloco`}>
        <h2>Canto</h2>
        <SpeciesSongs sci={sci} onCount={setAppSongs} />
        <InternetSongs species={{ sci, inat }} appSongs={appSongs} />
      </section>
      <section className={`${controls.block} bloco`}>
        <h2>Onde ocorre</h2>
        <SpeciesMap dossier={dossier} place={place}>
          {null}
        </SpeciesMap>
      </section>
    </>
  );
}
