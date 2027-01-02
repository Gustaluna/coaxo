// The order of the rows of mostrarAchados() in app.js: they come in as the species appear and stay
// where they are; while there is a doubt, what was found goes after the candidates.

import type { Found } from './session';

/** A species found is keyed by its number; a candidate, by "d" and its number. */
export type RowKey = string;

/** "duvida" of app.js: the candidates, only while nothing is singing. */
export function doubtOf({ list, guesses }: Found): number[] | null {
  return list.some((one) => one.cantando) ? null : guesses;
}

export function nextRows(previous: readonly RowKey[], found: Found): RowKey[] {
  const doubt = doubtOf(found);
  const wanted = new Set<RowKey>(found.list.map((one) => String(one.i)));
  for (const i of doubt ?? []) {
    if (!wanted.has(String(i))) {
      wanted.add(`d${i}`);
    }
  }
  const rows = previous.filter((key) => wanted.has(key));
  const put = (key: RowKey) => {
    if (!rows.includes(key)) {
      rows.push(key);
    }
  };
  for (const i of doubt ?? []) {
    if (wanted.has(`d${i}`)) {
      put(`d${i}`);
    }
  }
  for (const one of found.list) {
    const key = String(one.i);
    if (doubt) {
      const at = rows.indexOf(key);
      if (at >= 0) {
        rows.splice(at, 1);
      }
    }
    put(key);
  }
  return rows;
}
