import { round1 } from './drawing-math';

/** The six-sided outline of one cell of side `a`, centred on x and y. */
function hexagon(x: number, y: number, a: number): string {
  const corners = Array.from({ length: 6 }, (_, i) => {
    const angle = Math.PI / 6 + (i * Math.PI) / 3;
    return `${round1(x + a * Math.cos(angle))} ${round1(y + a * Math.sin(angle))}`;
  });
  return `M${corners.join('L')}Z`;
}

/** The cells that fill a circle, side by side with a gap, as colmeia() in figuras.js. */
export function honeycomb(
  cx: number,
  cy: number,
  radius: number,
  a: number,
  gap: number,
): string[] {
  const cells: string[] = [];
  const dx = a * Math.sqrt(3) + gap;
  const dy = a * 1.5 + gap * 0.87;
  for (let i = -12; i <= 12; i++) {
    for (let j = -12; j <= 12; j++) {
      const x = cx + (j + (i % 2 ? 0.5 : 0)) * dx;
      const y = cy + i * dy;
      if (Math.hypot(x - cx, y - cy) < radius + a) {
        cells.push(hexagon(x, y, a));
      }
    }
  }
  return cells;
}

/** Centres of the tiny pegs that cover each cell, seen in the third lens. */
export function pegs(): { x: number; y: number }[] {
  const centres: { x: number; y: number }[] = [];
  for (let i = -7; i <= 7; i++) {
    for (let j = -7; j <= 7; j++) {
      const x = 300 + (j + (i % 2 ? 0.5 : 0)) * 15.5;
      const y = 74 + i * 13.4;
      if (Math.hypot(x - 300, y - 74) < 66) {
        centres.push({ x: round1(x), y: round1(y) });
      }
    }
  }
  return centres;
}
