import { Fragment } from 'react';
import type { Group } from '../group-of';
import { Drawing } from './Drawing';
import { round1 } from './drawing-math';
import styles from './figures.module.css';
import { toadBumps, waterDrops } from './skin-shapes';

function ToadSkin() {
  return toadBumps().map(({ x, y, r }) => (
    <Fragment key={`${x} ${y}`}>
      <circle className={styles.bump} cx={round1(x)} cy={round1(y)} r={round1(r)} />
      <path
        className={styles.shine}
        d={`M${round1(x - r * 0.55)} ${round1(y - r * 0.1)}A${round1(r * 0.6)} ${round1(r * 0.6)} 0 0 1 ${round1(x + r * 0.05)} ${round1(y - r * 0.6)}`}
      />
    </Fragment>
  ));
}

function WetSkin({ group }: { group: Group }) {
  return (
    <>
      <path className={styles.water} d="M20 34C32 14 60 6 84 18 62 14 38 24 28 46Z" />
      <path className={styles.water} d="M76 74c8-6 13-14 14-24 4 14-2 26-14 24Z" />
      {waterDrops(group).map(({ x, y, r }) => (
        <circle key={`${x} ${y}`} className={styles.water} cx={x} cy={y} r={r} />
      ))}
      {group === 'ra' && (
        <path
          className={styles.spot}
          d="M58 30c8-4 18 0 17 8s-12 10-18 5-6-10 1-13ZM36 60c5-4 13-1 13 5s-8 9-13 5-4-7 0-10Z"
        />
      )}
    </>
  );
}

/** A magnified circle of the skin of each group. */
export function Skin({ group }: { group: Group }) {
  const clipId = `p-${group}`;
  return (
    <Drawing width={110} height={92} group={group}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="55" cy="46" r="40" />
        </clipPath>
      </defs>
      <circle className={styles.color} cx="55" cy="46" r="40" />
      <g clipPath={`url(#${clipId})`}>
        {group === 'sapo' ? <ToadSkin /> : <WetSkin group={group} />}
      </g>
    </Drawing>
  );
}
