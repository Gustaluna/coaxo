// The three paragraphs that contarEspecies() of app.js writes.

import type { ReactNode } from 'react';
import { formatCount } from '@/lib/text';
import type { SpeciesCounts } from './species-count';

export function SpeciesCountText({ counts }: { counts: SpeciesCounts }): ReactNode {
  const { countryName, song, photo, either } = counts;
  return (
    <>
      <p>
        <b>Pelo canto:</b>
        {` ${formatCount(song.total)}. ${countryName}: ${formatCount(song.country)}. Do total, ${formatCount(song.wellKnown)} ele aprendeu com 10 amostras ou mais. Com ${formatCount(song.single)}, aprendidas com uma gravação só, nunca passa de “talvez”. As outras aparecem como “em teste”.`}
      </p>
      <p>
        <b>Pela foto:</b>
        {` ${formatCount(photo.total)}. ${countryName}: ${formatCount(photo.country)}.`}
      </p>
      <p>
        <b>Por um dos dois:</b>
        {` ${formatCount(either.total)} das ${formatCount(either.world)} que existem. ${countryName}: ${formatCount(either.country)} de ${formatCount(either.countryWorld)}.`}
      </p>
    </>
  );
}
