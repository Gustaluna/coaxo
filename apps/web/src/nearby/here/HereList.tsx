'use client';

// The inside of #perto in "Aqui" (abrir() of perto.js). Simple version of P1: names only, which
// P2 turns into the chips, blocks and cards of the current app.

import type { ReactNode } from 'react';
import { useNavigation } from '@/frame/navigation';
import controls from '@/styles/controls.module.css';
import type { GroupFilter, HereProps } from './types';

const GROUPS: [GroupFilter, string][] = [
  ['todos', 'Todos'],
  ['Perereca', 'Pererecas'],
  ['Rã', 'Rãs'],
  ['Sapo', 'Sapos'],
  ['faltam', 'Faltam no álbum'],
];

export function HereList({
  here,
  album,
  group,
  onGroup,
}: HereProps & { group: GroupFilter; onGroup(group: GroupFilter): void }): ReactNode {
  const { open } = useNavigation();
  const shown = here.filter(({ species }) => {
    if (group === 'todos') {
      return true;
    }
    return group === 'faltam' ? !album.has(species.sci) : species.grupo === group;
  });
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
      <ul className="bichos">
        {shown.map(({ species }) => (
          <li key={species.sci} className="bicho">
            <button
              type="button"
              className={controls.textLink}
              data-sci={species.sci}
              onClick={() => open('especie', { sci: species.sci })}
            >
              {species.pop || species.sci}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
