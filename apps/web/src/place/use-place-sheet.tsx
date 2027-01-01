'use client';

import { useCallback } from 'react';
import { useSheet } from '@/frame/sheet';
import { PlaceSheet } from './PlaceSheet';

/** Returns the function that opens the sheet of the place. */
export function usePlaceSheet(): () => void {
  const { open } = useSheet();
  return useCallback(() => open(<PlaceSheet />), [open]);
}
