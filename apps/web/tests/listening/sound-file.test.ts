// Every refusal of analisarArquivo() in app.js, and closing the sheet in the middle.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  decode: vi.fn(),
  listen: vi.fn(),
  hear: vi.fn(),
  toast: vi.fn(),
  openSheet: vi.fn(),
  closeSheet: vi.fn(),
  progress: vi.fn(),
}));

vi.mock('@/songs/decode-sound', () => ({ SAMPLE_RATE: 32000, decodeSamples: fake.decode }));
vi.mock('@/model/model-client', () => ({ listen: fake.listen }));
vi.mock('@/listening/data', () => ({
  loadListeningData: async () => ({ species: [] }),
  situationsNow: () => null,
  newDecider: () => ({ hear: fake.hear }),
}));
vi.mock('@/listening/save-recording', () => ({ saveRecording: vi.fn() }));
vi.mock('@/listening/FileSheets', () => ({
  FileSheet: () => null,
  TooLongSheet: () => null,
  setFileProgress: fake.progress,
}));
vi.mock('@/listening/bridge', () => ({
  toast: fake.toast,
  openSheet: fake.openSheet,
  closeSheet: fake.closeSheet,
}));
vi.mock('@/preferences/preferences', () => ({ readPreferences: () => ({ lugar: null }) }));

let seconds = 10;

beforeEach(() => {
  seconds = 10;
  for (const one of Object.values(fake)) {
    one.mockReset();
  }
  fake.decode.mockImplementation(async () => new Float32Array(seconds * 32000));
  fake.listen.mockResolvedValue({ scores: new Float32Array(1), frog: 0.9 });
  vi.stubGlobal(
    'Audio',
    class {
      duration = seconds;
      onloadedmetadata?: () => void;
      onerror?: () => void;
      set src(_: string) {
        queueMicrotask(() => (seconds ? this.onloadedmetadata?.() : this.onerror?.()));
      }
      removeAttribute() {
        // Nothing to release.
      }
    },
  );
});

const load = () => import('@/listening/sound-file');
const file = (size = 10) => {
  const one = new File(['x'], 'brejo.wav', { lastModified: 1234 });
  Object.defineProperty(one, 'size', { value: size });
  return one;
};

describe('opening a recording of the person', () => {
  it('refuses more than 40 minutes, without opening it', async () => {
    const { openSoundFile } = await load();
    seconds = 41 * 60;
    expect(await openSoundFile(file())).toBeNull();
    expect(fake.decode).not.toHaveBeenCalled();
    expect(fake.openSheet.mock.calls[0]?.[0].props).toEqual({ minutes: 41 });
  });

  it('refuses a big file of unknown duration', async () => {
    const { openSoundFile } = await load();
    seconds = 0;
    expect(await openSoundFile(file(91e6))).toBeNull();
    expect(fake.openSheet.mock.calls[0]?.[0].props).toEqual({ minutes: null });
  });

  it('refuses what the browser cannot open', async () => {
    const { openSoundFile } = await load();
    fake.decode.mockRejectedValue(new Error('no'));
    expect(await openSoundFile(file())).toBeNull();
    expect(fake.toast).toHaveBeenCalledWith('Não consegui abrir esse arquivo de som.');
  });

  it('refuses under 1 s', async () => {
    const { openSoundFile } = await load();
    fake.decode.mockResolvedValue(new Float32Array(31999));
    expect(await openSoundFile(file())).toBeNull();
    expect(fake.toast).toHaveBeenCalledWith('Esse som é curto demais.');
  });

  it('takes only the first 15 minutes', async () => {
    const { openSoundFile } = await load();
    seconds = 16 * 60;
    expect(await openSoundFile(file())).toHaveLength(15 * 60 * 32000);
    expect(fake.toast).toHaveBeenCalledWith('Som longo: vou analisar os primeiros 15 minutos.');
  });
});

describe('analyzing it', () => {
  it('hears each second up to 90 s, and every 2 s above', async () => {
    const { analyzeFile } = await load();
    const finish = vi.fn(async () => undefined);
    await analyzeFile(file(), { finish });
    expect(fake.hear.mock.calls.map(([t]) => t)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(finish).toHaveBeenCalledWith(
      expect.objectContaining({ origin: 'arquivo', title: 'brejo.wav', when: 1234, rate: 32000 }),
    );
    fake.hear.mockReset();
    seconds = 100;
    await analyzeFile(file(), { finish });
    expect(fake.hear.mock.calls.slice(0, 3).map(([t]) => t)).toEqual([3, 5, 7]);
  });

  it('stores nothing when the sheet is closed in the middle', async () => {
    const { analyzeFile } = await load();
    fake.listen.mockImplementation(async () => {
      // What FileSheet calls when its sheet closes.
      fake.openSheet.mock.calls[0]?.[0].props.onCancel();
      return {};
    });
    const finish = vi.fn(async () => undefined);
    await analyzeFile(file(), { finish });
    expect(finish).not.toHaveBeenCalled();
    expect(fake.listen).toHaveBeenCalledOnce();
  });

  it('stores nothing when a listening fails, and leaves the sheet', async () => {
    const { analyzeFile } = await load();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.listen.mockRejectedValue(new Error('boom'));
    const finish = vi.fn(async () => undefined);
    await analyzeFile(file(), { finish });
    expect(finish).not.toHaveBeenCalled();
    expect(fake.closeSheet).not.toHaveBeenCalled();
  });
});

describe('another sheet in the place of the file one', () => {
  it('stores nothing, even if it gave way after the last listening', async () => {
    const { analyzeFile } = await load();
    const bar = { isConnected: true };
    let heard = 0;
    fake.listen.mockImplementation(async () => {
      fake.openSheet.mock.calls[0]?.[0].props.onShown(bar);
      heard += 1;
      bar.isConnected = heard < 8;
      return {};
    });
    const finish = vi.fn(async () => undefined);
    await analyzeFile(file(), { finish });
    expect(heard).toBe(8);
    expect(finish).not.toHaveBeenCalled();
    expect(fake.closeSheet).not.toHaveBeenCalled();
  });
});

describe('the "close" of the sheet', () => {
  it('cancels only when the sheet is closed: the late one of another sheet is ignored', async () => {
    const { watchCancel } =
      await vi.importActual<typeof import('@/listening/FileSheets')>('@/listening/FileSheets');
    const dialog = Object.assign(new EventTarget(), { open: true });
    const cancel = vi.fn();
    const stop = watchCancel(dialog as unknown as HTMLDialogElement, cancel);
    dialog.dispatchEvent(new Event('close'));
    expect(cancel).not.toHaveBeenCalled();
    dialog.open = false;
    dialog.dispatchEvent(new Event('close'));
    expect(cancel).toHaveBeenCalledOnce();
    stop();
    dialog.dispatchEvent(new Event('close'));
    expect(cancel).toHaveBeenCalledOnce();
  });
});
