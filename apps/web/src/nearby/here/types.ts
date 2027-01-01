import type { Place } from '@/lib/place';
import type { Here } from '@/region/region';

/** album: scientific names of the species already found; empty until E7. */
export type HereProps = { place: Place; here: Here[]; album: ReadonlySet<string> };

export type GroupFilter = 'todos' | 'Perereca' | 'Rã' | 'Sapo' | 'faltam';
