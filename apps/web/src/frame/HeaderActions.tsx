'use client';

// The two buttons at the top: place and settings. Always mounted, so it is also what turns "Luz
// vermelha" on, what starts listening for the offer to install and what opens the model of the
// place.

import { useEffect, useLayoutEffect } from 'react';
import '@/preferences/install-offer';
import { isListening } from '@/lib/listening';
import { usePlaceSheet } from '@/place/use-place-sheet';
import { usePreferences } from '@/preferences/preferences';
import { startRegion } from '@/region/region';
import { useSettingsSheet } from '@/settings/use-settings-sheet';
import styles from './frame.module.css';
import { useToast } from './toast';

export function HeaderActions() {
  const { lugar, vermelha } = usePreferences();
  const openPlace = usePlaceSheet();
  const toast = useToast();
  const openSettings = useSettingsSheet();
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-vermelha', vermelha);
  }, [vermelha]);
  // With or without a chosen place, as iniciar() of app.js does.
  useEffect(() => startRegion(), []);
  return (
    <>
      <button
        type="button"
        className={`${styles.place} lugar`}
        id="abrir-lugar"
        // With no place, the button is lit (mostrarLugar in app.js).
        data-falta={lugar ? undefined : ''}
        onClick={() =>
          isListening() ? toast('Pare a escuta antes de trocar de lugar.') : openPlace()
        }
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" />
          <circle cx="10" cy="8" r="1.8" />
        </svg>
        <span id="nome-lugar">{lugar?.nome || 'Escolher lugar'}</span>
      </button>
      <button
        type="button"
        className={`${styles.iconButton} icone`}
        id="abrir-ajustes"
        aria-label="Ajustes"
        onClick={openSettings}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
          <circle cx="15" cy="8" r="2" />
          <circle cx="9" cy="16" r="2" />
        </svg>
      </button>
    </>
  );
}
