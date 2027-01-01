// legendaBolinhas of app.js: what the two dots beside a species mean.

import type { ReactNode } from 'react';
import styles from './RarityLegend.module.css';

export function RarityLegend(): ReactNode {
  return (
    <p className={`${styles.legend} legenda-bolinhas`}>
      <span className={`${styles.dot} ${styles.orange} bolinha laranja`} />
      {' incomum neste lugar e nesta época'}
      <br />
      <span className={`${styles.dot} ${styles.red} bolinha vermelha`} />
      {' rara aqui ou fora da área: confirme com cuidado'}
    </p>
  );
}
