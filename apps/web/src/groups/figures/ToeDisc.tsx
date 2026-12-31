import { Fragment, type ReactNode } from 'react';
import { Drawing } from './Drawing';
import styles from './figures.module.css';
import { honeycomb, pegs } from './toe-disc-shapes';

const LABEL =
  'Três aumentos da sola de um disco. Primeiro, a ponta do dedo. Depois, as células de seis lados, separadas por canais com muco. Por último, os pinos que cobrem cada célula';

type LensProps = { id: string; x: number; y: number; r: number; children: ReactNode };

/** One magnifying circle: its fill, what is seen inside, clipped, and its ring. */
function lens({ id, x, y, r, children }: LensProps) {
  return (
    <>
      <clipPath id={id}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      <circle className={styles.lens} cx={x} cy={y} r={r} />
      <g clipPath={`url(#${id})`}>{children}</g>
      <circle className={styles.lensRing} cx={x} cy={y} r={r} />
    </>
  );
}

function cells(className: string | undefined, outlines: string[]) {
  return outlines.map((d) => <path key={d} className={className} d={d} />);
}

/** The sole of a tree frog's toe disc, magnified three times. */
export function ToeDisc() {
  return (
    <Drawing width={360} height={214} label={LABEL} group="perereca">
      <path
        className={styles.connector}
        d="M71 62 180 16M71 74 180 132M193 70 300 19M193 80 300 129"
      />
      {lens({
        id: 'd-1',
        x: 60,
        y: 74,
        r: 54,
        children: (
          <>
            <path
              className={styles.color}
              d="M48 140C50 118 50 108 52 98 34 94 24 82 24 66 24 46 40 32 60 32S96 46 96 66C96 82 86 94 68 98 70 108 70 118 72 140"
            />
            <path className={styles.line} d="M31 70C31 52 44 40 60 40S89 52 89 70" />
            {cells(styles.miniHex, honeycomb(60, 64, 17, 3.4, 1))}
            <rect className={styles.lensTarget} x="59" y="60" width="16" height="16" />
          </>
        ),
      })}
      {lens({
        id: 'd-2',
        x: 180,
        y: 74,
        r: 58,
        children: (
          <>
            <rect className={styles.mucus} x="118" y="12" width="124" height="124" />
            {cells(styles.cell, honeycomb(180, 74, 60, 15, 4))}
            <rect className={styles.lensTarget} x="183" y="69" width="13" height="13" />
          </>
        ),
      })}
      {lens({
        id: 'd-3',
        x: 300,
        y: 74,
        r: 55,
        children: (
          <>
            <rect className={styles.cell} x="240" y="14" width="120" height="120" />
            {pegs().map(({ x, y }) => (
              <Fragment key={`${x} ${y}`}>
                <circle className={styles.peg} cx={x} cy={y} r="6.3" />
                <circle className={styles.dimple} cx={x} cy={y} r="1.7" />
              </Fragment>
            ))}
          </>
        ),
      })}
      <text x={60} y={158} textAnchor="middle">
        a sola do disco
      </text>
      <text x={180} y={158} textAnchor="middle">
        as células
      </text>
      <text x={300} y={158} textAnchor="middle">
        os pinos
      </text>
      <path
        className={styles.scaleLine}
        d="M165 170h30M165 166v8M195 166v8M292.5 170h15.5M292.5 166v8M308 166v8"
      />
      <text x={180} y={190} className={styles.measure} textAnchor="middle">
        0,01 mm
      </text>
      <text x={300} y={190} className={styles.measure} textAnchor="middle">
        0,0003 mm
      </text>
      <text x={180} y={206} className={styles.measure} textAnchor="middle">
        nos canais, o muco
      </text>
    </Drawing>
  );
}
