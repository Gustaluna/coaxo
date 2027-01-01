'use client';

// The page that abrir() of registro.js writes, and daFoto() and feitos().

import { Fragment, type ReactNode } from 'react';
import { type Chance, candidateChance, type Ruler } from '@/certainty/chance';
import type { RecordReading } from '@/certainty/read-record';
import type { AppSpecies } from '@/lib/app-species';
import { isRare } from '@/region/RarityMark';
import { RarityLegend } from '@/settings/RarityLegend';
import { PhotoOnlyRow, SpeciesRow } from '@/species/SpeciesRow';
import type { Encounter } from '@/storage/types.ts';
import controls from '@/styles/controls.module.css';
import type { OpenRecord } from './loose-records';
import styles from './record.module.css';
import { clock, dateText, isOwn, namelessPhotoTitle, placeText, quietText } from './record-text';
import type { Song } from './use-song';

export type RecordActions = {
  back(): void;
  openSpecies(sci: string): void;
  openSticker(sci: string): void;
  /** The buttons of what the new app does not do yet. */
  notYet(): void;
  showPhoto(index: number): void;
  toggle(): void;
  /** "Gravar o canto dele". */
  recordSong(): void;
};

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

type Shared = Pick<RecordBodyProps, 'record' | 'species' | 'encounters' | 'actions'>;

type PhotoOfRecord = RecordReading['fotos'][number];

const QUIET = `${controls.quiet} quieto`;
const LINK = `${controls.textLink} ligado`;

function Row({
  sci,
  species,
  chance,
  situation,
}: {
  sci: string;
  species: Map<string, AppSpecies>;
  chance: Chance;
  situation: string | null;
}) {
  const known = species.get(sci);
  return known ? (
    <SpeciesRow species={known} chance={chance} situation={situation} />
  ) : (
    <PhotoOnlyRow sci={sci} chance={chance} situation={situation} />
  );
}

/** What can be done with each species of a record. */
function Done({
  record,
  encounters,
  actions,
  sci,
  how,
  chance,
}: Shared & { sci: string; how: 'canto' | 'foto' | 'canto e foto'; chance: Chance }) {
  const pasted = encounters.some((one) => one.gravacao === record.id && one.sci === sci);
  const times = encounters.filter((one) => one.sci === sci).length;
  const bySong = how.includes('canto');
  return (
    <div className={`${controls.doneRow} feitos`}>
      {isOwn(record) &&
        (pasted ? (
          <button
            type="button"
            className={LINK}
            data-fig={sci}
            onClick={() => actions.openSticker(sci)}
          >
            {`No álbum${times > 1 ? `, ${times} encontros` : ''}`}
          </button>
        ) : (
          <button
            type="button"
            className={`${LINK} ${controls.strong} forte`}
            data-colar={sci}
            data-como={how}
            data-pct={chance.pct}
            data-texto={chance.texto}
            onClick={actions.notYet}
          >
            Colar no álbum
          </button>
        ))}
      {bySong ? (
        <button type="button" className={LINK} data-comparar={sci} onClick={actions.notYet}>
          Comparar os cantos
        </button>
      ) : (
        <button
          type="button"
          className={LINK}
          data-sci={sci}
          onClick={() => actions.openSpecies(sci)}
        >
          Ver e ouvir
        </button>
      )}
    </div>
  );
}

const NOT_A_FROG = {
  girino: 'Parece um girino',
  ovos: 'Parece uma desova',
} as const;

function PhotoText({
  photo,
  count,
  index,
}: {
  photo: PhotoOfRecord;
  count: number;
  index: number;
}) {
  const { r, combina } = photo;
  const first = r.lista[0];
  const genus = r.genero;
  return (
    <>
      <h2>{count > 1 ? `Na foto ${index + 1}` : 'Na foto'}</h2>
      {first && first.p < 0.5 && genus && genus.p >= 0.7 && genus.irmas > 1 ? (
        <p>
          Do gênero <i>{genus.nome}</i>
          {` (${genus.pct}%, ${genus.texto}). Só pela foto, não dá para garantir qual espécie.`}
        </p>
      ) : (
        first &&
        first.p < 0.4 && <p>É um anuro, mas a foto não deixa claro qual. As mais parecidas:</p>
      )}
      {combina === 'sim' && <p className={`${styles.match} combina`}>A foto e o canto combinam.</p>}
      {combina === 'nao' && (
        <p className={`${controls.soft} suave`}>
          Este não é o bicho que mais aparece na gravação. Pode ser outro que estava por perto, ou
          um dos dois está errado.
        </p>
      )}
    </>
  );
}

