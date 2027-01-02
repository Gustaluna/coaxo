// The end of guardar() for a check. The sound is of other people: nothing of it is stored, so
// this folder never imports the writing of the database.

import { loadAppSpecies } from '@/lib/app-species';
import { showRecord } from '@/listening/bridge';
import { describeRecording } from '@/listening/save-recording';
import type { Finish } from '@/listening/session';
import { keepLoose } from '@/records/loose-records';
import { judge, type Said } from './judge';

/** The Finish of a check: describes, judges, keeps in memory and opens. Never stores. */
export function finishCheck(said: Said): Finish {
  return async (ended) => {
    const [{ record, wav }, species] = await Promise.all([
      describeRecording(ended),
      loadAppSpecies(),
    ]);
    const conferir = judge(said, ended.decider, species);
    const id = `solta${Date.now()}`;
    keepLoose({ record: { ...record, conferir, id }, sound: wav });
    showRecord(id);
  };
}
