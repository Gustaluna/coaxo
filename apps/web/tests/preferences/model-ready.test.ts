import { afterEach, expect, it, vi } from 'vitest';
import { APP_VERSION } from '@/lib/app-version';

let changed: () => void;
const disconnect = vi.fn();

class FakeObserver {
  constructor(callback: () => void) {
    changed = callback;
  }
  observe = vi.fn();
  disconnect = disconnect;
}

async function open(dataset: Record<string, string>) {
  vi.stubGlobal('document', { body: { dataset } });
  vi.stubGlobal('MutationObserver', FakeObserver);
  vi.resetModules();
  return import('@/lib/model-ready');
}

afterEach(() => vi.unstubAllGlobals());

it('waits for the mark that the current app puts on the body', async () => {
  const dataset: Record<string, string> = {};
  const { whenModelReady } = await open(dataset);
  const done = vi.fn();
  const waiting = whenModelReady().then(done);
  await Promise.resolve();
  expect(done).not.toHaveBeenCalled();

  dataset.pronto = '1';
  changed();
  await waiting;
  expect(done).toHaveBeenCalled();
  expect(disconnect).toHaveBeenCalled();
});

it('resolves at once when the mark is already there', async () => {
  const { whenModelReady } = await open({ pronto: '1' });
  await expect(whenModelReady()).resolves.toBeUndefined();
});

it('names the version being built', () => {
  expect(APP_VERSION).toBe('11.0, em construção');
});
