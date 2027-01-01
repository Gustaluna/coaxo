// comecar(), analisar() and parar() of app.js, with the microphone and the model replaced.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenState } from '@/frame/screen-names';
import type { Ended } from '@/listening/session';

const fake = vi.hoisted(() => ({
  open: vi.fn(),
  closed: 0,
  rate: 32000,
  block: null as null | ((block: Float32Array) => void),
  seconds: 0,
  listener: null as null | { onEnd?: (lost: boolean) => void },
  listen: vi.fn(),
  hear: vi.fn(),
  toast: vi.fn(),
  openSheet: vi.fn(),
  openScreen: vi.fn(),
  back: vi.fn(),
  song: false,
  screen: { tela: 'ouvir', n: 1, ouvindo: true } as ScreenState,
  onScreen: null as null | ((screen: ScreenState) => void),
}));

vi.mock('@/listening/microphone', () => ({
  WINDOW_SECONDS: 3,
  Listener: class {
    onEnd?: (lost: boolean) => void;
    rate = fake.rate;
    constructor(onBlock: (block: Float32Array) => void) {
      fake.block = onBlock;
      fake.listener = this;
    }
    get seconds() {
      return fake.seconds;
    }
    open = fake.open;
    wake() {
      // Nothing to wake.
    }
    lastWindow() {
      return new Float32Array(96000);
    }
    close() {
      fake.closed += 1;
      return new Int16Array(Math.round(fake.seconds * fake.rate));
    }
  },
}));
vi.mock('@/listening/resample', () => ({ to32k: async (x: Float32Array) => x }));
vi.mock('@/model/model-client', () => ({ listen: fake.listen, noiseNames: async () => [] }));
vi.mock('@/listening/data', () => ({
  loadListeningData: async () => ({ species: [] }),
  situationsNow: () => ['esperada'],
  newDecider: () => ({
    hear: fake.hear,
    list: () => [],
    doubt: null,
    disturbing: () => null,
  }),
}));
vi.mock('@/listening/save-recording', () => ({ saveRecording: vi.fn() }));
vi.mock('@/listening/FileSheets', () => ({ MicrophoneSheet: () => null }));
vi.mock('@/listening/bridge', () => ({
  toast: fake.toast,
  openSheet: fake.openSheet,
  openScreen: fake.openScreen,
  goBack: fake.back,
  currentScreen: () => fake.screen,
}));
vi.mock('@/songs/use-song-player', () => ({ isSongPlaying: () => fake.song }));
vi.mock('@/preferences/preferences', () => ({ readPreferences: () => ({ lugar: null }) }));
vi.mock('@/region/region', () => ({
  readModelState: () => ({ step: 'ready' }),
  onModelState: () => () => undefined,
}));
vi.mock('@/lib/screen-change', () => ({
  onScreenChange: (listener: (screen: ScreenState) => void) => {
    fake.onScreen = listener;
    return () => undefined;
  },
}));
vi.mock('@/records/RecordScreen', () => ({}));

const load = async () => ({
  ...(await import('@/listening/session')),
  ...(await import('@/lib/listening')),
});

const tick = () => new Promise((done) => setTimeout(done));

/** One block arriving when the session has this many seconds. */
async function at(seconds: number) {
  fake.seconds = seconds;
  fake.block?.(new Float32Array(1024));
  await tick();
}

