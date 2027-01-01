'use client';

// The HTML of abrirFigurinha() of album.js, after "‹ Voltar".

import type { Ref } from 'react';
import { photoCredit, photoPage } from '@/lib/photo-credits';
import controls from '@/styles/controls.module.css';
import styles from './album.module.css';
import { Bars } from './Bars';
import { type History, plural, type Sticker } from './collection';
import { StickerCard } from './StickerCard';
import type { PhotoSource } from './sticker-photo';

export type StickerModel = {
  sticker: Sticker;
  /** False for a species the app does not know by its song. */
  recognized: boolean;
  /** null: still missing. */
  history: History | null;
};

export type StickerActions = {
  openSticker(): void;
  openSpecies(): void;
  openRecord(id: number): void;
  changePhoto(): void;
  remove(): void;
  note(): void;
};

function Title({ model }: { model: StickerModel }) {
  const { sci, name } = model.sticker;
  return (
    <>
      <h1>{name || <i>{sci}</i>}</h1>
      {name && (
        <p className={`${styles.scientific} cientifico`}>
          <i>{sci}</i>
        </p>
      )}
    </>
  );
}

function Missing({ model, actions }: { model: StickerModel; actions: StickerActions }) {
  const { sci } = model.sticker;
  return (
    <>
      <div className={`${styles.party} festa`}>
        <StickerCard sticker={model.sticker} onClick={actions.openSticker} />
      </div>
      <div className={`${styles.title} titulo`}>
        <Title model={model} />
        <p>
          {`Esta ainda falta no seu álbum. ${model.recognized ? '' : 'O app ainda não reconhece o canto desta espécie, mas você pode anotar se a encontrar.'}`}
        </p>
      </div>
      <div className={`${controls.actions} acoes`}>
        <button
          type="button"
          className={`${controls.solid} cheio`}
          data-sci={sci}
          onClick={actions.openSpecies}
        >
          Ver como ela é e ouvir o canto
        </button>
        <button
          type="button"
          className={`${controls.quiet} quieto`}
          data-anotar={sci}
          onClick={actions.note}
        >
          Eu já encontrei esta
        </button>
      </div>
    </>
  );
}

const BLOCK = `${controls.block} bloco`;

export function StickerPage({
  model,
  credit,
  map,
  actions,
}: {
  model: StickerModel;
  /** Of the photo on the sticker, when it is not the person's own. */
  credit: PhotoSource | null;
  map: Ref<HTMLCanvasElement>;
  actions: StickerActions;
}) {
  const { history } = model;
  if (!history) {
    return <Missing model={model} actions={actions} />;
  }
  const { sci } = model.sticker;
  const { total, heard, seen, points } = history;
  return (
    <>
      <div className={`${styles.party} festa`}>
        <StickerCard sticker={model.sticker} changesPhoto onClick={actions.changePhoto} />
      </div>
      <div className={`${styles.title} titulo`}>
        <Title model={model} />
        <p className={`${controls.soft} suave`}>
          {`No álbum desde ${history.since}.`}
          <span data-credito-foto="">
            {credit && (
              <>
                {' Foto: '}
                <a target="_blank" rel="noopener" href={photoPage(credit.id)}>
                  {photoCredit(credit)}
                </a>
                .
              </>
            )}
          </span>
        </p>
        <div className={`${controls.actions} acoes`}>
          <button
            type="button"
            className={`${controls.quiet} quieto`}
            data-trocar-foto={sci}
            onClick={actions.changePhoto}
          >
            Trocar a foto
          </button>
          <button
            type="button"
            className={`${controls.quiet} quieto`}
            data-sci={sci}
            onClick={actions.openSpecies}
          >
            Página da espécie
          </button>
        </div>
      </div>
      <section className={BLOCK}>
        <h2>Seus encontros</h2>
        <ul className={`${styles.numbers} numeros`}>
          <li>
            <b>{total}</b>
            {total === 1 ? 'encontro' : 'encontros'}
          </li>
          <li>
            <b>{heard}</b>
            {heard === 1 ? 'vez pelo canto' : 'vezes pelo canto'}
          </li>
          <li>
            <b>{seen}</b>
            {seen === 1 ? 'vez vista' : 'vezes vista'}
          </li>
          <li>
            <b>{points.length}</b>
            {points.length === 1 ? 'lugar' : 'lugares'}
          </li>
        </ul>
      </section>
      <section className={BLOCK}>
        <h2>A que horas</h2>
        <Bars bars={history.hours} />
        <p className={`${controls.soft} suave`}>{history.best}</p>
      </section>
      <section className={BLOCK}>
        <h2>Em que meses</h2>
        <Bars bars={history.months} />
      </section>
      <section className={BLOCK}>
        <h2>Onde</h2>
        {points.length > 0 && (
          <div className={`${styles.map} mapa`}>
            <canvas ref={map} data-mapa="" role="img" aria-label="Mapa dos seus encontros" />
          </div>
        )}
        <ul className={`${styles.places} lugares`}>
          {history.places.map(([name, count]) => (
            <li key={name}>
              <span>{name}</span>
              <b>{plural(count, 'vez', 'vezes')}</b>
            </li>
          ))}
        </ul>
      </section>
      <section className={BLOCK}>
        <h2>Um por um</h2>
        <ul className={`${controls.list} ${styles.encounters} lista encontros`}>
          {history.entries.map((entry) => {
            const text = (
              <>
                <span className={`${controls.name} nome`}>{entry.when}</span>
                <span className={`${controls.subtitle} sub`}>
                  {entry.how}
                  {entry.place !== undefined && (
                    <>
                      <br />
                      {entry.place}
                    </>
                  )}
                </span>
              </>
            );
            const className = `${controls.card} cartao`;
            return (
              <li key={entry.id}>
                {entry.recording ? (
                  <button
                    type="button"
                    className={className}
                    data-gravacao={entry.recording}
                    // A "solta…" text gives NaN: the record screen says it is not on the device.
                    onClick={() => actions.openRecord(Number(entry.recording))}
                  >
                    {text}
                  </button>
                ) : (
                  <div className={className}>{text}</div>
                )}
                <button
                  type="button"
                  className={`${styles.remove} tirar`}
                  data-tirar={entry.id}
                  aria-label="Tirar este encontro do álbum"
                  onClick={actions.remove}
                >
                  Não era ela
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <div className={`${controls.actions} acoes`}>
        <button
          type="button"
          className={`${controls.quiet} quieto`}
          data-anotar={sci}
          onClick={actions.note}
        >
          Anotar outro encontro
        </button>
      </div>
    </>
  );
}
