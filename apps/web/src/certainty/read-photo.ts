// pesosDoLugar() and interpretar() of foto.js. The boundary made by P1: P2 owns it.

import type { Place } from '@/lib/place';
import type { Situation } from '@/region/situations';
import type { PhotoLook } from '@/storage/types.ts';
import { type Chance, type Ranking, toChance } from './chance';

export type PhotoReading = {
  tipo: 'anuro' | 'girino' | 'ovos' | 'outro';
  parece?: string;
  lista: ({ sci: string; situacao: Situation | null } & Chance)[];
  bruto: Ranking;
  genero?: { nome: string; irmas: number } & Chance;
  duvidaBicho?: string | null;
};

export async function readPhotoLook(
  look: PhotoLook,
  _place: Place | null,
  _when: number,
  _sure?: boolean,
): Promise<PhotoReading> {
  return {
    tipo: 'anuro',
    lista: look.especies.map(([sci, p]) => ({ sci, situacao: null, ...toChance(p) })),
    bruto: look.especies,
  };
}
