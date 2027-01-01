// "É venenosa?". At the highest level the text goes to the top of the page instead.

import type { Dossier } from '../dossier';
import { Block } from './Block';
import styles from './species-page.module.css';

export const POISON_LEVELS = [
  'Sem perigo conhecido para pessoas',
  'Pode irritar',
  'Tem veneno na pele',
  'Perigosa: não toque',
];

export function Poison({ dossier }: { dossier: Dossier }) {
  const level = dossier.poison?.level ?? 0;
  return (
    <Block title="É venenosa?" keys={dossier.poison?.sources} sources={dossier.sources}>
      <p className={`${styles.level} nivel`} data-nivel={level}>
        {POISON_LEVELS[level]}
      </p>
      {level === 3 ? null : <p>{dossier.poison?.text}</p>}
    </Block>
  );
}
