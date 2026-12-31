import { seededRandom } from '@/lib/seeded-random';
import type { Group } from '../group-of';
import { round1 } from './drawing-math';

const SEEDS: Record<Group, number> = { sapo: 5, ra: 8, perereca: 21 };

export type Circle = { x: number; y: number; r: number };

/** The warts of the toad: random circles that do not touch. The order of the draws matters. */
export function toadBumps(): Circle[] {
  const random = seededRandom(SEEDS.sapo);
  const bumps: Circle[] = [];
  for (let i = 0; i < 400 && bumps.length < 46; i++) {
    const x = 14 + random() * 82;
    const y = 5 + random() * 82;
    const r = 2.6 + random() * random() * 7;
    if (bumps.every((other) => Math.hypot(other.x - x, other.y - y) > other.r + r + 1)) {
      bumps.push({ x, y, r });
    }
  }
  return bumps;
}

/** The drops of water on the wet skin of a frog or a tree frog, already rounded. */
export function waterDrops(group: Group): Circle[] {
  const random = seededRandom(SEEDS[group]);
  return Array.from({ length: 7 }, () => {
    const x = round1(34 + random() * 46);
    const y = round1(40 + random() * 36);
    const r = round1(1 + random() * 1.6);
    return { x, y, r };
  });
}
