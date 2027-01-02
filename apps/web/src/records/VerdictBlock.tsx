// The frame .veredito of abrir(), between the title and the photos.

import type { ReactNode } from 'react';
import type { AppSpecies } from '@/lib/app-species';
import styles from '@/name-check/name-check.module.css';
import controls from '@/styles/controls.module.css';
import type { OpenRecord } from './loose-records';
import { verdictOf } from './verdict';

export function VerdictBlock({
  record,
  species,
}: {
  record: OpenRecord['record'];
  species: Map<string, AppSpecies>;
}): ReactNode {
  const verdict = verdictOf(record);
  if (!verdict) {
    return null;
  }
  const { bate, texto, motivo, qual, outra } = verdict;

  // Each stretch of plain words is one text, as in the current app: split, the letters are drawn
  // a little differently. Only the <i> of a species with no common name breaks it.
  const sentences: ReactNode[] = [];
  let words = motivo;
  const add = (before: string, sci: string) => {
    const common = species.get(sci)?.pop;
    if (common) {
      words += `${before}${common}.`;
    } else {
      sentences.push(words + before, <i key={before}>{sci}</i>);
      words = '.';
    }
  };
  if (qual) {
    add(' O mais parecido foi ', qual);
  }
  if (outra) {
    add(' O que ele ouviu com mais força foi ', outra);
  }
  sentences.push(words);

  return (
    <div className={`${styles.verdict} veredito`} data-bate={bate}>
      <p className={`${controls.name} nome`}>{`O nome dito: ${texto}`}</p>
      <p>{sentences}</p>
    </div>
  );
}
