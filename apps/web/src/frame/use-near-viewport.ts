'use client';

// quandoChegar() of vigia.js.

import { type RefObject, useEffect, useRef } from 'react';

/** Calls onNear once, when the element gets within margin px of showing in its screen. */
export function useNearViewport(
  ref: RefObject<Element | null>,
  onNear: () => void,
  margin = 700,
): void {
  const callback = useRef(onNear);
  callback.current = onNear;
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          callback.current();
        }
      },
      // Each screen scrolls by itself: without its root the margin is worth nothing.
      { root: element.closest('main > section, dialog'), rootMargin: `${margin}px 0px` },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);
}
