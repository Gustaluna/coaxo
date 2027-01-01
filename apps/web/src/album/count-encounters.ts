// contar() of album.js (10.3): the species already in the album count by themselves when the app
// hears them with certainty.

import { toast } from '@/listening/bridge';
import { listEncounters } from '@/storage/read.ts';
import type { Encounter, EncounterData } from '@/storage/types.ts';
import { addEncounter } from '@/storage/write.ts';
import { changeAlbum, loadAlbum } from './album-store';

/** Gives the encounters that the database confirmed. */
export async function countEncounters(candidates: EncounterData[]): Promise<Encounter[]> {
  await loadAlbum();
  // Read again before writing: the reading at the opening may have failed, and another tab may
  // have written since.
  let stored: Encounter[];
  try {
    stored = await listEncounters();
  } catch {
    toast('Não consegui ler o álbum agora. Tente de novo.');
    return [];
  }
  changeAlbum(() => stored);
  const wanted = candidates.filter(
    (one) =>
      stored.some((old) => old.sci === one.sci) &&
      !stored.some((old) => old.sci === one.sci && old.gravacao && old.gravacao === one.gravacao),
  );
  const saved: Encounter[] = [];
  for (const one of wanted) {
    try {
      saved.push(await addEncounter(one));
    } catch {
      // Not announced: only what the database confirmed.
    }
  }
  if (saved.length) {
    const ids = new Set(saved.map((one) => one.id));
    changeAlbum((old) => [...old.filter((one) => !ids.has(one.id)), ...saved]);
  }
  return saved;
}
