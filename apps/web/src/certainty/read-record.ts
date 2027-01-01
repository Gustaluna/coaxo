// juntarTudo() of registro.js: everything a record says. The song and the photo help each other.

import { loadAppSpecies } from '@/lib/app-species';
import type { Finding, RecordData, RecordPhoto } from '@/storage/types.ts';
import {
  type Chance,
  confirmSong,
  crossPhoto,
  loadRuler,
  photoRuler,
  type Ranking,
  songChance,
  toChance,
} from './chance';
import { type PhotoReading, readPhotoLook } from './read-photo';

export type RecordReading = {
  cantos: (Finding & { c: Chance; comFoto?: boolean })[];
  fotos: (RecordPhoto & { r: PhotoReading; combina?: 'sim' | 'nao' | null })[];
};

/**
 * Leaves out the findings of species the app does not know by song, and the photos that were not
 * looked at yet. The record given is not changed.
 */
export async function readWholeRecord(record: RecordData): Promise<RecordReading> {
  const [ruler, species] = await Promise.all([loadRuler(), loadAppSpecies()]);
  const known = new Set(species.map((one) => one.sci));
  const cantos: RecordReading['cantos'] = record.achados
    .filter((finding) => known.has(finding.sci))
    .map((finding) => ({ ...finding, c: songChance(finding, ruler) }));
  // The chances of the song alone, kept before the photos change them.
  const alone: Ranking = cantos.map((one) => [one.sci, one.c.p]);
  const fotos: RecordReading['fotos'] = [];
  for (const photo of record.fotos ?? []) {
    if (photo.olhar) {
      const r = await readPhotoLook(photo.olhar, record.lugar, record.quando, photo.sim);
      fotos.push({ ...photo, r });
    }
  }
  for (const photo of fotos) {
    if (photo.r.tipo !== 'anuro' || !cantos.length) {
      continue;
    }
    const situations = new Map(photo.r.lista.map((one) => [one.sci, one.situacao]));
    photo.r.lista = crossPhoto(photo.r.bruto, alone, ruler).map(([sci, p]) => ({
      sci,
      situacao: situations.get(sci) ?? null,
      ...toChance(photoRuler(p, !!record.lugar, ruler)),
    }));
    const first = photo.r.lista[0]?.sci;
    const singing = cantos.some((one) => one.sci === first);
    photo.combina = singing ? 'sim' : cantos.some((one) => one.c.grau >= 3) ? 'nao' : null;
    const confirmed = confirmSong(photo.r.bruto, alone, ruler);
    for (const one of cantos) {
      const p = confirmed.get(one.sci) as number;
      if (p > one.c.p + 0.01) {
        one.c = toChance(Math.max(p, one.c.p));
        one.comFoto = p > 0.5 && one.sci === first;
      }
    }
  }
  return { cantos: cantos.sort((a, b) => b.c.p - a.c.p), fotos };
}
