'use client';

// The map of abrirPagina() in pagina.js: what goes in "Onde ocorre", after its title. First
// version: the places of the parts, with nothing drawn yet.

import type { ReactNode } from 'react';
import type { Place } from '@/lib/place';
import type { Dossier } from '@/species/dossier';

export function SpeciesMap({
  dossier,
  children,
}: {
  dossier: Dossier;
  place: Place | null;
  children: ReactNode;
}): ReactNode {
  return (
    <>
      <div className="mapa">
        <canvas
          key={dossier.sci}
          data-mapa=""
          role="img"
          aria-label="Mapa de onde a espécie ocorre"
        />
      </div>
      <ul data-legenda="" />
      {children}
      <p data-fontemapa="" />
    </>
  );
}
