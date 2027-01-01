// tamanhos() and escala() of pagina.js, without the HTML.

import { groupOf } from '@/groups/group-of';
import type { Dossier } from '../dossier';
import { formatNumber, formatRange, MM } from './format';

const MODEL_NAMES = {
  sapo: 'um sapo qualquer',
  ra: 'uma rã qualquer',
  perereca: 'uma perereca qualquer',
};

export type Measure = { mm: number; sings?: boolean; name: string; text: string };

const middle = ([from, to]: [number, number]) => (from + to) / 2;

/** What the size block shows. measures is empty when there is no trustworthy measure. */
export function sizes({ facts, grupo }: Pick<Dossier, 'facts' | 'grupo'>) {
  const { macho, femea, tam } = facts;
  const sources: (string | undefined)[] = [];
  if (macho || femea) {
    sources.push(facts.fonte_sexo);
  }
  if (tam) {
    sources.push(facts.fonte_tam || 'amphibio');
  }
  const measures: Measure[] = [];
  if (macho) {
    measures.push({ mm: middle(macho), sings: true, name: 'Macho', text: formatRange(macho, MM) });
  }
  if (femea) {
    measures.push({ mm: middle(femea), name: 'Fêmea', text: formatRange(femea, MM) });
  }
  if (!measures.length && tam) {
    measures.push({ mm: tam, name: 'Maior medida', text: formatNumber(tam) + MM });
  }
  const group = groupOf(grupo || '');
  const larger =
    (macho || femea) && tam && tam > Math.max(macho?.[1] || 0, femea?.[1] || 0) * 1.08
      ? `A maior medida que encontrei para a espécie é ${formatNumber(tam)}${MM}.`
      : '';
  return {
    group,
    measures,
    sources,
    larger,
    model: MODEL_NAMES[group],
    label: `${measures.map((m) => `${m.name}: ${m.text}`).join('; ')}, com uma régua e uma moeda de 1 real`,
  };
}
