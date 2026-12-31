import type { ReactNode } from 'react';
import type { Group } from '../group-of';
import { Drawing } from './Drawing';
import styles from './figures.module.css';

const SHAPES: Record<Group, ReactNode> = {
  sapo: (
    <>
      <path
        className={styles.color}
        d="M35 100C34 78 36 60 38 46 40 28 46 20 55 20S70 28 72 46C74 60 76 78 75 100"
      />
      <path className={styles.line} d="M43 74q12 7 24 0M44 52q11 6 22 0" />
      <circle className={styles.line} cx="55" cy="34" r="4.5" />
    </>
  ),
  ra: (
    <>
      <path
        className={styles.color}
        d="M42 100C43 78 40 72 43 62 46 50 46 34 50 18 52 9 58 9 60 18 64 34 64 50 67 62 70 72 67 78 68 100"
      />
      <path className={styles.line} d="M46 66q9 5 18 0M49 38q6 3 12 0" />
    </>
  ),
  perereca: (
    <>
      <path
        className={styles.color}
        d="M45 100C46 82 43 76 46 67L49 52C34 49 28 40 28 30 28 15 40 6 55 6S82 15 82 30C82 40 76 49 61 52L64 67C67 76 64 82 65 100"
      />
      <path className={styles.line} d="M34 32C34 20 43 12 55 12S76 20 76 32M49 72q6 4 12 0" />
      <path
        className={`${styles.line} ${styles.faint}`}
        d="M45 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM53 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM61 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM49 33l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM57 33l4-2.4 4 2.4v4.6l-4 2.4-4-2.4z"
      />
    </>
  ),
};

/** The tip of one finger of each group. */
export function Fingertip({ group }: { group: Group }) {
  return (
    <Drawing width={110} height={100} group={group}>
      {SHAPES[group]}
    </Drawing>
  );
}
