'use client';

// #guardar-fotos (guardar() of perto.js). Keeping for real arrives in E6.

import type { ReactNode } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useToast } from '@/frame/toast';
import type { Place } from '@/lib/place';
import type { Here } from '@/region/region';
import controls from '@/styles/controls.module.css';
import styles from '../nearby.module.css';

/** The name of the last place kept by the current app. Only read here. */
function keptPlace(): string {
  try {
    return JSON.parse(localStorage.getItem('coaxo-fotos') as string) ?? '';
  } catch {
    return '';
  }
}

export function KeepRegion({ place, here }: { place: Place; here: Here[] }): ReactNode {
  const toast = useToast();
  // Only shown in the browser, after a count: there is a device to read.
  const kept = keptPlace() === place.nome;
  return (
    <button
      type="button"
      id="guardar-fotos"
      className={`${controls.quiet} ${styles.keepPhotos} quieto`}
      hidden={here.length === 0 || !globalThis.caches}
      onClick={() => toast(NOT_MIGRATED_MESSAGE)}
    >
      {kept ? 'Guardado para usar sem internet' : 'Guardar tudo daqui para usar sem internet'}
    </button>
  );
}
