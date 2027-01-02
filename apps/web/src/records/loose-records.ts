// soltas of registro.js: the last 3 records, saved or not. One that did not fit on the device lives
// only here, and is opened from here.

import type { Photo, RecordData } from '@/storage/types.ts';

const KEPT = 3;

export type OpenRecord = {
  record: RecordData & { id: number | string };
  sound: Blob | null;
  /** E9: the photos of a record that never reached the device. */
  photos?: Map<string, Photo>;
};

const loose = new Map<number | string, OpenRecord>();

export function keepLoose(one: OpenRecord): void {
  loose.set(one.record.id, one);
  if (loose.size > KEPT) {
    loose.delete(loose.keys().next().value as number | string);
  }
}

export function readLoose(id: number | string): OpenRecord | undefined {
  return loose.get(id);
}
