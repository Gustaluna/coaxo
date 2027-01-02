// What "Conferir um nome" said of a record (ficha.conferir). E11 reads it; until then there is none.

import type { RecordData } from '@/storage/types.ts';

// The field names are those of the record, shared with the current app.
export type Verdict = {
  texto: string;
  sci: string | null;
  bate: 'sim' | 'talvez' | 'nao';
  motivo: string;
  qual: string | null;
  outra: string | null;
};

export function verdictOf(_record: RecordData): Verdict | null {
  return null;
}
