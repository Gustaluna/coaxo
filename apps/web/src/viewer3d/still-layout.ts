// The sizes of the still pictures that stand in where there is no WebGL (parado() of bicho3d.js).

/** Receives the sizes in mm and the width of the stage; returns the width of each picture and of the
 * coin, keeping the difference of size. Strings, rounded as the current app writes them. */
export function stillWidths(
  sizes: number[],
  scale: boolean,
  stageWidth: number,
): { pictures: string[]; coin: string | null } {
  const taken = sizes.reduce((sum, mm) => sum + mm * 1.25, 0) + (scale ? 34 : 0);
  const k = Math.min(200 / Math.max(...sizes), (stageWidth - 40) / taken);
  return {
    pictures: sizes.map((mm) => `${(mm * 1.2 * k).toFixed(0)}px`),
    coin: scale ? `${(27 * k).toFixed(0)}px` : null,
  };
}
