'use client';

import { useEffect } from 'react';
import { APP_BASE } from '@/lib/site-paths';

/**
 * Registers the service worker that lets the app open without internet. It draws nothing, and
 * never reloads the page when a new version takes over: that would lose a recording under way.
 */
export function RegisterWorker(): null {
  useEffect(() => {
    // The development server has no sw.js.
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker.register(`${APP_BASE}sw.js`).catch(() => {
      // A browser may refuse (private window, blocked storage): the app works without it.
    });
  }, []);
  return null;
}
