'use client';

// quandoChegar() of vigia.js.

import { type RefObject, useEffect, useRef } from 'react';

type Watch = { element: Element; margin: number; observer: IntersectionObserver };

/** Calls onNear once, when the element gets within margin px of showing in its screen. */
export function useNearViewport(
  ref: RefObject<Element | null>,
  onNear: () => void,
  margin = 700,
): void {
  const callback = useRef(onNear);
  callback.current = onNear;
  const watch = useRef<Watch | null>(null);
  // After every render: the element may only exist once its data has arrived.
  useEffect(() => {
    const element = ref.current;
    const old = watch.current;
    if (!element || (old?.element === element && old.margin === margin)) {
      return;
    }
    old?.observer.disconnect();
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          callback.current();
        }
      },
      // Each screen scrolls by itself: without its root the margin is worth nothing.
      {
        root: element.closest('.creditos, main > section, dialog'),
        rootMargin: `${margin}px 0px`,
      },
    );
    observer.observe(element);
    watch.current = { element, margin, observer };
  });
  useEffect(
    () => () => {
      watch.current?.observer.disconnect();
      watch.current = null;
    },
    [],
  );
}
