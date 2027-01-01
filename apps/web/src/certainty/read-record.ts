// juntarTudo() of registro.js. The boundary made by P1: P2 owns it.

import type { Finding, RecordData, RecordPhoto } from '@/storage/types.ts';
import { type Chance, loadRuler, songChance } from './chance';
import { type PhotoReading, readPhotoLook } from './read-photo';

export type RecordReading = {
  cantos: (Finding & { c: Chance; comFoto?: boolean })[];
  fotos: (RecordPhoto & { r: PhotoReading; combina?: 'sim' | 'nao' | null })[];
};

export async function readWholeRecord(record: RecordData): Promise<RecordReading> {
  const ruler = await loadRuler();
  const fotos = (record.fotos ?? []).map(async (photo) => {
    const look = photo.olhar ?? { anuro: 0, outros: {}, especies: [] };
    const r = await readPhotoLook(look, record.lugar, record.quando, photo.sim);
    return { ...photo, r };
  });
  return {
    cantos: record.achados.map((finding) => ({ ...finding, c: songChance(finding, ruler) })),
    fotos: await Promise.all(fotos),
  };
}
