// The entries of "Ensinar um canto" and "O que eu ensinei". E12 writes them; until then they close
// the sheet, which would hide the message, and warn.

import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import type { Place } from '@/lib/place';
import { closeSheet, toast } from '@/listening/bridge';

/** A sound already in hand, and where it was recorded. rate: its samples per second. */
export type TeachingSound = {
  sound: Int16Array | Float32Array;
  rate: number;
  place: Place | null;
};

function notYet(): void {
  closeSheet();
  toast(NOT_MIGRATED_MESSAGE);
}

/** sci: the species already known; sound: skips asking for one. */
export function openTeaching(_sci?: string | null, _sound?: TeachingSound): void {
  notYet();
}

export function openTaughtList(): void {
  notYet();
}
