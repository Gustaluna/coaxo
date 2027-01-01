// What the album screens read before drawing: the album, the species and the world.

import { loadData } from '@/lib/app-data';
import { loadAppSpecies } from '@/lib/app-species';
import { loadWorld } from '@/lib/world';
import { readRegion } from '@/region/region';
import { refreshAlbum } from './album-store';
import type { Sources } from './collection';

export async function loadSources(): Promise<Sources> {
  const [album, species, world, others] = await Promise.all([
    refreshAlbum(),
    loadAppSpecies(),
    loadWorld(),
    loadData<Sources['others']>('outras').catch((): Sources['others'] => ({})),
  ]);
  // Read after the waiting: the count of the place may have ended in the meantime.
  const region = readRegion();
  return {
    album,
    species: new Map(species.map((one) => [one.sci, one])),
    world,
    others,
    country: region?.country ?? null,
    here: (region?.here ?? []).map((one) => ({ sci: one.species.sci, situation: one.situation })),
  };
}
