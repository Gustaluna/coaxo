import { Fragment } from 'react';
import { Drawing } from './Drawing';
import { round1 } from './drawing-math';
import styles from './figures.module.css';
import { foamNest } from './foam-shapes';

const LABEL = 'Um ninho de espuma boiando na água, com os ovos no meio e os girinos embaixo';

function tadpole(x: number, y: number, degrees: number) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${degrees})`}>
      <ellipse className={styles.tadpole} rx="6" ry="4" />
      <path className={styles.tail} d="M5 0q7-5 13 0t10 0" />
    </g>
  );
}

/** A foam nest floating on the pond, with the eggs in the middle and tadpoles below. */
export function FoamNest() {
  const { bubbles, eggs } = foamNest();
  return (
    <Drawing width={360} height={168} label={LABEL} group="ra">
      <path className={styles.pond} d="M0 108H360V168H0Z" />
      {bubbles.map(({ x, y, r }) => (
        <circle
          key={`${x} ${y}`}
          className={styles.bubble}
          cx={round1(x)}
          cy={round1(y)}
          r={round1(r)}
        />
      ))}
      {eggs.map(({ x, y }) => (
        <Fragment key={`${x} ${y}`}>
          <circle className={styles.jelly} cx={round1(x)} cy={round1(y)} r="5" />
          <circle className={styles.egg} cx={round1(x)} cy={round1(y)} r="2.3" />
        </Fragment>
      ))}
      <path className={styles.waterLine} d="M0 108H66M294 108H360" />
      {tadpole(130, 138, 172)}
      {tadpole(196, 146, 8)}
      {tadpole(246, 134, 160)}
      <path className={styles.guide} d="M50 34 134 78M268 28 226 56" />
      <text x={20} y={30}>
        ovos
      </text>
      <text x={272} y={26}>
        espuma
      </text>
      <text x={286} y={152}>
        girinos
      </text>
    </Drawing>
  );
}
