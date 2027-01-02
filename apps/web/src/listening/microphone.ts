// Escuta of som.js: listens to the microphone (or plays an example) and keeps all that passed.

import { SAMPLE_RATE } from '@/songs/decode-sound';
import { joinBlocks, to16Bit } from './wav';

/** The seconds the model hears at a time. */
export const WINDOW_SECONDS = 3;

// The "improvements" of the phone for voice erase the song of the frogs: they stay off.
const CONSTRAINTS = {
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
};

export class Listener {
  /** The rate of the device; 0 before the microphone opens. */
  rate = 0;
  /** The example ended, or (true) another app took the microphone. */
  onEnd: ((lost: boolean) => void) | null = null;

  private readonly onBlock: (block: Float32Array) => void;
  private readonly blocks: Int16Array[] = [];
  private samples = 0;
  private ring = new Float32Array(0);
  private position = 0;
  private closed = false;
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private input: MediaStreamAudioSourceNode | AudioBufferSourceNode | null = null;

  constructor(onBlock: (block: Float32Array) => void) {
    this.onBlock = onBlock;
  }

  /** Rejects with "AbortError" when close() was called meanwhile, and closes what had opened. */
  async open(example: AudioBuffer | null = null): Promise<void> {
    let stream: MediaStream | null = null;
    if (!example) {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new DOMException('sem microfone', 'NotFoundError');
      }
      stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
    }
    // The person may give up while the permission is open.
    const gaveUp = () => {
      if (!this.closed) {
        return;
      }
      for (const track of stream?.getTracks() ?? []) {
        track.stop();
      }
      this.context?.close().catch(() => {
        // Already closed.
      });
      throw new DOMException('cancelado', 'AbortError');
    };
    gaveUp();
    this.stream = stream;
    const connect = (context: AudioContext) =>
      stream ? context.createMediaStreamSource(stream) : null;
    try {
      this.context = new AudioContext({ sampleRate: SAMPLE_RATE });
      this.input = connect(this.context);
    } catch {
      // Some devices cannot be asked for a rate: theirs is converted later.
      this.context?.close().catch(() => {
        // Already closed.
      });
      this.context = new AudioContext();
      this.input = connect(this.context);
    }
    const context = this.context;
    this.rate = context.sampleRate;
    this.ring = new Float32Array(Math.round(WINDOW_SECONDS * this.rate));
    this.position = 0;
    await context.audioWorklet.addModule(new URL('./capture.worklet.js', import.meta.url));
    gaveUp();
    const node = new AudioWorkletNode(context, 'captura');
    const mute = new GainNode(context, { gain: 0 });
    node.port.onmessage = ({ data }) => this.receive(data);
    node.connect(mute).connect(context.destination);
    if (example) {
      const source = new AudioBufferSourceNode(context, { buffer: example });
      source.connect(context.destination);
      source.onended = () => this.onEnd?.(false);
      source.start();
      this.input = source;
    }
    this.input?.connect(node);
    for (const track of stream?.getAudioTracks() ?? []) {
      track.onended = () => this.onEnd?.(true);
    }
    await this.wake();
    gaveUp();
  }

  /** The phone may pause the sound when the screen goes off or a call arrives. */
  async wake(): Promise<void> {
    if (this.context && !this.closed && this.context.state !== 'running') {
      await this.context.resume().catch(() => {
        // The next visit to the screen tries again.
      });
    }
  }

  private receive(block: Float32Array): void {
    if (this.closed) {
      return;
    }
    const n = this.ring.length;
    for (let i = 0; i < block.length; i++) {
      this.ring[(this.position + i) % n] = block[i] as number;
    }
    this.position = (this.position + block.length) % n;
    this.samples += block.length;
    this.blocks.push(to16Bit(block));
    this.onBlock(block);
  }

  get seconds(): number {
    return this.rate ? this.samples / this.rate : 0;
  }

  /** The last 3 seconds, the oldest first. */
  lastWindow(): Float32Array {
    const window = new Float32Array(this.ring.length);
    window.set(this.ring.subarray(this.position));
    window.set(this.ring.subarray(0, this.position), this.ring.length - this.position);
    return window;
  }

  /** Lets go of the microphone and gives all that was heard. */
  close(): Int16Array {
    this.closed = true;
    if (this.input instanceof AudioBufferSourceNode) {
      this.input.onended = null;
      try {
        this.input.stop();
      } catch {
        // It had not started.
      }
    }
    for (const track of this.stream?.getTracks() ?? []) {
      track.stop();
    }
    this.context?.close().catch(() => {
      // Already closed.
    });
    return joinBlocks(this.blocks);
  }
}
