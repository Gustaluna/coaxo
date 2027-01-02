// The sound of a record, in abrir() of registro.js: the drawing, the player and what was heard.

import { Fragment } from 'react';
import { candidateChance } from '@/certainty/chance';
import { SpeciesRow } from '@/species/SpeciesRow';
import controls from '@/styles/controls.module.css';
import type { RecordBodyProps } from './RecordBody';
import styles from './record.module.css';
import { clock, quietText } from './record-text';
import { Done, Row } from './species-done';

export function SongPart(props: RecordBodyProps) {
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
