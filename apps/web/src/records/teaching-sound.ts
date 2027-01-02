// What "Ensinar com esta gravação" hands to the teaching, as abrir() of registro.js does.

import type { RecordData } from '@/storage/types.ts';
import type { TeachingSound } from '@/teaching/open-teaching';
import { WAV_HEADER } from './use-song';
import { verdictOf } from './verdict';

const DEFAULT_RATE = 32000;

/** The species of a check that did not fail, and the samples of the record. */
export async function teachingOf(
  record: RecordData,
  wav: Blob,
): Promise<[sci: string | null, sound: TeachingSound]> {
  const verdict = verdictOf(record);
  const sci = verdict && verdict.bate !== 'nao' ? verdict.sci || verdict.qual : null;
  const bytes = await wav.slice(WAV_HEADER).arrayBuffer();
  return [
    sci,
    {
      sound: new Int16Array(bytes),
      rate: record.taxa ?? DEFAULT_RATE,
      // The place of a file is not where it was recorded.
      place: record.origem === 'microfone' ? record.lugar : null,
    },
  ];
}
