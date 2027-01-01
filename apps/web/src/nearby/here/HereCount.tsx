// The text of #conta in "Aqui" (abrir() of perto.js). Simple version of P1: P2 finishes it.

import type { ReactNode } from 'react';
import type { HereProps } from './types';

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function HereCount({ place, here }: HereProps): ReactNode {
  const expected = here.filter((one) => one.situation === 'esperada').length;
  return (
    <>
      {'Em '}
      <b>{place.nome}</b>
      {`, em ${MONTHS[new Date().getMonth()]}: ${expected} ${
        expected === 1 ? 'espécie esperada' : 'espécies esperadas'
      } e ${here.length - expected} incomuns.`}
    </>
  );
}
