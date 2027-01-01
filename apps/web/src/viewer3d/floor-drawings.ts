// The ruler and the coin of the size scene, drawn on a 2D canvas and used as textures.
// Canvas colors cannot come from CSS variables, so they are written here.

const RULER = { tape: '#d9c48f', ink: '#2a1c0a' };
const COIN = {
  gold: '#d2a13a',
  silver: '#c9cfcb',
  seam: '#8b8f88',
  rim: '#f0cc78',
  letter: '#565d57',
};

/** The ruler of centimeters that lies on the floor. width: the width of the tape, in cm. */
export function rulerDrawing(cm: number, width: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const k = Math.min(200, 2040 / cm);
  const thin = cm > 6 ? k / 40 : k / 75;
  const unit = width / 1.25;
  canvas.width = Math.round(cm * k);
  canvas.height = Math.round(width * k);
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  context.fillStyle = RULER.tape;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = RULER.ink;
  for (let i = 0; i <= cm * 10; i++) {
    const mark = i % 10 ? (i % 5 ? 0.22 : 0.34) : cm > 14 && i % 50 ? 0.36 : 0.5;
    const half = Math.max(1, thin);
    if (cm > 14 && i % 10) {
      continue;
    }
    context.fillRect((i / 10) * k - half, 0, 2 * half, mark * unit * k);
  }
  context.font = `700 ${Math.round(0.54 * unit * k)}px "Alegreya Sans",sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  for (let i = 1; i < cm; i++) {
    if (cm <= 14 || i % 5 === 0) {
      context.fillText(String(i), i * k, 1.08 * unit * k);
    }
  }
  return canvas;
}

/** The 1 real coin, with the number only. */
export function coinDrawing(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  context.fillStyle = COIN.gold;
  context.fillRect(0, 0, 256, 256);
  context.beginPath();
  context.arc(128, 128, 88, 0, 7);
  context.fillStyle = COIN.silver;
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = COIN.seam;
  context.stroke();
  context.beginPath();
  context.arc(128, 128, 122, 0, 7);
  context.strokeStyle = COIN.rim;
  context.lineWidth = 4;
  context.stroke();
  context.fillStyle = COIN.letter;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '900 122px "Alegreya Sans",sans-serif';
  context.fillText('1', 128, 112);
  context.font = '700 42px "Alegreya Sans",sans-serif';
  context.fillText('real', 128, 172);
  return canvas;
}
