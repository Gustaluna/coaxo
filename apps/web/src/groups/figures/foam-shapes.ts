import { seededRandom } from '@/lib/seeded-random';

const SEED = 12;

export type Bubble = { x: number; y: number; r: number };
export type Egg = { x: number; y: number };

/** The foam and the eggs inside it. One random sequence for both: the order is part of it. */
export function foamNest(): { bubbles: Bubble[]; eggs: Egg[] } {
  const random = seededRandom(SEED);
  const bubbles: Bubble[] = [];
  const eggs: Egg[] = [];
  for (let i = 0; i < 900 && bubbles.length < 150; i++) {
    const angle = random() * Math.PI;
    const distance = Math.sqrt(random());
    const x = 180 + Math.cos(angle) * distance * 112;
    const y = 104 - Math.sin(angle) * distance * 66 + random() * 10;
    const r = 5 + random() * 9;
    if (bubbles.every((other) => Math.hypot(other.x - x, other.y - y) > (other.r + r) * 0.62)) {
      bubbles.push({ x, y, r });
    }
  }
  for (let i = 0; i < 400 && eggs.length < 26; i++) {
    const x = 118 + random() * 124;
    const y = 58 + random() * 48;
    const inside = ((x - 180) / 74) ** 2 + ((y - 92) / 36) ** 2 < 1;
    if (inside && eggs.every((other) => Math.hypot(other.x - x, other.y - y) > 12)) {
      eggs.push({ x, y });
    }
  }
  return { bubbles, eggs };
}
