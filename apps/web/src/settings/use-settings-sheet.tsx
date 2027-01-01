'use client';

import { useCallback } from 'react';
import { useSheet } from '@/frame/sheet';
import { SettingsSheet } from './SettingsSheet';

/** Returns the function that opens the sheet of the settings. */
export function useSettingsSheet(): () => void {
  const { open } = useSheet();
  return useCallback(() => open(<SettingsSheet />), [open]);
}
