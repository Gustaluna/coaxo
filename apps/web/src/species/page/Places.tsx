// lugares() of pagina.js: the text of "Onde ocorre", between the legend and the source of the map.

import controls from '@/styles/controls.module.css';

import type { Dossier } from '../dossier';
import { joinList } from './format';

// Values of the current app: above them the states are summed up and the countries are folded.
const MANY_STATES = 24;
const MANY_COUNTRIES = 10;

export function Places({ dossier }: { dossier: Dossier }) {
  const { facts, countries, introduced, countryName } = dossier;
  const names = countries.map((code) => countryName(code)).sort((a, b) => a.localeCompare(b, 'pt'));
  const states =
    (facts.uf?.length ?? 0) > MANY_STATES ? 'quase todos os estados' : joinList(facts.uf || []);
  const seen = facts.ufa?.length ? (
    <p>
      {`Levantamentos na Mata Atlântica encontraram a espécie em ${joinList(facts.ufa)}. Ela pode viver em outros estados.`}
    </p>
  ) : null;
  const taken = introduced.length ? (
    <p>{`Levada por pessoas para: ${joinList(introduced.map((code) => countryName(code)))}.`}</p>
  ) : null;
  if (countries.join() === 'BR') {
    return (
      <>
        <p>{`Só existe no Brasil${states ? `: ${states}` : ''}.`}</p>
        {seen}
        {taken}
      </>
    );
  }
  if (!names.length && !states && !seen && !taken) {
    return <p>Não achei a lista de países desta espécie.</p>;
  }
  const list = `${joinList(names)}.`;
  return (
    <>
      {names.length > 0 &&
        (names.length <= MANY_COUNTRIES ? (
          <p>{list}</p>
        ) : (
          <details>
            <summary className={controls.summary}>{`Registrada em ${names.length} países`}</summary>
            <p>{list}</p>
          </details>
        ))}
      {states && <p>{`No Brasil: ${states}.`}</p>}
      {seen}
      {taken}
    </>
  );
}
