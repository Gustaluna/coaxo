// What abrirPagina() of pagina.js says about how much to trust a song and how it was learned.

import { type AppSpecies, isInTesting } from '@/lib/app-species';
import { formatNumber } from './format';

/** What changes the trust in the app stays in sight. The first that applies wins. */
export function songNotice(species: AppSpecies | null, byPhoto: boolean): string {
  if (!species) {
    return `O app ainda não reconhece o canto desta espécie${byPhoto ? ', mas a reconhece por foto' : ''}.`;
  }
  const taught = species.ensinada;
  if (taught?.uma) {
    return 'Aprendida com uma gravação só, sem como testar: pelo canto, o app nunca passa de “talvez” nesta espécie. Compare com o canto conferido antes de confiar.';
  }
  if (species.trocado && !taught) {
    return 'Há gravações abertas desta espécie com o nome trocado, e o app pode ter aprendido com elas. Por isso, pelo canto, ele nunca passa de “talvez” aqui: compare com o canto conferido antes de confiar.';
  }
  return isInTesting(species)
    ? 'O canto desta espécie está em teste: compare com o canto conferido antes de confiar.'
    : '';
}

/** The paragraph of "Como o app aprendeu este canto". */
export function learnedText(species: AppSpecies): string {
  const taught = species.ensinada;
  let samples: string;
  if (taught) {
    const count = taught.gravacoes || taught.am;
    const before = taught.antes
      ? `${formatNumber(taught.antes)} ${taught.antes === 1 ? 'amostra' : 'amostras'} de treino e mais `
      : '';
    const checked = count === 1 ? 'conferida' : 'conferidas uma a uma';
    const nights =
      taught.gravacoes > taught.noites
        ? `, de ${formatNumber(taught.noites)} noites ou pessoas`
        : '';
    samples = `${before}${formatNumber(count)} ${count === 1 ? 'gravação' : 'gravações'} ${taught.aqui ? 'que você ensinou' : checked}${nights}`;
  } else {
    samples = `${formatNumber(species.am || 0)} ${species.am === 1 ? 'amostra' : 'amostras'} de treino`;
  }
  const test = taught?.teste
    ? ` No teste com gravações que ele não tinha ouvido, acertou ${taught.teste.acertou} de ${taught.teste.de}.`
    : '';
  const sameSpot =
    isInTesting(species) && taught && taught.noites >= 10 && !taught.aqui
      ? ' Vêm quase todas do mesmo lugar, por isso ela continua em teste.'
      : '';
  return `O app aprendeu este canto com ${samples}.${test}${sameSpot}`;
}
