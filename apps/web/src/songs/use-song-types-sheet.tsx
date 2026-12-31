'use client';

// First version, made by P1: explicarTipos() of cantos.js, only the title. P5 brings the types.

import { useCallback } from 'react';
import { useSheet } from '@/frame/sheet';
import controls from '@/styles/controls.module.css';

/** Returns the function that opens "Que tipos de canto existem?". */
export function useSongTypesSheet(): () => void {
  const { open } = useSheet();
  return useCallback(() => {
    open(
      <>
        <h2>Que tipos de canto existem?</h2>
        <button type="button" className={`${controls.quiet} quieto`} data-fechar="">
          Fechar
        </button>
      </>,
    );
  }, [open]);
}
