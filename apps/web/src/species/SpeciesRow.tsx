'use client';

// linha(), linhaDe() and linhaDeFora() of app.js.

import type { ReactNode } from 'react';
import type { Chance } from '@/certainty/chance';
import { useNavigation } from '@/frame/navigation';
import { type AppSpecies, isInTesting } from '@/lib/app-species';
import { RarityMark } from '@/region/RarityMark';
import controls from '@/styles/controls.module.css';
import { Portrait } from './Portrait';
import styles from './species-row.module.css';

/**
 * A line that is chosen instead of opening the page of its species. marks: attributes that take the
 * place of data-sci, as data-dito and data-era in the list of "Conferir um nome".
 */
export type RowPick = { marks: Record<string, string>; onPick(): void };

function Row({
  sci,
  pick,
  portrait,
  known = true,
  chance,
  children,
}: {
  sci: string;
  pick?: RowPick;
  portrait: ReactNode;
  known?: boolean;
  /** How much to trust a guess: the row then ends with the percentage and its words. */
  chance?: Chance | null;
  children: ReactNode;
}) {
  const { open } = useNavigation();
  return (
    <button
      type="button"
      className={`${styles.row} linha ${known ? '' : `${styles.unknown} sem-canto`}`}
      {...(pick ? pick.marks : { 'data-sci': sci })}
      data-grau={chance?.grau}
      onClick={pick ? pick.onPick : () => open('especie', { sci })}
    >
      {portrait}
      <span>{children}</span>
      {chance && (
        <span className={`${styles.measure} grau`}>
          <b>{`${chance.pct}%`}</b>
          {chance.texto}
        </span>
      )}
    </button>
  );
}

/** aro() of app.js: the ring around the picture closes as the certainty grows. */
function ring(chance: Chance | null | undefined): ReactNode {
  return (
    chance && (
      <svg className={`${styles.ring} aro`} viewBox="0 0 100 100" aria-hidden="true">
        <circle className={`${styles.bed} leito`} cx="50" cy="50" r="48" />
        <circle
          className={styles.part}
          data-parte=""
          cx="50"
          cy="50"
          r="48"
          pathLength="100"
          strokeDasharray={`${chance.pct} 100`}
        />
      </svg>
    )
  );
}

const NAME = `${controls.name} nome`;
const SUBTITLE = `${controls.subtitle} sub`;

type Guess = { chance?: Chance | null; situation?: string | null };

export function SpeciesRow({
  species,
  chance,
  situation = null,
  pick,
}: { species: AppSpecies; pick?: RowPick } & Guess): ReactNode {
  const { sci, pop, grupo, inat } = species;
  const marks = (
    <>
      {isInTesting(species) && <em className={`${styles.testing} marca-teste`}>em teste</em>}
      <RarityMark situation={situation} />
    </>
  );
  const portrait = (
    <Portrait sci={sci} group={grupo} inat={inat}>
      {ring(chance)}
    </Portrait>
  );
  return (
    <Row sci={sci} portrait={portrait} chance={chance} pick={pick}>
      {pop ? (
        <>
          <span className={NAME}>{pop}</span>
          <span className={SUBTITLE}>
            <i>{sci}</i>
            {marks}
          </span>
        </>
      ) : (
        <>
          <span className={NAME}>
            <i>{sci}</i>
          </span>
          <span className={SUBTITLE}>
            {grupo}
            {marks}
          </span>
        </>
      )}
    </Row>
  );
}

/** linhaDe() for a species the app does not know by song: only the photo found it. */
export function PhotoOnlyRow({
  sci,
  chance,
  situation = null,
}: { sci: string } & Guess): ReactNode {
  return (
    <Row sci={sci} portrait={<Portrait sci={sci}>{ring(chance)}</Portrait>} chance={chance}>
      <span className={NAME}>
        <i>{sci}</i>
      </span>
      <span className={SUBTITLE}>
        o app só a reconhece por foto
        <RarityMark situation={situation} />
      </span>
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
