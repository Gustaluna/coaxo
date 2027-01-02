// daFoto() of registro.js: one photo of a record and what the app saw in it.

import type { RecordReading } from '@/certainty/read-record';
import controls from '@/styles/controls.module.css';
import styles from './record.module.css';
import { Done, LINK, Row, type Shared } from './species-done';

type PhotoOfRecord = RecordReading['fotos'][number];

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

export function PhotoBlock(
  props: Shared & { photo: PhotoOfRecord; index: number; url: string | undefined },
) {
  const { record, species, actions, photo, index, url } = props;
  const { r } = photo;
  const list = r.lista.filter((one, i) => i < 5 && (one.p >= 0.05 || i === 0));
  const adjust = (
    <button
      type="button"
      className={LINK}
      data-ajustar={index}
      onClick={() => actions.adjustPhoto(photo.id)}
    >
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
            <button
              type="button"
              className={LINK}
              data-e-anuro={index}
              onClick={() => actions.confirmFrog(photo.id)}
            >
              É um anuro adulto, sim
            </button>
          </div>
        </>
      )}
    </section>
  );
}
