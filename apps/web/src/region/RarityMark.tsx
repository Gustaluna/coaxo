// raro() of app.js and the same mark of the cards of perto.js (RARIDADE of juntar.js).

import type { ReactNode } from 'react';
import controls from '@/styles/controls.module.css';
import styles from './RarityMark.module.css';
import type { Situation } from './situations';

const RARITY = {
  rara: { dot: `${controls.orange} bolinha laranja`, text: 'incomum aqui' },
  longe: { dot: `${controls.red} bolinha vermelha`, text: 'rara aqui' },
  fora: { dot: `${controls.red} bolinha vermelha`, text: 'fora da área conhecida' },
};

/** The dot and the words of a species that is not expected; nothing for the expected ones. */
export function RarityMark({
  situation,
  as: Tag = 'em',
}: {
  situation: Situation | null;
  as?: 'em' | 'span';
}): ReactNode {
  if (!situation || situation === 'esperada') {
    return null;
  }
  const { dot, text } = RARITY[situation];
  return (
    <Tag className={`${styles.mark} raro`}>
      <span className={`${controls.dot} ${dot}`} />
      {text}
    </Tag>
  );
}
