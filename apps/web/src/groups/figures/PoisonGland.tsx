import { Drawing } from './Drawing';
import { round1 } from './drawing-math';
import styles from './figures.module.css';
import { type Alveolus, alveoli, alveolusShapes, skinHeight, skinPoints } from './gland-shapes';

const LABEL =
  'Corte da glândula de um sapo: bolsas cheias de veneno, lado a lado como num favo de mel, cada uma com a saída quase entupida. Onde um dente aperta, o veneno sai num jato';

function Pouch(alveolus: Alveolus) {
  const { x, y, top, pressed } = alveolus;
  const shapes = alveolusShapes(alveolus);
  return (
    <>
      <path className={styles.alveolus} d={shapes.pouch} />
      <path className={styles.venom} d={shapes.venom} />
      <path className={styles.outlet} d={shapes.exit} />
      {pressed ? (
        <path className={styles.jet} d={shapes.jet} />
      ) : (
        <>
          <rect
            className={styles.plug}
            x={round1(x - 5)}
            y={round1(y + 3)}
            width="4.2"
            height={round1(top - y - 3)}
          />
          <rect
            className={styles.plug}
            x={round1(x + 0.8)}
            y={round1(y + 3)}
            width="4.2"
            height={round1(top - y - 3)}
          />
        </>
      )}
    </>
  );
}

/** A cut through the venom gland behind a toad's eye. */
export function PoisonGland() {
  const skin = skinPoints();
  return (
    <Drawing width={360} height={200} label={LABEL} group="sapo">
      <path className={styles.glandBody} d={`M6 172L${skin}L354 172Z`} />
      {alveoli().map((alveolus) => (
        <Pouch key={alveolus.x} {...alveolus} />
      ))}
      <path className={styles.glandSkin} d={`M${skin}`} />
      <path
        className={styles.tooth}
        d={`M253 0h36l-9 ${round1(skinHeight(271) - 22)}q-9 ${round1(26)} -18 0z`}
      />
      <path
        className={styles.guide}
        d={`M103 24V${round1(skinHeight(103) + 12)}M52 148v24M256 178v-22`}
      />
      <text x={103} y={16} textAnchor="middle">
        saída quase entupida
      </text>
      <text x={52} y={188} textAnchor="middle">
        veneno
      </text>
      <text x={256} y={188} textAnchor="middle">
        apertou, espirrou
      </text>
      <text x={294} y={14}>
        dente
      </text>
    </Drawing>
  );
}
