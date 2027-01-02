// The entry of "Conferir um nome". E11 writes it; until then it closes the sheet, which would hide
// the message, and warns.

import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { closeSheet, toast } from '@/listening/bridge';

/** sci: straight to that species ("Só conferir o nome"). */
export function openNameCheck(_sci?: string): void {
  closeSheet();
  toast(NOT_MIGRATED_MESSAGE);
}
