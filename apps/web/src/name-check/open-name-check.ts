// The entries of "Conferir um nome": the search, from "Mais", and "Só conferir o nome", which
// already knows the species.

import { createElement } from 'react';
import { loadAppSpecies } from '@/lib/app-species';
import { openSheet } from '@/listening/bridge';
import { NameSearchSheet } from './NameSearchSheet';
import { NotYetSheet, SaidSheet, saidOf } from './SaidSheet';

/** sci: straight to that species ("Só conferir o nome"). */
export function openNameCheck(sci?: string): void {
  if (!sci) {
    openSheet(createElement(NameSearchSheet));
    return;
  }
  loadAppSpecies().then(
    (species) => {
      const i = species.findIndex((one) => one.sci === sci);
      openSheet(
        i < 0
          ? createElement(NotYetSheet, { sci })
          : createElement(SaidSheet, { said: saidOf([i], sci, species), species }),
      );
    },
    (error: unknown) => console.error(error),
  );
}
