'use client';

// The fold "Quantas espécies o app reconhece". It stays empty until the model is open.

import { type ReactNode, useEffect, useState } from 'react';
import { whenModelReady } from '@/lib/model-ready';
import { findRegion } from '@/lib/regions';
import { readPreferences } from '@/preferences/preferences';
import controls from '@/styles/controls.module.css';
import { SpeciesCountText } from './SpeciesCountText';
import styles from './settings.module.css';
import { countSpecies, type SpeciesCounts } from './species-count';

/** The country of the chosen place; without one, the chosen country, then Brazil. */
async function currentCountry(): Promise<string> {
  const { lugar, pais } = readPreferences();
  // Without the outlines, as the current app, which then has no country for the place.
  const region = lugar && (await findRegion(lugar.lat, lugar.lon).catch(() => null));
  return region?.country || pais || 'BR';
}

export function SpeciesCount(): ReactNode {
  const [counts, setCounts] = useState<SpeciesCounts | null>(null);
  useEffect(() => {
    whenModelReady()
      .then(currentCountry)
      .then(countSpecies)
      .then(setCounts)
      .catch(() => {
        // As the current app: on a failure the fold stays empty, with no message.
      });
  }, []);
  return (
    <details id="quantas">
      <summary className={controls.summary}>Quantas espécies o app reconhece</summary>
      <div className={`${styles.explanation} explica`}>
        {counts && <SpeciesCountText counts={counts} />}
      </div>
    </details>
  );
}
