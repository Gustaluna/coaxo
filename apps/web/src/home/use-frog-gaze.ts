'use client';

// acordar() of mata.js: the frog looks around, slowly, and blinks now and then. On a computer it
// follows the mouse.
import { type RefObject, useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/reduced-motion';

/** Moves the eyes of the frog button in ref while isPaused says no. */
export function useFrogGaze(ref: RefObject<HTMLElement | null>, isPaused: () => boolean): void {
  const paused = useRef(isPaused);
  paused.current = isPaused;

  useEffect(() => {
    const frog = ref.current;
    if (!frog) {
      return;
    }
    const look = (x: number, y: number) => {
      frog.style.setProperty('--ox', x.toFixed(1));
      frog.style.setProperty('--oy', y.toFixed(1));
    };
    let followedAt = 0;
    let cycleTimer: ReturnType<typeof setTimeout>;
    let blinkTimer: ReturnType<typeof setTimeout>;

    const cycle = () => {
      if (!prefersReducedMotion() && !paused.current() && !document.hidden) {
        if (Math.random() < 0.55) {
          frog.classList.add('pisca');
          blinkTimer = setTimeout(() => frog.classList.remove('pisca'), 190);
        } else if (Date.now() - followedAt > 4000) {
          look((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5);
        }
      }
      cycleTimer = setTimeout(cycle, 1900 + Math.random() * 3600);
    };
    cycleTimer = setTimeout(cycle, 2500);

    const follow = (event: PointerEvent) => {
      if (prefersReducedMotion() || paused.current()) {
        return;
      }
      followedAt = Date.now();
      const box = frog.getBoundingClientRect();
      const x = event.clientX - box.left - box.width / 2;
      const y = event.clientY - box.top - box.height * 0.3;
      const d = Math.hypot(x, y) || 1;
      const f = Math.min(1, d / 260);
      look((x / d) * 5.5 * f, (y / d) * 3.5 * f);
    };
    if (matchMedia('(hover: hover)').matches) {
      addEventListener('pointermove', follow, { passive: true });
    }

    return () => {
      clearTimeout(cycleTimer);
      clearTimeout(blinkTimer);
      removeEventListener('pointermove', follow);
    };
  }, [ref]);
}
