// The words of registro.js: time, date, place and the names of a record.

import type { PhotoReading } from '@/certainty/read-photo';
import type { RecordData, StoredRecord } from '@/storage/types.ts';

export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function dateText(when: number): string {
  return new Date(when).toLocaleString('pt-BR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** onde(): where the record was made, or the name of its file. */
export function placeText(record: RecordData): string {
  return record.origem === 'exemplo'
    ? 'exemplo gravado na Guiana Francesa'
    : record.titulo || record.lugar?.nome || '';
}

/** minha(): made by the person of this device, and not a check, so it may go to the album. */
export function isOwn(record: RecordData): boolean {
  return ['microfone', 'arquivo', 'foto'].includes(record.origem) && !record.conferir;
}

/** The line under the names, in the list. */
export function listSubtitle(record: StoredRecord): string {
  const { duracao, fotos } = record;
  const photo = fotos?.length ? (duracao ? ', com foto' : ', foto') : '';
  return `${dateText(record.quando)}${duracao ? `, ${clock(duracao)}` : ''}${photo}`;
}

/** The species a record names, in the list. */
export function listedSpecies(record: StoredRecord): string[] {
  const heard = (record.achados ?? []).map((finding) => finding.sci);
  return [...new Set([...heard, ...(record.resumo ? [record.resumo] : [])])];
}

/** What the list says of a record with no species. */
export function namelessText(record: StoredRecord): string {
  if (record.origem === 'foto') {
    return record.parece || 'Foto sem nome certo';
  }
  return record.anuro || record.duvida?.length
    ? 'Anuro sem nome certo'
    : 'Nenhum anuro reconhecido';
}

/** BARULHO of app.js. */
export const NOISE: Record<string, string> = {
  voz: 'Tem gente falando ou música tocando, e isso atrapalha.',
  música: 'Tem gente falando ou música tocando, e isso atrapalha.',
  chuva: 'A chuva está cobrindo os cantos.',
  vento: 'O vento está batendo no microfone. Proteja o celular.',
  motor: 'Tem barulho de motor, e isso atrapalha.',
  'água corrente': 'O barulho da água está cobrindo os cantos.',
};

/** The words before the quiet answer, when noise was heard and when there is no place. */
export function quietText(record: RecordData): string {
  const noise = record.barulho ? NOISE[record.barulho] : undefined;
  const hint =
    record.lugar || record.origem === 'exemplo' ? '' : ' Escolher o seu lugar também ajuda.';
  return `${noise ? `${noise} ` : ''}Pode ser que não havia nenhum canto, que o som estava longe ou que é uma espécie que o app ainda não conhece.${hint}`;
}

const PHOTO_ONLY = { girino: 'Um girino', ovos: 'Uma desova' } as const;

/** The title of a record that is only a photo, when no species can be named. */
export function namelessPhotoTitle(reading: PhotoReading | undefined): string {
  if (reading?.lista[0]) {
    return 'Anuro, mas qual?';
  }
  const kind = reading?.tipo;
  return kind === 'girino' || kind === 'ovos' ? PHOTO_ONLY[kind] : 'Não parece um anuro';
}
