// What the page and worker.ts say to each other, as in ouvido.js.

import type { Chances, PlaceAndWeek } from './place-model';
import type { Assembly, Heard, SongInfo, TaughtLine } from './song-model';

/** The addresses are absolute: they are made by the page. */
export type OpenData = {
  ortUrl: string;
  wasmUrl: string;
  /** With "?v=", as the current app asks for them. */
  songUrl: string;
  placeUrl: string;
  headUrl: string;
  mapped: number[];
  info: SongInfo;
  assembly: Assembly;
};

/** One entry per task: what it receives and what it answers. */
export type Tasks = {
  open: { data: OpenData; value: null };
  chances: { data: PlaceAndWeek; value: Chances };
  listen: { data: { sound: Float32Array; withSummary: boolean }; value: Heard };
  assemble: { data: { total: number; taught: TaughtLine[] }; value: null };
};

export type TaskName = keyof Tasks;

export type Request = {
  [Name in TaskName]: { id: number; task: Name; data: Tasks[Name]['data'] };
}[TaskName];

/** progress answers no request: how much of the three files has arrived, from 0 to 1. */
export type Reply =
  { progress: number } | ({ id: number } & ({ value: unknown } | { error: string }));
