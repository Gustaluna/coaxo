// The one file chooser: it opens #arquivo and remembers who asked for the last time.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ analyzeFile: vi.fn(), click: vi.fn() }));
vi.mock('@/listening/sound-file', () => ({ analyzeFile: fake.analyzeFile }));

const load = () => import('@/listening/pick-sound-file');
const file = new File(['x'], 'brejo.wav');

beforeEach(() => {
  vi.resetModules();
  fake.analyzeFile.mockReset().mockResolvedValue(undefined);
  fake.click.mockReset();
  vi.stubGlobal('document', {
    getElementById: (id: string) => (id === 'arquivo' ? { click: fake.click } : null),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pickSoundFile', () => {
  it('opens the chooser and gives the file to the last one who asked', async () => {
    const { pickSoundFile, receiveSoundFile } = await load();
    const first = vi.fn();
    const second = vi.fn();
    pickSoundFile(first);
    pickSoundFile(second);
    expect(fake.click).toHaveBeenCalledTimes(2);
    receiveSoundFile(file);
    expect(second).toHaveBeenCalledExactlyOnceWith(file);
    expect(first).not.toHaveBeenCalled();
    expect(fake.analyzeFile).not.toHaveBeenCalled();
  });

  it('a chooser given up does not keep its destination for the next "Abrir"', async () => {
    const { pickSoundFile, receiveSoundFile } = await load();
    const check = vi.fn();
    pickSoundFile(check);
    pickSoundFile();
    receiveSoundFile(file);
    expect(check).not.toHaveBeenCalled();
    expect(fake.analyzeFile).toHaveBeenCalledExactlyOnceWith(file);
  });

  it('analyzes the file when nothing was picked', async () => {
    const { receiveSoundFile } = await load();
    receiveSoundFile(file);
    expect(fake.analyzeFile).toHaveBeenCalledExactlyOnceWith(file);
  });
});
