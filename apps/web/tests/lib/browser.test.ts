import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion } from '@/lib/reduced-motion';
import { announceScreenChange, onScreenChange } from '@/lib/screen-change';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('prefersReducedMotion', () => {
  it.each([true, false])('answers what the device says (%s)', (matches) => {
    const matchMedia = vi.fn(() => ({ matches }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(prefersReducedMotion()).toBe(matches);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });
});

describe('screen change', () => {
  it('tells every listener until it unsubscribes', () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onScreenChange(first);
    const stopSecond = onScreenChange(second);
    announceScreenChange({ tela: 'ouvir', n: 0 });
    stopFirst();
    announceScreenChange({ tela: 'ouvir', n: 0 });
    stopSecond();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });
});
