import type { ReactNode } from 'react';
import type { Group } from '../group-of';
import { Drawing } from './Drawing';
import styles from './figures.module.css';

function animal(x: number, y: number): ReactNode {
  return (
    <>
      <ellipse className={styles.color} cx={x} cy={y} rx="8" ry="5.5" />
      <circle className={styles.eyeDot} cx={x + 4} cy={y - 4.5} r="1.9" />
    </>
  );
}

const PATHS: Record<Group, ReactNode> = {
  sapo: (
    <>
      <path
        className={styles.hop}
        d="M12 68q9-19 18 0M30 68q9-19 18 0M48 68q9-19 18 0M66 68q9-19 18 0"
      />
      {animal(93, 68)}
    </>
  ),
  ra: (
    <>
      <path className={styles.hop} d="M12 68C30 2 74 0 90 60" />
      {animal(94, 68)}
    </>
  ),
  perereca: (
    <>
      <path className={styles.leaf} d="M96 74C92 52 98 30 92 4 106 20 108 56 101 74Z" />
      <path className={styles.hop} d="M12 68C26 24 58 12 82 32M86 28l1-14" />
      <g transform="rotate(-82 86 34)">{animal(86, 34)}</g>
    </>
  ),
};

/** How each group jumps. */
export function Jump({ group }: { group: Group }) {
  return (
    <Drawing width={110} height={84} group={group}>
      <path className={`${styles.line} ${styles.faint}`} d="M4 74H106" />
      {PATHS[group]}
    </Drawing>
  );
}
