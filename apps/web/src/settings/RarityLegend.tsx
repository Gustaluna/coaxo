// legendaBolinhas of app.js: what the two dots beside a species mean.

import type { ReactNode } from 'react';
import controls from '@/styles/controls.module.css';
import styles from './RarityLegend.module.css';

export function RarityLegend(): ReactNode {
  return (
    <p className={`${styles.legend} legenda-bolinhas`}>
      <span className={`${controls.dot} ${controls.orange} bolinha laranja`} />
      {' incomum neste lugar e nesta época'}
      <br />
      <span className={`${controls.dot} ${controls.red} bolinha vermelha`} />
      {' rara aqui ou fora da área: confirme com cuidado'}
    </p>
  );
}
