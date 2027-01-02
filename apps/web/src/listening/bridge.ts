// What the session, which lives outside React, asks of the frame: messages, the sheet and the
// screens. ListeningBridge.tsx hands them over; the screen on display is followed here.

import type { ReactNode } from 'react';
import { FIRST, TABS } from '@/frame/navigation-rules';
import type { ScreenName, ScreenState } from '@/frame/screen-names';
import { onScreenChange } from '@/lib/screen-change';

export type Bridge = {
  toast(message: string): void;
  openSheet(content: ReactNode): void;
  closeSheet(): void;
  open(screen: ScreenName, params?: Record<string, unknown>, replace?: boolean): void;
  back(): void;
};

let bridge: Bridge | null = null;
let screen: ScreenState = FIRST;

onScreenChange((next) => {
  screen = next;
});

export function connectFrame(next: Bridge): void {
  bridge = next;
}

export const toast = (message: string) => bridge?.toast(message);
export const openSheet = (content: ReactNode) => bridge?.openSheet(content);
export const closeSheet = () => bridge?.closeSheet();
export const openScreen = (name: ScreenName, params?: Record<string, unknown>, replace?: boolean) =>
  bridge?.open(name, params, replace);
export const goBack = () => bridge?.back();

export function currentScreen(): ScreenState {
  return screen;
}

/** The end of guardar(): a tab gives way to the record; elsewhere, only the message. */
export function showRecord(id: number | string): void {
  if (TABS.includes(screen.tela)) {
    openScreen('gravacao', { id }, !!screen.ouvindo);
  } else {
    toast('A escuta terminou. Está em Registros.');
  }
}
