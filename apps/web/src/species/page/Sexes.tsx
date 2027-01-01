// "Macho e fêmea".

import type { Dossier } from '../dossier';
import { Block } from './Block';
import type { Paragraph } from './facts';

export function Sexes({ paragraph, dossier }: { paragraph: Paragraph; dossier: Dossier }) {
  return (
    <Block title="Macho e fêmea" keys={paragraph.sources} sources={dossier.sources}>
      <p>{paragraph.text}</p>
    </Block>
  );
}
