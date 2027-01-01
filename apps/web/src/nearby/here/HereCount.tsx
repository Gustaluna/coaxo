// The text of #conta in "Aqui" (abrir() of perto.js).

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

export function HereCount({ place, here, album }: HereProps): ReactNode {
  const expected = here.filter((one) => one.situation === 'esperada').length;
  const found = here.filter(({ species }) => album.has(species.sci)).length;
  return (
    <>
      {'Em '}
      <b>{place.nome}</b>
      {`, em ${MONTHS[new Date().getMonth()]}: ${expected} ${
        expected === 1 ? 'espécie esperada' : 'espécies esperadas'
      } e ${here.length - expected} incomuns. ${found ? `Você já encontrou ${found}.` : ''}`}
    </>
  );
}
