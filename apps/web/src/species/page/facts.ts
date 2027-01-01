// sexos(), comida() and vida() of pagina.js: one paragraph each, and the keys of its sources.

import type { Dossier } from '../dossier';
import { formatNumber, formatRange, joinList, MM } from './format';

export type Paragraph = { text: string; sources: (string | undefined)[] };

const middle = ([from, to]: [number, number]) => (from + to) / 2;

export function sexText({ facts, sexes }: Pick<Dossier, 'facts' | 'sexes'>): Paragraph {
  const { macho, femea, n_sexo: counts } = facts;
  const sources: (string | undefined)[] = [];
  const sentences: string[] = [];
  if (macho && femea) {
    const ratio = middle(femea) / middle(macho);
    sources.push(facts.fonte_sexo);
    const average = ['vagi', 'stevaux'].includes(facts.fonte_sexo as string) ? ' em média' : '';
    const male = formatRange(macho, MM);
    const female = formatRange(femea, MM);
    if (ratio > 1.05) {
      sentences.push(`A fêmea é maior, com ${female}${average}. O macho tem ${male}.`);
    } else if (ratio < 0.95) {
      sentences.push(
        `O macho é maior, com ${male}${average}. A fêmea tem ${female}. Isso é raro entre os anuros.`,
      );
    } else {
      sentences.push('Macho e fêmea têm quase o mesmo tamanho.');
    }
    if (counts) {
      const [males, females] = counts;
      sentences.push(
        `Média de ${males} ${males === 1 ? 'macho' : 'machos'} e ${females} ${females === 1 ? 'fêmea' : 'fêmeas'}.`,
      );
    }
  }
  if (sexes && (sexes.from !== '*' || !(macho && femea))) {
    sentences.push(sexes.text);
    sources.push(...sexes.sources);
  }
  sentences.push('Quem canta para chamar parceiros é quase sempre o macho.');
  return { text: sentences.join(' '), sources };
}

const PREY: Record<string, string> = {
  a: 'artrópodes (como insetos e aranhas)',
  v: 'vertebrados pequenos',
  p: 'plantas',
};

export function foodText({ facts, food }: Pick<Dossier, 'facts' | 'food'>): Paragraph {
  const sources: (string | undefined)[] = [];
  const sentences: string[] = [];
  if (food) {
    sentences.push(food.text);
    sources.push(...food.sources);
  }
  if (facts.come && !food?.from.startsWith('s:')) {
    const eaten = joinList([...facts.come].map((code) => PREY[code] as string));
    sentences.push(`Já registrado para esta espécie: ${eaten}.`);
    sources.push('amphibio');
  }
  return { text: sentences.join(' '), sources };
}

const HABITAT: Record<string, string> = {
  t: 'no chão',
  r: 'em árvores e arbustos',
  a: 'na água',
  f: 'enterrada',
};
const ACTIVE: Record<string, string> = {
  d: 'de dia',
  n: 'à noite',
  c: 'no começo e no fim do dia',
};
const BIRTH: Record<string, string> = {
  g: 'Dos ovos saem girinos.',
  d: 'Não tem girino solto na água: o filhote sai do ovo já formado.',
  v: 'A fêmea dá à luz filhotes, sem pôr ovos.',
};

const pick = (codes: string, words: Record<string, string>) =>
  [...codes].map((code) => words[code]).filter((word): word is string => !!word);

/** Null: nothing is known, and the block does not show. */
export function lifeText({ facts }: Pick<Dossier, 'facts'>): Paragraph | null {
  const { onde, hora, nasce, ovos, vida } = facts;
  const sentences: string[] = [];
  if (onde) {
    sentences.push(`Vive ${joinList(pick(onde, HABITAT))}.`);
  }
  if (hora) {
    sentences.push(`Ativa ${joinList(pick(hora, ACTIVE))}.`);
  }
  if (nasce) {
    sentences.push(pick(nasce, BIRTH).join(' '));
  }
  if (ovos) {
    const amount =
      ovos[0] === ovos[1] ? `cerca de ${formatNumber(ovos[0])}` : `de ${formatRange(ovos)}`;
    sentences.push(`Põe ${amount} ovos por vez.`);
  }
  if (vida) {
    sentences.push(`Já se registrou uma com ${formatNumber(vida)} ${vida === 1 ? 'ano' : 'anos'}.`);
  }
  return sentences.length ? { text: sentences.join(' '), sources: ['amphibio'] } : null;
}
