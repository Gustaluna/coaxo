'use client';

import { createContext, useContext } from 'react';
import { RichText } from '@/lib/RichText';
import styles from './groups.module.css';
import type { References } from './page-data';

type Citations = {
  numbers: Map<string, number>;
  references: References;
  onSource(key: string): void;
};

export const CitationsContext = createContext<Citations | null>(null);

/** A text of the page with the number of each source it cites. */
export function Cited({ text }: { text: string }) {
  const citations = useContext(CitationsContext);
  return (
    <RichText
      text={text}
      renderKey={(key) => {
        const reference = citations?.references[key];
        if (!reference) {
          return null;
        }
        const number = citations.numbers.get(key);
        return (
          <button
            type="button"
            className={`${styles.cite} cita`}
            data-ref={key}
            aria-label={`Fonte ${number}: ${reference.curta}`}
            onClick={() => citations.onSource(key)}
          >
            {number}
          </button>
        );
      }}
    />
  );
}

/**
 * The text of a reference. The file writes "&" as in HTML. What follows goes in the same text
 * node, as in the current app: a separate one shifts the letters by a fraction of a pixel.
 */
export function ReferenceText({
  reference,
  after = '',
}: {
  reference: References[string];
  after?: string;
}) {
  return <RichText text={`${reference.texto.replaceAll('&amp;', '&')}${after}`} />;
}
