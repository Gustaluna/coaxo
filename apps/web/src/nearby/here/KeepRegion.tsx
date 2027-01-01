'use client';

// #guardar-fotos (guardar() of perto.js). Keeping for real arrives in E6; P2 finishes the texts.

import type { ReactNode } from 'react';
import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { useToast } from '@/frame/toast';
import type { Place } from '@/lib/place';
import type { Here } from '@/region/region';
import controls from '@/styles/controls.module.css';
import styles from '../nearby.module.css';

export function KeepRegion({ here }: { place: Place; here: Here[] }): ReactNode {
  const toast = useToast();
  return (
    <button
      type="button"
      id="guardar-fotos"
      className={`${controls.quiet} ${styles.keepPhotos} quieto`}
      hidden={here.length === 0}
      onClick={() => toast(NOT_MIGRATED_MESSAGE)}
    >
      Guardar tudo daqui para usar sem internet
    </button>
  );
}
