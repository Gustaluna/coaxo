import { round1 } from './drawing-math';

/** Height of the skin along the cut, with the dip where the tooth presses. */
export function skinHeight(x: number): number {
  const bulge = Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 10) / 340))) ** 0.9;
  const dent = x > 236 && x < 306 ? 15 * Math.sin((Math.PI * (x - 236)) / 70) : 0;
  return 74 - 40 * bulge + dent;
}

/** The skin as a line of points, ready to follow an M or an L in a path. */
export function skinPoints(): string {
  const points: string[] = [];
  for (let x = 6; x <= 354; x += 4) {
    points.push(`${x} ${round1(skinHeight(x))}`);
  }
  return points.join('L');
}

export type Alveolus = { x: number; y: number; top: number; pressed: boolean };

/** One venom pouch: its outline, the venom inside and the two walls of its exit. */
export function alveolusShapes({ x, y, top, pressed }: Alveolus) {
  const l = pressed ? 17 : 21;
  const h = pressed ? 58 : 82;
  return {
    pouch: `M${round1(x - 5)} ${round1(top)}C${round1(x - l - 4)} ${round1(top + 6)} ${round1(x - l - 3)} ${round1(top + h)} ${round1(x)} ${round1(top + h)}S${round1(x + l + 4)} ${round1(top + 6)} ${round1(x + 5)} ${round1(top)}Z`,
    venom: `M${round1(x - 2.5)} ${round1(top + 5)}C${round1(x - l)} ${round1(top + 12)} ${round1(x - l + 1)} ${round1(top + h - 5)} ${round1(x)} ${round1(top + h - 5)}S${round1(x + l)} ${round1(top + 12)} ${round1(x + 2.5)} ${round1(top + 5)}Z`,
    exit: `M${round1(x - 6)} ${round1(y + 1)}V${round1(top + 3)}M${round1(x + 6)} ${round1(y + 1)}V${round1(top + 3)}`,
    jet: `M${round1(x)} ${round1(top + 4)}V${round1(y - 2)}Q${round1(x - 10)} ${round1(y - 26)} ${round1(x - 38)} ${round1(y - 38)}`,
  };
}

/** The six pouches side by side; the fifth is the one being pressed. */
export function alveoli(): Alveolus[] {
  return Array.from({ length: 6 }, (_, i) => {
    const x = 52 + i * 51;
    const y = skinHeight(x);
    return { x, y, top: y + 22, pressed: i === 4 };
  });
}
