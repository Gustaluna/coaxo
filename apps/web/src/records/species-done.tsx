// The species of a record and what can be done with each: feitos() of registro.js.

import type { Chance } from '@/certainty/chance';
import type { AppSpecies } from '@/lib/app-species';
import { PhotoOnlyRow, SpeciesRow } from '@/species/SpeciesRow';
import type { Encounter } from '@/storage/types.ts';
import controls from '@/styles/controls.module.css';
import type { OpenRecord } from './loose-records';
import type { Found, RecordActions } from './RecordBody';
import { isOwn } from './record-text';

export type Shared = {
  record: OpenRecord['record'];
  species: Map<string, AppSpecies>;
  encounters: Encounter[];
  actions: RecordActions;
};

export const QUIET = `${controls.quiet} quieto`;
export const LINK = `${controls.textLink} ligado`;

export function Row({
  sci,
  species,
  chance,
  situation,
}: {
  sci: string;
  species: Map<string, AppSpecies>;
  chance: Chance;
  situation: string | null;
}) {
  const known = species.get(sci);
  return known ? (
    <SpeciesRow species={known} chance={chance} situation={situation} />
  ) : (
    <PhotoOnlyRow sci={sci} chance={chance} situation={situation} />
  );
}

/** What can be done with each species of a record. */
export function Done({
  record,
  encounters,
  actions,
  sci,
  how,
  chance,
}: Shared & { sci: string; how: Found; chance: Chance }) {
  const pasted = encounters.some((one) => one.gravacao === record.id && one.sci === sci);
  const times = encounters.filter((one) => one.sci === sci).length;
  const bySong = how.includes('canto');
  return (
    <div className={`${controls.doneRow} feitos`}>
      {isOwn(record) &&
        (pasted ? (
          <button
            type="button"
            className={LINK}
            data-fig={sci}
            onClick={() => actions.openSticker(sci)}
          >
            {`No álbum${times > 1 ? `, ${times} encontros` : ''}`}
          </button>
        ) : (
          <button
            type="button"
            className={`${LINK} ${controls.strong} forte`}
            data-colar={sci}
            data-como={how}
            data-pct={chance.pct}
            data-texto={chance.texto}
            onClick={() => actions.paste(sci, how, chance)}
          >
            Colar no álbum
          </button>
        ))}
      {bySong ? (
        <button
          type="button"
          className={LINK}
          data-comparar={sci}
          onClick={() => actions.compare(sci)}
        >
          Comparar os cantos
        </button>
      ) : (
        <button
          type="button"
          className={LINK}
          data-sci={sci}
          onClick={() => actions.openSpecies(sci)}
        >
          Ver e ouvir
        </button>
      )}
    </div>
  );
}
