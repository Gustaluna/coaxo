'use client';

// "Sapos em (lugar)" of umGrupo() of grupos.js.

import { useState } from 'react';
import { useNavigation } from '@/frame/navigation';
import type { AppSpecies } from '@/lib/app-species';
import { readPreferences } from '@/preferences/preferences';
import { readRegion } from '@/region/region';
import { Portrait } from '@/species/Portrait';
import { Block } from './Block';
import { type Group, groupOf } from './group-of';
import * as texts from './group-texts';
import styles from './groups.module.css';

const LIMIT = 12;

/** Up to 12 species of the group expected at the chosen place; nothing without any. */
export function RegionStrip({ group }: { group: Group }) {
  // Read once: a count that ends with the page open does not change it.
  const [{ place, species }] = useState(() => ({
    place: readPreferences().lugar,
    species: (readRegion()?.here ?? [])
      .filter((one) => one.situation === 'esperada' && groupOf(one.species.grupo) === group)
      .slice(0, LIMIT)
      .map((one) => one.species),
  }));
  if (!place || !species.length) {
    return null;
  }
  return <Strip title={`${texts.PLURALS[group]} em ${place.nome}`} species={species} />;
}

function Strip({ title, species }: { title: string; species: AppSpecies[] }) {
  const { open } = useNavigation();
  return (
    <Block title={title}>
      <ul className={`${styles.region} regiao`}>
        {species.map(({ sci, pop, grupo, inat }) => (
          <li key={sci}>
            <button type="button" data-sci={sci} onClick={() => open('especie', { sci })}>
              <Portrait sci={sci} group={grupo} inat={inat} />
              <span>{pop || <i>{sci}</i>}</span>
            </button>
          </li>
        ))}
      </ul>
    </Block>
  );
}
