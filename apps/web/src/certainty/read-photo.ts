// pesosDoLugar() and interpretar() of foto.js: from what the model saw in a photo to the chances,
// counting the place and the time of the photo. The place does not leave the device.

import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import type { Place } from '@/lib/place';
import { loadWorld } from '@/lib/world';
import { placeChances } from '@/model/model-client';
import { type Situation, situationsAt } from '@/region/situations';
import { weekOfYear } from '@/region/week';
import type { PhotoLook } from '@/storage/types.ts';
import {
  type Chance,
  frogThreshold,
  loadRuler,
  photoRanking,
  photoRuler,
  placeWeight,
  type Ranking,
  type Ruler,
  toChance,
} from './chance';

export type PhotoReading = {
  tipo: 'anuro' | 'girino' | 'ovos' | 'outro';
  parece?: string;
  lista: ({ sci: string; situacao: Situation | null } & Chance)[];
  bruto: Ranking;
  genero?: { nome: string; irmas: number } & Chance;
  duvidaBicho?: string | null;
};

// What the model says a photo is, when it is not an adult anuran.
const OTHER_THINGS: Record<string, string> = {
  lagarto: 'um lagarto ou uma lagartixa',
  cobra: 'uma cobra',
  salamandra: 'uma salamandra',
  cecília: 'uma cobra-cega',
  tartaruga: 'uma tartaruga ou um cágado',
  jacaré: 'um jacaré',
  inseto: 'um inseto',
  aranha: 'uma aranha',
  caramujo: 'um caramujo',
  caranguejo: 'um caranguejo',
  ave: 'uma ave',
  mamífero: 'um mamífero',
  planta: 'uma planta',
  fungo: 'um cogumelo',
  minhoca: 'uma minhoca',
  girino: 'um girino',
  ovos: 'uma desova de anuro',
  objeto: 'um objeto ou uma cena sem bicho',
};

type PlaceWeights = {
  weight: (sci: string) => number;
  situation: (sci: string) => Situation | null;
};

/** What is already known of the place and time for each species of the list. */
async function weighPlace(
  names: string[],
  place: Place | null,
  when: number,
  ruler: Ruler,
): Promise<PlaceWeights> {
  if (!place) {
    return { weight: () => 1, situation: () => null };
  }
  const [species, world] = await Promise.all([loadAppSpecies(), loadWorld()]);
  const index = new Map(species.map((one, i) => [one.sci, i]));
  const rows = new Map(world.especies.map((row) => [row[0], row]));
  // semCanto: a species that the app only knows by photo.
  const considered = names.map((sci): AppSpecies & { semCanto?: boolean } => {
    const i = index.get(sci);
    if (i !== undefined) {
      return species[i] as AppSpecies;
    }
    const row = rows.get(sci);
    const card = { sci, pa: row?.[3], intro: row?.[4], semCanto: true };
    return { ...card, fam: '', grupo: '', am: 0, trocado: false };
  });
  const chances = await placeChances({
    lat: place.lat,
    lon: place.lon,
    week: weekOfYear(new Date(when)),
  });
  const known = considered.map((one) => {
    const i = index.get(one.sci);
    return i === undefined ? null : (chances[i] ?? null);
  });
  const situations = await situationsAt(considered, place, known);
  const found = new Map(
    names.map((sci, k) => [sci, { s: situations[k] as Situation, c: known[k] ?? null }]),
  );
  return {
    weight: (sci) => {
      const one = found.get(sci);
      if (!one) {
        return 1;
      }
      // Without a map of the species, living in the country already counts: it is not the same as
      // the map saying that it does not live here.
      const situation = one.s === 'longe' && one.c === null ? 'semMapa' : one.s;
      return placeWeight(situation, one.c, ruler);
    },
    situation: (sci) => found.get(sci)?.s ?? null,
  };
}

/** sure: the person said it is an adult anuran, and the only doubt left is which one. */
export async function readPhotoLook(
  look: PhotoLook,
  place: Place | null,
  when: number,
  sure = false,
): Promise<PhotoReading> {
  const ruler = await loadRuler();
  const seen = sure ? { ...look, anuro: 1, outros: {} } : look;
  const others: Record<string, number> = seen.outros;
  const [likest] = Object.entries(others).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  const young = (others.girino || 0) + (others.ovos || 0);
  if (young > 0.5 && young > seen.anuro) {
    const tipo = (others.girino || 0) >= (others.ovos || 0) ? 'girino' : 'ovos';
    return { tipo, lista: [], bruto: [] };
  }
  const names = seen.especies.map(([sci]) => sci);
  const { weight, situation } = await weighPlace(names, place, when, ruler);
  const bruto = photoRanking(
    { sci: names, p: seen.especies.map(([, p]) => p), anuro: seen.anuro },
    weight,
  );
  const threshold = frogThreshold(ruler);
  if (seen.anuro < threshold) {
    return { tipo: 'outro', parece: OTHER_THINGS[likest] || 'outra coisa', lista: [], bruto };
  }
  const chanceOf = (p: number) => toChance(photoRuler(p, !!place, ruler));
  const lista = bruto.map(([sci, p]) => ({ sci, situacao: situation(sci), ...chanceOf(p) }));
  const genera: Record<string, number> = {};
  for (const [sci, p] of bruto) {
    const genus = sci.split(' ')[0] as string;
    genera[genus] = (genera[genus] || 0) + p;
  }
  const [genus, p] = Object.entries(genera).sort((a, b) => b[1] - a[1])[0] as [string, number];
  return {
    tipo: 'anuro',
    lista,
    bruto,
    genero: {
      nome: genus,
      irmas: bruto.filter(([sci]) => sci.startsWith(`${genus} `)).length,
      ...chanceOf(p),
    },
    duvidaBicho: seen.anuro < (1 + threshold) / 2 ? OTHER_THINGS[likest] : null,
  };
}
