import type { ReactNode } from 'react';
import styles from './home.module.css';

/** The night forest around the frog button. albumCount lights one pair of eyes per species. */
export function Forest({ children }: { albumCount: number; children: ReactNode }) {
  // First version, made by P1: P3 draws the forest.
  return (
    <div className={`${styles.forest} mata`} id="mata">
      {children}
    </div>
  );
}
