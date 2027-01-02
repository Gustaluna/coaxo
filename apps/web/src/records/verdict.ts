// What "Conferir um nome" said of a record (ficha.conferir).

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

export function verdictOf(record: RecordData): Verdict | null {
  return (record.conferir as Verdict | null | undefined) || null;
}
