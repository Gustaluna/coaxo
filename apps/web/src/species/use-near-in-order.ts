'use client';

// quandoChegar() of vigia.js, for the lines of species. useNearViewport has one observer for each
// element, and the browser delivers different observers in no fixed order. One observer for each
// screen, as in the current app, delivers the lines in the order they were observed: that is the
// order of the numbers in the request to iNaturalist.

import { type RefObject, useEffect, useRef } from 'react';

const MARGIN = 700;

const observers = new Map<Element | null, IntersectionObserver>();
const callbacks = new WeakMap<Element, () => void>();

function observerOf(root: Element | null): IntersectionObserver {
  let observer = observers.get(root);
  if (!observer) {
    const created = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (isIntersecting) {
            callbacks.get(target)?.();
            callbacks.delete(target);
            created.unobserve(target);
          }
        }
      },
      { root, rootMargin: `${MARGIN}px 0px` },
    );
    observers.set(root, created);
    observer = created;
  }
  return observer;
}

/** Calls onNear once, when the element gets close to showing; returns how to give up. */
export function watchNear(element: Element, onNear: () => void): () => void {
  // Each screen scrolls by itself: without its root the margin is worth nothing.
  const observer = observerOf(element.closest('.creditos, main > section, dialog'));
  callbacks.set(element, onNear);
  observer.observe(element);
  return () => {
    callbacks.delete(element);
    observer.unobserve(element);
  };
}

/** watchNear() for the element of a component. */
export function useNearInOrder(ref: RefObject<Element | null>, onNear: () => void): void {
  const callback = useRef(onNear);
  callback.current = onNear;
  useEffect(() => {
    const element = ref.current;
    if (element) {
      return watchNear(element, () => callback.current());
    }
  }, [ref]);
}
