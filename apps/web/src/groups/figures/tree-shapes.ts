import type { Group } from '../group-of';
import { round1 } from './drawing-math';

/** Family and group. Where each one branches off, 'hy' and 'ra', are the two bursts. */
export const TIPS: [family: string, group: Group | null][] = [
  ['Salamandras', null],
  ['Pipidae', 'sapo'],
  ['Ranidae', 'ra'],
  ['Microhylidae', 'sapo'],
  ['Hemiphractidae', 'perereca'],
  ['Brachycephalidae', 'sapo'],
  ['Strabomantidae', 'ra'],
  ['Hylidae', 'perereca'],
  ['Phyllomedusidae', 'perereca'],
  ['Centrolenidae', 'perereca'],
  ['Leptodactylidae', 'ra'],
  ['Hylodidae', 'ra'],
  ['Cycloramphidae', 'ra'],
  ['Odontophrynidae', 'sapo'],
  ['Ceratophryidae', 'sapo'],
  ['Dendrobatidae', 'sapo'],
  ['Aromobatidae', 'sapo'],
  ['Bufonidae', 'sapo'],
];

/** Horizontal position of a time, in millions of years ago. */
export const timeX = (ma: number): number => 6 + (270 - ma) * 0.7;

const ROW = 23;
const FIRST_ROW = 46;
export const rowY = (i: number): number => FIRST_ROW + i * ROW;

export const LAST_Y = rowY(TIPS.length - 1);
export const HEIGHT = LAST_Y + 26;
export const TODAY_X = timeX(0);

// The forks of the tree, from the two bursts back to the root.
const Y_HYLOIDS = rowY(11);
const Y_RANIDS = rowY(2);
const Y_MICROHYLIDS = rowY(3);
const Y_RANOIDS = (Y_RANIDS + Y_MICROHYLIDS) / 2;
const Y_NEOBATRACHIANS = (Y_HYLOIDS + Y_RANOIDS) / 2 - 18;
const Y_PIPIDS = rowY(1);
const Y_FROGS = (Y_PIPIDS + Y_NEOBATRACHIANS) / 2 - 8;
const Y_ROOT = (rowY(0) + Y_FROGS) / 2;

function curve(x0: number, y0: number, x1: number, y1: number): string {
  const c1 = round1(x0 + (x1 - x0) * 0.42);
  const c2 = round1(x0 + (x1 - x0) * 0.45);
  return `M${round1(x0)} ${round1(y0)}C${c1} ${round1(y0)} ${c2} ${round1(y1)} ${round1(x1)} ${round1(y1)}`;
}

const elbow = (x0: number, y0: number, x1: number, y1: number): string =>
  `M${round1(x0)} ${round1(y0)}V${round1(y1)}H${round1(x1)}`;

/** A branch of the tree; `rest` marks the faded ones, of families that do not live in Brazil. */
export type Branch = { d: string; group?: Group | null; rest?: boolean };

/** Every branch, in the order the drawing lays them one over the other. */
export function branches(): Branch[] {
  const list: Branch[] = [
    { d: `M${round1(timeX(270))} ${round1(Y_ROOT)}V${round1(rowY(0))}H${round1(TODAY_X)}` },
    { d: `M${round1(timeX(270))} ${round1(Y_ROOT)}V${round1(Y_FROGS)}H${round1(timeX(210))}` },
    { d: `M${round1(timeX(210))} ${round1(Y_FROGS)}H${round1(timeX(200))}` },
    { d: elbow(timeX(200), Y_FROGS, timeX(120), Y_PIPIDS) },
    { d: `M${round1(timeX(120))} ${round1(Y_PIPIDS)}H${round1(TODAY_X)}`, group: 'sapo' },
    { d: elbow(timeX(200), Y_FROGS, timeX(128), Y_NEOBATRACHIANS) },
    { d: elbow(timeX(128), Y_NEOBATRACHIANS, timeX(100), Y_RANOIDS) },
    { d: elbow(timeX(128), Y_NEOBATRACHIANS, timeX(66), Y_HYLOIDS) },
  ];
  const ranoidTips: [number, Group][] = [
    [Y_RANIDS, 'ra'],
    [Y_MICROHYLIDS, 'sapo'],
  ];
  for (const [y, group] of ranoidTips) {
    list.push({ d: elbow(timeX(100), Y_RANOIDS, timeX(66), y) });
    for (const offset of [-9, -4.5, 4.5, 9]) {
      list.push({ d: curve(timeX(66), y, timeX(66) + 26, y + offset), rest: true });
    }
    list.push({ d: `M${round1(timeX(66))} ${round1(y)}H${round1(TODAY_X)}`, group });
  }
  TIPS.forEach(([, group], i) => {
    if (i > 3) {
      list.push({ d: curve(timeX(66), Y_HYLOIDS, TODAY_X, rowY(i)), group });
    }
  });
  return list;
}

/** The dots where the lineages split. */
export function nodes(): { x: number; y: number }[] {
  const forks: [ma: number, y: number][] = [
    [270, Y_ROOT],
    [210, Y_FROGS],
    [128, Y_NEOBATRACHIANS],
    [66, Y_HYLOIDS],
    [66, Y_RANIDS],
    [66, Y_MICROHYLIDS],
  ];
  return forks.map(([ma, y]) => ({ x: round1(timeX(ma)), y: round1(y) }));
}

/** The two fossils hanging from the tree: the line, the dot and where the name goes. */
export function fossils() {
  const found = [
    { ma: 250, y: Y_FROGS, end: Y_NEOBATRACHIANS + 72, name: 'Triadobatrachus' },
    { ma: 190, y: Y_NEOBATRACHIANS, end: Y_NEOBATRACHIANS + 24, name: 'Prosalirus' },
  ];
  return found.map(({ ma, y, end, name }) => ({
    name,
    line: `M${round1(timeX(ma))} ${round1(y)}V${round1(end)}`,
    dot: { x: round1(timeX(ma)), y: round1(end) },
    label: { x: round1(ma > 200 ? timeX(ma) - 8 : 34), y: round1(end + 17) },
  }));
}

/** The geological periods behind the tree; every other one is shaded. */
export function periods() {
  const spans: [name: string, from: number, to: number][] = [
    ['Triássico', 252, 201],
    ['Jurássico', 201, 145],
    ['Cretáceo', 145, 66],
  ];
  return spans.map(([name, from, to], i) => ({
    name,
    band: i % 2 ? null : { x: round1(timeX(from)), width: round1(timeX(to) - timeX(from)) },
    labelAt: `translate(${round1((timeX(from) + timeX(to)) / 2 + 4)} ${round1(LAST_Y - 8)}) rotate(-90)`,
  }));
}