beforeEach(() => {
  vi.resetModules();
  Object.assign(fake, { closed: 0, seconds: 0, song: false });
  fake.screen = { tela: 'ouvir', n: 1, ouvindo: true };
  fake.open.mockReset().mockResolvedValue(undefined);
  fake.listen.mockReset().mockResolvedValue({ scores: new Float32Array(1), frog: 0.9 });
  for (const one of [fake.hear, fake.toast, fake.openSheet, fake.openScreen, fake.back]) {
    one.mockReset();
  }
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('a listening session', () => {
  it('opens the screen once the microphone opens, and hears every second from 3 s on', async () => {
    const { startListening, isListening } = await load();
    await startListening();
    expect(isListening()).toBe(true);
    expect(fake.openScreen).toHaveBeenCalledWith('ouvir', { ouvindo: true });
    await at(2);
    expect(fake.listen).not.toHaveBeenCalled();
    await at(3);
    await at(3.5);
    await at(4);
    expect(fake.hear.mock.calls.map(([t]) => t)).toEqual([3, 4]);
  });

  it('does not hear while a reference song plays, nor 3 s after it', async () => {
    const { startListening } = await load();
    await startListening();
    fake.song = true;
    await at(5);
    fake.song = false;
    await at(7);
    expect(fake.listen).not.toHaveBeenCalled();
    await at(8);
    expect(fake.listen).toHaveBeenCalledOnce();
  });

  it('gives finish what was heard, and stops by itself at 15 minutes', async () => {
    const { startListening, isListening } = await load();
    const finish = vi.fn(async (_: Ended) => undefined);
    await startListening({ finish });
    await at(900);
    expect(isListening()).toBe(false);
    expect(finish.mock.calls[0]?.[0]).toMatchObject({
      rate: 32000,
      origin: 'microfone',
      title: '',
      photos: [],
    });
    expect(finish.mock.calls[0]?.[0].sound).toHaveLength(900 * 32000);
  });

  it('stores nothing under 2 s, says why and goes back', async () => {
    const { startListening, stopListening } = await load();
    const finish = vi.fn(async () => undefined);
    await startListening({ finish });
    fake.seconds = 1.9;
    await stopListening();
    expect(finish).not.toHaveBeenCalled();
    expect(fake.back).toHaveBeenCalledOnce();
    expect(fake.toast).toHaveBeenCalledWith(
      'Gravação curta demais. Deixe ouvindo pelo menos 3 segundos.',
    );
  });

  it('stops when the "back" of the phone takes the listening screen away', async () => {
    const { startListening } = await load();
    const finish = vi.fn(async () => undefined);
    await startListening({ finish });
    fake.seconds = 5;
    fake.onScreen?.({ tela: 'ouvir', n: 0 });
    await tick();
    expect(finish).toHaveBeenCalledOnce();
  });

  it('keeps what it heard when the phone takes the microphone, and says so', async () => {
    const { startListening } = await load();
    const finish = vi.fn(async () => undefined);
    await startListening({ finish });
    fake.seconds = 5;
    fake.listener?.onEnd?.(true);
    await tick();
    expect(finish).toHaveBeenCalledOnce();
    expect(fake.toast).toHaveBeenCalledWith(
      'O celular interrompeu a escuta. Guardei o que deu tempo de ouvir.',
    );
  });

  it('is cancelled while asking for the microphone, without a screen or a record', async () => {
    const { startListening, stopListening, isListening } = await load();
    let allow!: () => void;
    fake.open.mockImplementation(
      () =>
        new Promise<void>((done) => {
          allow = done;
        }),
    );
    const finish = vi.fn(async () => undefined);
    const starting = startListening({ finish });
    await tick();
    await stopListening();
    allow();
    await starting;
    expect(fake.closed).toBeGreaterThan(0);
    expect(fake.openScreen).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
    expect(isListening()).toBe(false);
  });

  it('shows the sheet of the microphone when it does not open', async () => {
    const { startListening, isListening } = await load();
    fake.open.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    await startListening();
    expect(fake.openSheet).toHaveBeenCalledOnce();
    expect(isListening()).toBe(false);
    expect(fake.closed).toBe(1);
  });

  it('ignores an answer that arrives after the stop', async () => {
    const { startListening, stopListening } = await load();
    let answer!: (reply: object) => void;
    fake.listen.mockImplementation(
      () =>
        new Promise((done) => {
          answer = done;
        }),
    );
    await startListening({ finish: async () => undefined });
    await at(3);
    await stopListening();
    answer({});
    await tick();
    expect(fake.hear).not.toHaveBeenCalled();
  });

  it('goes on when one listening fails', async () => {
    const { startListening } = await load();
    fake.listen.mockRejectedValueOnce(new Error('boom'));
    await startListening();
    await at(3);
    await at(4);
    expect(fake.hear).toHaveBeenCalledOnce();
  });
});