function PhotoBlock(
  props: Shared & { photo: PhotoOfRecord; index: number; url: string | undefined },
) {
  const { record, species, actions, photo, index, url } = props;
  const { r } = photo;
  const list = r.lista.filter((one, i) => i < 5 && (one.p >= 0.05 || i === 0));
  const adjust = (
    <button type="button" className={LINK} data-ajustar={index} onClick={actions.notYet}>
      Ajustar o quadro
    </button>
  );
  return (
    <section className={`${controls.block} ${styles.photo} bloco foto-registro`}>
      <button
        type="button"
        className={`${styles.portrait} retrato-registro`}
        data-ver-foto={index}
        aria-label="Ver a foto inteira"
        onClick={() => actions.showPhoto(index)}
      >
        {/* biome-ignore lint/performance/noImgElement: a file of the device */}
        {url && <img alt="Sua foto" src={url} />}
      </button>
      {r.tipo === 'anuro' ? (
        <>
          <PhotoText photo={photo} count={record.fotos?.length ?? 1} index={index} />
          <ul className={`${controls.list} lista`}>
            {list.map((one, i) => (
              <li key={one.sci}>
                <Row sci={one.sci} species={species} chance={one} situation={one.situacao} />
                {(i === 0 || one.p >= 0.2) && (
                  <Done
                    {...props}
                    sci={one.sci}
                    how={photo.combina === 'sim' && i === 0 ? 'canto e foto' : 'foto'}
                    chance={one}
                  />
                )}
              </li>
            ))}
          </ul>
          {r.duvidaBicho && (
            <p className={`${controls.soft} suave`}>
              {`Também pode ser ${r.duvidaBicho}: a foto não está clara.`}
            </p>
          )}
          <div className={`${controls.doneRow} ${controls.loose} feitos soltos`}>{adjust}</div>
        </>
      ) : (
        <>
          <h2>{r.tipo === 'outro' ? `Parece mais ${r.parece}` : NOT_A_FROG[r.tipo]}</h2>
          <p>
            {r.tipo === 'outro'
              ? 'Não achei um sapo, uma rã ou uma perereca nesta foto. Se o bicho está nela, aproxime o quadro até ele encher a imagem.'
              : 'O app só reconhece os adultos. O girino muda tanto até crescer que a foto dele não basta para dizer a espécie.'}
          </p>
          <div className={`${controls.doneRow} feitos`}>
            {adjust}
            <button type="button" className={LINK} data-e-anuro={index} onClick={actions.notYet}>
              É um anuro adulto, sim
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function SongPart(props: RecordBodyProps) {
  const { record, reading, species, ruler, song, actions } = props;
  const { duracao } = record;
  const doubts = (record.duvida ?? []).map((sci, order) => ({ sci, order }));
  return (
    <>
      {reading.fotos.length > 0 && <h2>No canto</h2>}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: as in the current app */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: "Tocar" is the way by keyboard */}
      <div
        className={`${styles.wave} onda`}
        onClick={(event) => {
          const box = event.currentTarget;
          song.seek((event.nativeEvent.offsetX / box.clientWidth) * duracao);
        }}
      >
        <canvas ref={song.canvas} aria-label="Espectrograma da gravação" />
        <span ref={song.needle} className={`${styles.needle} agulha`} />
      </div>
      <div className={`${styles.transport} toca-som`}>
        <button
          type="button"
          className={`${controls.solid} ${styles.play} cheio`}
          data-tocar=""
          onClick={actions.toggle}
        >
          {song.playing ? 'Pausar' : 'Tocar'}
        </button>
        <span className={`${controls.soft} suave`}>
          <span ref={song.now} data-agora="">
            0:00
          </span>
          {` de ${clock(duracao)}`}
        </span>
      </div>
      {!reading.cantos.length &&
        (record.duvida?.length ? (
          <p>
            Tem anuro cantando, mas o canto não ficou claro o bastante para dizer qual é. Chegue
            mais perto, ou compare com o canto destas:
          </p>
        ) : record.anuro ? (
          <p>
            Tem anuro cantando, mas não soa como nenhuma das espécies que eu conheço por aqui. Se
            você sabe qual é, toque em “Ensinar com esta gravação”.
          </p>
        ) : (
          <p className={`${controls.soft} suave`}>{quietText(record)}</p>
        ))}
      <ul className={`${controls.list} lista`}>
        {reading.cantos.map((one) => {
          const rivals = (one.rivais ?? []).filter((sci) => species.has(sci)).slice(0, 3);
          return (
            <li key={one.sci}>
              <Row sci={one.sci} species={species} chance={one.c} situation={one.situacao} />
              {one.comFoto && (
                <p className={`${styles.match} ${styles.inset} combina recuo`}>
                  Confirmada também pela foto.
                </p>
              )}
              {rivals.length > 0 && (
                <p className={`${styles.rivals} rivais`}>
                  {'Também pode ser '}
                  {rivals.map((sci, i) => (
                    <Fragment key={sci}>
                      {i > 0 && ' ou '}
                      <button type="button" data-sci={sci} onClick={() => actions.openSpecies(sci)}>
                        {species.get(sci)?.pop || <i>{sci}</i>}
                      </button>
                    </Fragment>
                  ))}
                </p>
              )}
              <div className={`${styles.moments} momentos`}>
                {one.momentos.slice(0, 12).map((moment) => (
                  <button
                    type="button"
                    key={moment[0]}
                    data-ir={moment[0]}
                    onClick={() => song.seek(moment[0])}
                  >
                    {clock(moment[0])}
                  </button>
                ))}
              </div>
              <Done
                {...props}
                sci={one.sci}
                how={one.comFoto ? 'canto e foto' : 'canto'}
                chance={one.c}
              />
            </li>
          );
        })}
        {doubts.map(({ sci, order }) => {
          const known = species.get(sci);
          const chance = candidateChance(order, ruler);
          return (
            known && (
              <li key={`doubt ${sci}`} className={`${styles.doubt} duvida`}>
                <SpeciesRow species={known} chance={chance} />
                <Done {...props} sci={sci} how="canto" chance={chance} />
              </li>
            )
          );
        })}
      </ul>
    </>
  );
}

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
      {reading.fotos.map((photo, i) => (
        <PhotoBlock {...props} key={photo.id} photo={photo} index={i} url={photos[i]} />
      ))}
      {!onlyPhoto && <SongPart {...props} />}
      {hasRare(reading) && <RarityLegend />}
      <div className={`${controls.actions} acoes`}>
        {isOwn(record) && !onlyPhoto && (
          <button type="button" className={QUIET} data-juntar-foto="" onClick={actions.notYet}>
            Juntar uma foto
          </button>
        )}
        {onlyPhoto && guess && (
          <button type="button" className={QUIET} data-gravar-junto="" onClick={actions.recordSong}>
            Gravar o canto dele
          </button>
        )}
        {!(onlyPhoto || record.origem === 'exemplo') && (
          <button type="button" className={QUIET} data-ensinar-gravacao="" onClick={actions.notYet}>
            Ensinar com esta gravação
          </button>
        )}
        <button type="button" className={QUIET} data-baixar="" onClick={actions.notYet}>
          {onlyPhoto ? 'Baixar a foto' : 'Baixar o som'}
        </button>
        {/* A record that never reached the device has nothing to delete. */}
        {typeof record.id === 'number' && (
          <button
            type="button"
            className={`${QUIET} ${controls.danger} perigo`}
            data-apagar=""
            onClick={actions.notYet}
          >
            {onlyPhoto ? 'Apagar a foto' : 'Apagar a gravação'}
          </button>
        )}
      </div>
    </>
  );
}
