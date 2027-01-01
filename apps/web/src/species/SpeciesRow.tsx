'use client';

// linha() and linhaDeFora() of app.js, without the confidence and the rarity.

import type { ReactNode } from 'react';
import { useNavigation } from '@/frame/navigation';
import { type AppSpecies, isInTesting } from '@/lib/app-species';
import controls from '@/styles/controls.module.css';
import { Portrait } from './Portrait';
import styles from './species-row.module.css';

function Row({
  sci,
  portrait,
  known = true,
  children,
}: {
  sci: string;
  portrait: ReactNode;
  known?: boolean;
  children: ReactNode;
}) {
  const { open } = useNavigation();
  return (
    <button
      type="button"
      className={`${styles.row} linha ${known ? '' : `${styles.unknown} sem-canto`}`}
      data-sci={sci}
      onClick={() => open('especie', { sci })}
    >
      {portrait}
      <span>{children}</span>
    </button>
  );
}

const NAME = `${controls.name} nome`;
const SUBTITLE = `${controls.subtitle} sub`;

export function SpeciesRow({ species }: { species: AppSpecies }): ReactNode {
  const { sci, pop, grupo, inat } = species;
  const testing = isInTesting(species) && (
    <em className={`${styles.testing} marca-teste`}>em teste</em>
  );
  return (
    <Row sci={sci} portrait={<Portrait sci={sci} group={grupo} inat={inat} />}>
      {pop ? (
        <>
          <span className={NAME}>{pop}</span>
          <span className={SUBTITLE}>
            <i>{sci}</i>
            {testing}
          </span>
        </>
      ) : (
        <>
          <span className={NAME}>
            <i>{sci}</i>
          </span>
          <span className={SUBTITLE}>
            {grupo}
            {testing}
          </span>
        </>
      )}
    </Row>
  );
}

/** A species that is not in the model: known only by photo, or not yet. */
export function OtherSpeciesRow({
  sci,
  family,
  byPhoto,
}: {
  sci: string;
  family: string;
  byPhoto: boolean;
}): ReactNode {
  return (
    <Row sci={sci} portrait={<Portrait sci={sci} />} known={byPhoto}>
      <span className={NAME}>
        <i>{sci}</i>
      </span>
      {/* One text node, as in the current app. */}
      <span className={SUBTITLE}>
        {`${family}, ${byPhoto ? 'só pela foto' : 'o app ainda não reconhece'}`}
      </span>
    </Row>
  );
}
