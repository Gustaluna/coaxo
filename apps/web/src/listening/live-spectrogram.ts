// Espectrograma of espectrograma.js: the drawing of the sound being heard. Time runs from right to
// left and the high sounds are at the top.

import { bandsUpTo, COLORS, SIZE, STEP, strengths } from '@/songs/spectrogram';

const PAPER_WIDTH = 900;

const color = (db: number, background: number) =>
  COLORS[Math.max(0, Math.min(255, (db - background - 7) * 14)) | 0] as number;

export class LiveSpectrogram {
  private readonly canvas: HTMLCanvasElement;
  private readonly paper: HTMLCanvasElement;
  private bands = 0;
  private context: CanvasRenderingContext2D | null = null;
  private column: ImageData | null = null;
  private pixels = new Uint32Array(0);
  private db = new Float32Array(0);
  /** The background noise of the place, learnt as it goes. */
  private background: Float32Array | null = null;
  private previous = new Float32Array(SIZE);
  private x = 0;
  private seen = 0;
  private active = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.paper = document.createElement('canvas');
    this.paper.width = PAPER_WIDTH;
  }

  start(rate: number): void {
    this.bands = bandsUpTo(rate);
    this.paper.height = this.bands;
    const context = this.paper.getContext('2d') as CanvasRenderingContext2D;
    // --mata: a canvas cannot read the CSS variables.
    context.fillStyle = '#0a1a12';
    context.fillRect(0, 0, PAPER_WIDTH, this.bands);
    this.context = context;
    this.column = context.createImageData(1, this.bands);
    this.pixels = new Uint32Array(this.column.data.buffer);
    this.db = new Float32Array(this.bands);
    this.background = null;
    this.previous = new Float32Array(SIZE);
    this.x = 0;
    this.seen = 0;
    this.active = true;
    const paint = () => {
      if (this.active) {
        this.show();
        requestAnimationFrame(paint);
      }
    };
    requestAnimationFrame(paint);
  }

  /** Receives blocks of 1,024 samples and makes two columns for each. */
  receive(block: Float32Array): void {
    if (!this.context || !this.column) {
      return;
    }
    const x = new Float32Array(SIZE + STEP);
    x.set(this.previous.subarray(STEP));
    x.set(block, STEP);
    this.previous = block as Float32Array<ArrayBuffer>;
    // The microphone is still waking up.
    if (!this.background && x.reduce((n, v) => n + (Math.abs(v) < 1e-5 ? 1 : 0), 0) > SIZE / 2) {
      return;
    }
    for (const start of [0, STEP]) {
      strengths(x, start, this.bands, this.db);
      this.background ??= this.db.slice();
      const background = this.background;
      this.seen += 1;
      const hurry = Math.max(1, 30 / this.seen);
      for (let k = 0; k < this.bands; k++) {
        const d = (this.db[k] as number) - (background[k] as number);
        background[k] =
          (background[k] as number) + d * Math.min(0.5, hurry * (d < 0 ? 0.02 : 0.008));
        this.pixels[this.bands - 1 - k] = color(this.db[k] as number, background[k] as number);
      }
      this.context.putImageData(this.column, this.x, 0);
      this.x = (this.x + 1) % PAPER_WIDTH;
    }
  }

  private show(): void {
    const { canvas, paper } = this;
    const scale = devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (!width) {
      return;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    const columns = Math.min(PAPER_WIDTH, Math.round(width / scale));
    const start = (this.x - columns + PAPER_WIDTH) % PAPER_WIDTH;
    const first = Math.min(columns, PAPER_WIDTH - start);
    const k = width / columns;
    context.drawImage(paper, start, 0, first, this.bands, 0, 0, first * k, height);
    if (first < columns) {
      const rest = columns - first;
      context.drawImage(paper, 0, 0, rest, this.bands, first * k, 0, rest * k, height);
    }
  }

  stop(): void {
    this.active = false;
  }
}
