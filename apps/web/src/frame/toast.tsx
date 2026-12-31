'use client';

// First version, made by P1: the frame (P2) finishes it.

import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';
import styles from './frame.module.css';

// recado() in app.js: how long a message stays.
const TOAST_MS = 4200;

const ToastContext = createContext<((message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((next: string) => {
    setMessage(next);
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), TOAST_MS);
  }, []);
  return (
    <ToastContext value={toast}>
      {children}
      <div id="recado" role="status" className={`${styles.toast} ${shown ? styles.shown : ''}`}>
        {message}
      </div>
    </ToastContext>
  );
}

/** Returns recado(): shows a short message at the top of the screen. */
export function useToast(): (message: string) => void {
  const toast = useContext(ToastContext);
  if (!toast) {
    throw new Error('useToast needs the ToastProvider of AppFrame');
  }
  return toast;
}
