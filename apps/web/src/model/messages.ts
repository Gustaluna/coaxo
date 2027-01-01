// What the page and worker.ts say to each other, as in ouvido.js.

import type { Chances, PlaceAndWeek } from './place-model';

/** The addresses are absolute: they are made by the page. */
export type OpenData = {
  ortUrl: string;
  wasmUrl: string;
  modelUrl: string;
  mapped: number[];
  total: number;
};

/** One entry per task: what it receives and what it answers. E8 adds the ones of the song. */
export type Tasks = {
  open: { data: OpenData; value: null };
  chances: { data: PlaceAndWeek; value: Chances };
};

export type TaskName = keyof Tasks;

export type Request = {
  [Name in TaskName]: { id: number; task: Name; data: Tasks[Name]['data'] };
}[TaskName];

export type Reply = { id: number } & ({ value: unknown } | { error: string });
