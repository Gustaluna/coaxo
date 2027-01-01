'use client';

// #guardar-fotos (guardar() of perto.js).

import { type ReactNode, useState } from 'react';
import type { Place } from '@/lib/place';
import { keepRegion, resetKeepButton, useKeepButton } from '@/offline/keep-region';
import type { Here } from '@/region/region';
import controls from '@/styles/controls.module.css';
import styles from '../nearby.module.css';

export function KeepRegion({ place, here }: { place: Place; here: Here[] }): ReactNode {
  // A new list is a new button (the key of NearbyScreen): it starts over, as there.
  useState(() => resetKeepButton(place));
  const { text, busy } = useKeepButton();
  return (
    <button
      type="button"
      id="guardar-fotos"
      className={`${controls.quiet} ${styles.keepPhotos} quieto`}
      hidden={here.length === 0 || !globalThis.caches}
      disabled={busy}
      onClick={() => keepRegion(here.map((one) => one.species))}
    >
      {text}
    </button>
  );
}
