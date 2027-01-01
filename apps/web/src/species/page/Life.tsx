// "Vida e filhotes": only when something is known.

import type { Dossier } from '../dossier';
import { Block } from './Block';
import type { Paragraph } from './facts';

export function Life({ paragraph, dossier }: { paragraph: Paragraph | null; dossier: Dossier }) {
  if (!paragraph) {
    return null;
  }
  return (
    <Block title="Vida e filhotes" keys={paragraph.sources} sources={dossier.sources}>
      <p>{paragraph.text}</p>
    </Block>
  );
}
