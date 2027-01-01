import { beforeAll, describe, expect, it, vi } from 'vitest';
import { watchNear } from '@/species/use-near-in-order';

type Entry = { target: Element; isIntersecting: boolean };

/** Only what watchNear uses; `cross` plays the part of the browser. */
class FakeObserver {
  static made: FakeObserver[] = [];
  watched: Element[] = [];
  deliver: (entries: Entry[]) => void;
  options: { root: unknown; rootMargin: string };
  constructor(deliver: FakeObserver['deliver'], options: FakeObserver['options']) {
    this.deliver = deliver;
    this.options = options;
    FakeObserver.made.push(this);
  }
  observe(element: Element) {
    this.watched.push(element);
  }
  unobserve(element: Element) {
    this.watched = this.watched.filter((other) => other !== element);
  }
  /** One delivery with every watched element, in the order they were observed. */
  cross(isIntersecting = true) {
    this.deliver(this.watched.map((target) => ({ target, isIntersecting })));
  }
}

const screenOf = () => ({}) as Element;
const lineOf = (screen: Element) => ({ closest: () => screen }) as unknown as Element;

const observerOf = (screen: Element) =>
  FakeObserver.made.find((observer) => observer.options.root === screen) as FakeObserver;

describe('watchNear', () => {
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
  });

  it('has one observer for each screen, with the margin of quandoChegar()', () => {
    const [first, second] = [screenOf(), screenOf()];
    watchNear(lineOf(first), () => undefined);
    watchNear(lineOf(first), () => undefined);
    watchNear(lineOf(second), () => undefined);
    expect(FakeObserver.made.filter((o) => o.options.root === first)).toHaveLength(1);
    expect(observerOf(first).watched).toHaveLength(2);
    expect(observerOf(second).watched).toHaveLength(1);
    expect(observerOf(first).options.rootMargin).toBe('700px 0px');
  });

  it('calls in the order observed, only once and only when near', () => {
    const screen = screenOf();
    const called: number[] = [];
    for (const n of [1, 2, 3]) {
      watchNear(lineOf(screen), () => called.push(n));
    }
    observerOf(screen).cross(false);
    expect(called).toEqual([]);
    observerOf(screen).cross();
    observerOf(screen).cross();
    expect(called).toEqual([1, 2, 3]);
    expect(observerOf(screen).watched).toEqual([]);
  });

  it('does not call a line that gave up', () => {
    const screen = screenOf();
    const onNear = vi.fn();
    const giveUp = watchNear(lineOf(screen), onNear);
    giveUp();
    expect(observerOf(screen).watched).toEqual([]);
    expect(onNear).not.toHaveBeenCalled();
  });
});
