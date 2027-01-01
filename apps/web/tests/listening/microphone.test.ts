// Escuta of som.js: the microphone is let go whenever the person gives up, at any wait.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Listener } from '@/listening/microphone';

type Held = { promise: Promise<void>; go(): void };
function held(): Held {
  let go!: () => void;
  const promise = new Promise<void>((done) => {
    go = done;
  });
  return { promise, go };
}

const track = { stop: vi.fn(), onended: null as null | (() => void) };
const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
let permission: Held;
let moduleLoad: Held;
let resume: Held;
let contexts: Context[] = [];
let constraints: unknown;
let node: { port: { onmessage: null | ((event: { data: Float32Array }) => void) } };

class Context {
  sampleRate: number;
  state = 'suspended';
  closed = false;
  destination = {};
  audioWorklet = { addModule: () => moduleLoad.promise };
  constructor(options?: { sampleRate: number }) {
    this.sampleRate = options?.sampleRate ?? 48000;
    contexts.push(this);
  }
  createMediaStreamSource() {
    return { connect: (next: unknown) => next };
  }
  resume = () => resume.promise;
  close = async () => {
    this.closed = true;
  };
}

beforeEach(() => {
  track.stop.mockClear();
  contexts = [];
  permission = held();
  moduleLoad = held();
  resume = held();
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: async (asked: unknown) => {
        constraints = asked;
        await permission.promise;
        return stream;
      },
    },
  });
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = { onmessage: null };
      connect(next: unknown) {
        node = this;
        return next;
      }
    },
  );
  vi.stubGlobal('AudioBufferSourceNode', class {});
  vi.stubGlobal(
    'GainNode',
    class {
      connect() {
        return null;
      }
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

const tick = () => new Promise((done) => setTimeout(done));

describe('Listener', () => {
  it('asks for the sound without the improvements made for voice, at 32 kHz', async () => {
    const listener = new Listener(() => undefined);
    const opening = listener.open();
    permission.go();
    moduleLoad.go();
    resume.go();
    await opening;
    expect(constraints).toEqual({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    expect(listener.rate).toBe(32000);
  });

  it.each(['permission', 'module', 'resume'])('lets go when given up at the %s', async (step) => {
    const listener = new Listener(() => undefined);
    const opening = listener.open();
    opening.catch(() => undefined);
    await tick();
    if (step !== 'permission') {
      permission.go();
      await tick();
    }
    if (step === 'resume') {
      moduleLoad.go();
      await tick();
    }
    listener.close();
    permission.go();
    moduleLoad.go();
    resume.go();
    await expect(opening).rejects.toMatchObject({ name: 'AbortError' });
    expect(track.stop).toHaveBeenCalled();
    expect(contexts.every((context) => context.closed)).toBe(true);
  });

  it('says there is no microphone when the browser has none', async () => {
    vi.stubGlobal('navigator', {});
    await expect(new Listener(() => undefined).open()).rejects.toMatchObject({
      name: 'NotFoundError',
    });
  });

  it('keeps all the sound, gives the last 3 s in order and warns when the track ends', async () => {
    const heard = vi.fn();
    const listener = new Listener(heard);
    const ended = vi.fn();
    listener.onEnd = ended;
    const opening = listener.open();
    permission.go();
    moduleLoad.go();
    resume.go();
    await opening;
    for (let n = 0; n < 100; n++) {
      node.port.onmessage?.({ data: new Float32Array(1024).fill(n / 200) });
    }
    expect(heard).toHaveBeenCalledTimes(100);
    expect(listener.seconds).toBeCloseTo(3.2);
    const window = listener.lastWindow();
    expect(window).toHaveLength(96000);
    expect(window[window.length - 1]).toBeCloseTo(99 / 200);
    // The oldest sample of the window: 100 blocks of 1,024 minus 96,000 samples.
    expect(window[0]).toBeCloseTo(Math.floor((102400 - 96000) / 1024) / 200);
    track.onended?.();
    expect(ended).toHaveBeenCalledWith(true);
    const sound = listener.close();
    expect(sound).toHaveLength(102400);
    node.port.onmessage?.({ data: new Float32Array(1024) });
    expect(heard).toHaveBeenCalledTimes(100);
  });
});
