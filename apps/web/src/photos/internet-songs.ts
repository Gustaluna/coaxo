// cantosDe() of fotos.js: reference songs recorded by people, the species confirmed by others.

import { LICENSES } from '@/lib/photo-credits';
import { askInat, inatNumber } from './inat';

export type InternetSong = { url: string; lic: string; autor: string; onde: string; link: string };

const OPEN = Object.keys(LICENSES).join(',');

type Answer = {
  results: {
    id: number;
    place_guess?: string;
    user?: { name?: string; login?: string };
    sounds?: { license_code: string; file_url?: string }[];
  }[];
};

/** At most 3, only with an open license. Fails offline; `lic` is already the name to show. */
export async function loadInternetSongs(species: {
  sci: string;
  inat?: number;
}): Promise<InternetSong[]> {
  const id = await inatNumber(species);
  if (!id) {
    return [];
  }
  const { results } = await askInat<Answer>(
    `observations?taxon_id=${id}&sounds=true&quality_grade=research&sound_license=${OPEN}` +
      '&order_by=votes&per_page=4' +
      '&fields=(id:!t,place_guess:!t,user:(name:!t,login:!t),' +
      'sounds:(id:!t,license_code:!t,attribution:!t,file_url:!t))',
  );
  return results
    .flatMap((observation) => {
      const sound = observation.sounds?.find((one) => one.file_url && LICENSES[one.license_code]);
      if (!sound?.file_url) {
        return [];
      }
      const { user } = observation;
      return {
        url: sound.file_url,
        lic: LICENSES[sound.license_code] as string,
        autor: user?.name || user?.login || 'autor no iNaturalist',
        onde: observation.place_guess || 'lugar não informado',
        link: `https://www.inaturalist.org/observations/${observation.id}`,
      };
    })
    .slice(0, 3);
}
