// A microphone for the tests, the same for both apps: getUserMedia gives a silent stream and the
// AudioWorklet is replaced by a node that the test feeds with fixed blocks of 1,024 samples. A
// block that completes a second only leaves after the listening before it is over, so that both
// apps hear the same windows.

import type { BrowserContext, Page } from '@playwright/test';

type Microphone = {
  port: { onmessage: ((event: { data: Float32Array }) => void) | null };
  context: BaseAudioContext;
};

export type FakeState = {
  mic: Microphone | null;
  /** The listenings asked of the worker and the conversions of rate not yet over. */
  pending: number;
  tracks: MediaStreamTrack[];
  /** "ask" holds the permission until allow() is called; another text refuses with that name. */
  permission: string;
  allow(): void;
};

declare global {
  interface Window {
    __fake: FakeState;
  }
}

/** rate: what the device gives when it cannot be asked for 32 kHz. */
export async function installMicrophone(
  target: Page | BrowserContext,
  { rate, permission = '' }: { rate?: number; permission?: string } = {},
): Promise<void> {
  await target.addInitScript(
    ({ rate, permission }) => {
      let allowed: () => void = () => undefined;
      const fake: Window['__fake'] = {
        mic: null,
        pending: 0,
        tracks: [],
        permission,
        allow: () => allowed(),
      };
      window.__fake = fake;

      const Real = window.AudioContext;
      if (rate) {
        window.AudioContext = class extends Real {
          constructor(options?: AudioContextOptions) {
            if (options?.sampleRate) {
              throw new DOMException('fixed rate', 'NotSupportedError');
            }
            super({ sampleRate: rate });
          }
        };
      }
      navigator.mediaDevices.getUserMedia = async () => {
        if (fake.permission === 'ask') {
          await new Promise<void>((done) => {
            allowed = done;
          });
        } else if (fake.permission) {
          throw new DOMException('no', fake.permission);
        }
        const context = new Real(rate ? { sampleRate: rate } : { sampleRate: 32000 });
        const { stream } = context.createMediaStreamDestination();
        fake.tracks.push(...stream.getTracks());
        return stream;
      };
      window.AudioWorkletNode = class extends GainNode {
        port: Microphone['port'] = { onmessage: null };
        constructor(context: BaseAudioContext) {
          super(context);
          fake.mic = this;
        }
      } as unknown as typeof AudioWorkletNode;

      const render = OfflineAudioContext.prototype.startRendering;
      OfflineAudioContext.prototype.startRendering = function () {
        fake.pending += 1;
        return render.call(this).finally(() => {
          // The listening is asked right after: one turn of the queue before letting go.
          setTimeout(() => {
            fake.pending -= 1;
          });
        });
      };
      window.Worker = class extends Worker {
        private asked = new Set<number>();
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options);
          this.addEventListener('message', ({ data }) => {
            if (this.asked.delete(data?.id)) {
              fake.pending -= 1;
            }
          });
        }
        postMessage(message: { id: number; task?: string; tarefa?: string }, more?: unknown) {
          if (message.task === 'listen' || message.tarefa === 'ouvir') {
            this.asked.add(message.id);
            fake.pending += 1;
          }
          super.postMessage(message, more as Transferable[]);
        }
      };
    },
    { rate, permission },
  );
}

/** Feeds the example of the app into the microphone, at its rate, between the two instants. */
export function feed(page: Page, seconds: number, from = 0): Promise<void> {
  return page.evaluate(
    async ({ seconds, from }) => {
      const fake = window.__fake;
      const mic = fake.mic as NonNullable<typeof fake.mic>;
      const rate = mic.context.sampleRate;
      const file = await (await fetch('/coaxo/modelo/exemplo.mp3')).arrayBuffer();
      const sound = (
        await new OfflineAudioContext(1, 1, rate).decodeAudioData(file)
      ).getChannelData(0);
      const pause = () => new Promise((done) => setTimeout(done, 5));
      const settle = async () => {
        for (let quiet = 0; quiet < 3; quiet = fake.pending ? 0 : quiet + 1) {
          await pause();
        }
      };
      const first = Math.floor((from * rate) / 1024) * 1024;
      for (let at = first; at + 1024 <= seconds * rate; at += 1024) {
        mic.port.onmessage?.({ data: sound.slice(at, at + 1024) });
        if (Math.floor((at + 1024) / rate) !== Math.floor(at / rate)) {
          await settle();
        }
      }
    },
    { seconds, from },
  );
}
