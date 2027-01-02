'use client';

// The page that abrir() of registro.js writes; the photos, the sound and the verdict have their own
// files.

import type { ReactNode } from 'react';
import type { Chance, Ruler } from '@/certainty/chance';
import type { RecordReading } from '@/certainty/read-record';
import type { AppSpecies } from '@/lib/app-species';
import { isRare } from '@/region/RarityMark';
import { RarityLegend } from '@/settings/RarityLegend';
import type { Encounter } from '@/storage/types.ts';
import controls from '@/styles/controls.module.css';
import type { OpenRecord } from './loose-records';
import { PhotoBlock } from './PhotoBlock';
import styles from './record.module.css';
import { dateText, isOwn, namelessPhotoTitle, placeText } from './record-text';
import { SongPart } from './SongPart';
import { QUIET } from './species-done';
import type { Song } from './use-song';
import { VerdictBlock } from './VerdictBlock';
import { type Verdict, verdictOf } from './verdict';

const VERDICT_TITLES: Record<Verdict['bate'], string> = {
  sim: 'Bate',
  talvez: 'Pode ser',
  nao: 'Não bate',
};

export type RecordActions = {
  back(): void;
  openSpecies(sci: string): void;
  openSticker(sci: string): void;
  showPhoto(index: number): void;
  toggle(): void;
  /** "Gravar o canto dele". */
  recordSong(): void;
  /** "Colar no álbum" (E10). */
  paste(sci: string, how: Found, chance: Chance): void;
  /** "Comparar os cantos" (E10). */
  compare(sci: string): void;
  /** "Baixar o som" or "Baixar a foto" (E10). */
  download(): void;
  /** "Apagar" (E10). */
  remove(): void;
  /** "Ajustar o quadro" (E9). A photo is found by its id, never by its position. */
  adjustPhoto(id: number | string): void;
  /** "É um anuro adulto, sim" (E9). */
  confirmFrog(id: number | string): void;
  /** "Juntar uma foto" (E9). */
  addPhoto(): void;
  /** "Ensinar com esta gravação" (E12, through openTeaching). */
  teach(): void;
};

/** How a species of a record was found. */
export type Found = 'canto' | 'foto' | 'canto e foto';

export type RecordBodyProps = {
  record: OpenRecord['record'];
  reading: RecordReading;
  species: Map<string, AppSpecies>;
  ruler: Ruler | null;
  encounters: Encounter[];
  /** The addresses of the framed photos, in the order of reading.fotos; none while not read. */
  photos: (string | undefined)[];
  song: Song;
  actions: RecordActions;
};

/** todas: how many species the record names, by song and by photo. */
function titleOf(
  record: OpenRecord['record'],
  reading: RecordReading,
  species: Map<string, AppSpecies>,
) {
  const first = reading.fotos[0]?.r.lista[0];
  if (!record.duracao) {
    if (first && first.p >= 0.4) {
      return species.get(first.sci)?.pop || <i>{first.sci}</i>;
    }
    return namelessPhotoTitle(reading.fotos[0]?.r);
  }
  const verdict = verdictOf(record);
  if (verdict) {
    return VERDICT_TITLES[verdict.bate];
  }
  const named = reading.fotos.flatMap((photo) => {
    const top = photo.r.lista[0];
    return top && top.p >= 0.4 ? [top.sci] : [];
  });
  const total = new Set([...reading.cantos.map((one) => one.sci), ...named]).size;
  if (total) {
    return total === 1 ? '1 espécie' : `${total} espécies`;
  }
  return record.anuro || record.duvida?.length
    ? 'Tem anuro, mas qual?'
    : 'Nenhum anuro reconhecido';
}

function hasRare(reading: RecordReading): boolean {
  const shown = reading.fotos.flatMap((photo) =>
    photo.r.lista.slice(0, 5).filter((one) => one.p >= 0.05),
  );
  return [...reading.cantos, ...shown].some((one) => isRare(one.situacao));
}

export function BackButton({ back }: { back(): void }) {
  return (
    <button type="button" className={`${controls.back} voltar`} data-voltar="" onClick={back}>
      ‹ Voltar
    </button>
  );
}

export function RecordBody(props: RecordBodyProps): ReactNode {
  const { record, reading, species, photos, actions } = props;
  const onlyPhoto = !record.duracao;
  const place = placeText(record);
  const guess = reading.fotos[0]?.r.lista[0];
  return (
    <>
      <BackButton back={actions.back} />
      <div>
        <h1>{titleOf(record, reading, species)}</h1>
        <p className={`${controls.soft} ${styles.when} suave`}>
          {dateText(record.quando)}
          {place && (
            <>
              <br />
              {place}
            </>
          )}
        </p>
      </div>
      <VerdictBlock record={record} species={species} />
      {reading.fotos.map((photo, i) => (
        <PhotoBlock {...props} key={photo.id} photo={photo} index={i} url={photos[i]} />
      ))}
      {!onlyPhoto && <SongPart {...props} />}
      {hasRare(reading) && <RarityLegend />}
      {typeof record.id === 'string' && verdictOf(record) && (
        <p className={`${controls.soft} suave`}>O som desta conferência não fica guardado.</p>
      )}
      <div className={`${controls.actions} acoes`}>
        {isOwn(record) && !onlyPhoto && (
          <button type="button" className={QUIET} data-juntar-foto="" onClick={actions.addPhoto}>
            Juntar uma foto
          </button>
        )}
        {onlyPhoto && guess && (
          <button type="button" className={QUIET} data-gravar-junto="" onClick={actions.recordSong}>
            Gravar o canto dele
          </button>
        )}
        {!(onlyPhoto || record.origem === 'exemplo') && (
          <button type="button" className={QUIET} data-ensinar-gravacao="" onClick={actions.teach}>
            Ensinar com esta gravação
          </button>
        )}
        <button type="button" className={QUIET} data-baixar="" onClick={actions.download}>
          {onlyPhoto ? 'Baixar a foto' : 'Baixar o som'}
        </button>
        {/* A record that never reached the device has nothing to delete. */}
        {typeof record.id === 'number' && (
          <button
            type="button"
            className={`${QUIET} ${controls.danger} perigo`}
            data-apagar=""
            onClick={actions.remove}
          >
            {onlyPhoto ? 'Apagar a foto' : 'Apagar a gravação'}
          </button>
        )}
      </div>
    </>
  );
}
