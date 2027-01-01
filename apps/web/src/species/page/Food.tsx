// "O que come".

import type { Dossier } from '../dossier';
import { Block } from './Block';
import type { Paragraph } from './facts';

export function Food({ paragraph, dossier }: { paragraph: Paragraph; dossier: Dossier }) {
  return (
    <Block title="O que come" keys={paragraph.sources} sources={dossier.sources}>
      <p>{paragraph.text}</p>
    </Block>
  );
}
