// "Situação na natureza": the category of the Red List.

import type { Dossier } from '../dossier';
import { Block } from './Block';

const CATEGORIES: Record<string, string> = {
  LC: 'Pouco preocupante',
  NT: 'Quase ameaçada',
  VU: 'Vulnerável',
  EN: 'Em perigo',
  CR: 'Criticamente em perigo',
  DD: 'Dados insuficientes',
  EW: 'Extinta na natureza',
  EX: 'Extinta',
};

export const STATUS_KEYS = ['amphibiaweb'];

export function Status({ dossier }: { dossier: Dossier }) {
  return (
    <Block title="Situação na natureza" keys={STATUS_KEYS} sources={dossier.sources}>
      {dossier.iucn ? (
        <p>
          <b>{CATEGORIES[dossier.iucn]}</b> na Lista Vermelha, que mede o risco de extinção.
        </p>
      ) : (
        <p>Ainda sem avaliação de risco de extinção na cópia que usei.</p>
      )}
    </Block>
  );
}
