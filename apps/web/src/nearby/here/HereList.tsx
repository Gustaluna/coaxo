'use client';

// The inside of #perto in "Aqui" (abrir() of perto.js): the group chips and the blocks of cards.

import type { ReactNode } from 'react';
import type { Here } from '@/region/region';
import controls from '@/styles/controls.module.css';
import { HereCard } from './HereCard';
import styles from './here.module.css';
import type { GroupFilter, HereProps } from './types';

const GROUPS: [GroupFilter, string][] = [
  ['todos', 'Todos'],
  ['Perereca', 'Pererecas'],
  ['Rã', 'Rãs'],
  ['Sapo', 'Sapos'],
  ['faltam', 'Faltam no álbum'],
];

// How many of the expected ones go under "As mais prováveis agora".
const MOST_LIKELY = 12;

export function HereList({
  here,
  album,
  group,
  onGroup,
}: HereProps & { group: GroupFilter; onGroup(group: GroupFilter): void }): ReactNode {
  // The group is compared exactly: "Sapos" does not show a "Sapinho".
  const shown = here.filter(({ species }) => {
    if (group === 'todos') {
      return true;
    }
    return group === 'faltam' ? !album.has(species.sci) : species.grupo === group;
  });
  const expected = shown.filter((one) => one.situation === 'esperada');
  const uncommon = shown.filter((one) => one.situation !== 'esperada');

  const block = (title: string, text: string, list: Here[]) =>
    list.length > 0 && (
      <section>
        <h2>{title}</h2>
        {text && <p className={`${controls.soft} suave`}>{text}</p>}
        <ul className={`${styles.cards} bichos`}>
          {list.map((one) => (
            <HereCard key={one.species.sci} {...one} found={album.has(one.species.sci)} />
          ))}
        </ul>
      </section>
    );

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: the same elements as perto.js */}
      <div className={`${controls.chips} fichas`} role="group" aria-label="Filtrar">
        {GROUPS.map(([name, label]) => (
          <button
            key={name}
            type="button"
            data-grupo={name}
            aria-pressed={name === group}
            onClick={() => onGroup(name)}
          >
            {label}
          </button>
        ))}
      </div>
      {block('As mais prováveis agora', '', expected.slice(0, MOST_LIKELY))}
      {block('Também vivem por aqui', '', expected.slice(MOST_LIKELY))}
      {block(
        'Incomuns por aqui',
        'Podem aparecer, mas desconfie: confirme com mais cuidado.',
        uncommon,
      )}
      {shown.length === 0 && (
        <p className={`${controls.empty} ${styles.none} vazio`}>
          {group === 'faltam'
            ? 'Você já encontrou todas. Que coleção!'
            : 'Nenhuma espécie deste grupo por aqui.'}
        </p>
      )}
    </>
  );
}
