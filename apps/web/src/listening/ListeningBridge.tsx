'use client';

import { useEffect } from 'react';
import { useNavigation } from '@/frame/navigation';
import { useSheet } from '@/frame/sheet';
import { useToast } from '@/frame/toast';
import { isListening } from '@/lib/listening';
import { connectFrame } from './bridge';

const LEAVE = 'Pare a escuta antes de sair desta tela.';

/** Draws nothing: gives the session what it needs of the frame, and guards the tabs. */
export function ListeningBridge() {
  const { open, back, setLeaveGuard } = useNavigation();
  const { open: openSheet, close: closeSheet } = useSheet();
  const toast = useToast();
  useEffect(() => {
    connectFrame({ toast, openSheet, closeSheet, open, back });
    setLeaveGuard(() => (isListening() ? LEAVE : null));
  }, [toast, openSheet, closeSheet, open, back, setLeaveGuard]);
  return null;
}
