'use client';

// mostrarAchados() of app.js: what was heard so far, under the drawing of the sound. A row that did
// not change is not made again: that would blink its photo and stop the screen reader.

import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Chance,
  candidateChance,
  loadRuler,
  type Ruler,
  songChance,
} from '@/certainty/chance';
import type { Listed } from '@/certainty/decider';
import { useNavigation } from '@/frame/navigation';
import { type AppSpecies, loadAppSpecies } from '@/lib/app-species';
import { SpeciesRow } from '@/species/SpeciesRow';
import { situationsNow } from './data';
import styles from './found.module.css';
import { nextRows, type RowKey } from './found-rows';
import type { Found } from './session';

/** chanceDoCanto() over what the decider lists: it names the similar ones by number. */
function chanceOf(finding: Listed, species: AppSpecies[], ruler: Ruler | null): Chance {
  const name = (i: number) => (species[i] as AppSpecies).sci;
  return songChance({ ...finding, sci: name(finding.i), rivais: finding.rivais.map(name) }, ruler);
}

type RowProps = {
  species: AppSpecies;
  chance: Chance;
  situation: string | null;
  /** The numbers of the similar species, as text, so that the row knows when they changed. */
  rivals: string;
  all: AppSpecies[];
};

const Row = memo(
  function Row({ species, chance, situation, rivals, all }: RowProps) {
    const { open } = useNavigation();
    const others = rivals ? rivals.split(',').slice(0, 3).map(Number) : [];
    return (
      <>
        <SpeciesRow species={species} chance={chance} situation={situation} />
        {others.length > 0 && (
          <p className={`${styles.rivals} rivais`}>
            {'Também pode ser '}
            {others.map((j, k) => {
              const other = all[j] as AppSpecies;
              return (
                <Fragment key={other.sci}>
                  {k > 0 && ' ou '}
                  <button
                    type="button"
                    data-sci={other.sci}
                    onClick={() => open('especie', { sci: other.sci })}
                  >
                    {other.pop || <i>{other.sci}</i>}
                  </button>
                </Fragment>
              );
            })}
          </p>
        )}
      </>
    );
  },
  // The same percentage and similar ones: nothing is drawn again.
  (before, next) =>
    before.species === next.species &&
    before.chance.pct === next.chance.pct &&
    before.rivals === next.rivals,
);

function useLists(): { species: AppSpecies[]; ruler: Ruler | null } | null {
  const [lists, setLists] = useState<{ species: AppSpecies[]; ruler: Ruler | null } | null>(null);
  useEffect(() => {
    Promise.all([loadAppSpecies(), loadRuler()]).then(
      ([species, ruler]) => setLists({ species, ruler }),
      (error: unknown) => console.error(error),
    );
  }, []);
  return lists;
}

/** session: grows at each listening, which starts with an empty list. */
export function FoundList({
  found,
  session,
  className,
}: {
  found: Found;
  session: number;
  className: string;
}) {
  const lists = useLists();
  const previous = useRef<{ session: number; rows: RowKey[] }>({ session, rows: [] });
  const rows = useMemo(() => {
    const kept = previous.current.session === session ? previous.current.rows : [];
    previous.current = { session, rows: nextRows(kept, found) };
    return previous.current.rows;
  }, [found, session]);

  const content = () => {
    if (!lists) {
      return null;
    }
    const { species, ruler } = lists;
    const situations = situationsNow(species);
    return rows.map((key) => {
      const doubt = key.startsWith('d');
      const i = Number(doubt ? key.slice(1) : key);
      const finding = doubt ? undefined : found.list.find((one) => one.i === i);
      const one = species[i] as AppSpecies;
      const chance = finding
        ? chanceOf(finding, species, ruler)
        : candidateChance(found.guesses?.indexOf(i) ?? 0, ruler);
      const rivals = finding?.rivais.join(',') ?? '';
      return (
        <li
          key={key}
          data-i={key}
          className={
            doubt
              ? `${styles.row} ${styles.doubt} duvida`
              : `${styles.row} ${finding?.cantando ? `${styles.singing} canta` : ''}`
          }
        >
          <Row
            // As app.js: a new percentage makes the row again, so its ring does not slide to it.
            key={`${chance.pct},${rivals}`}
            species={one}
            chance={chance}
            situation={finding ? finding.situacao : (situations?.[i] ?? null)}
            rivals={rivals}
            all={species}
          />
        </li>
      );
    });
  };
  return (
    <ol className={className} id="achados" aria-live="polite">
      {content()}
    </ol>
  );
}
