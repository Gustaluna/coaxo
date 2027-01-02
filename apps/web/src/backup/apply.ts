// Writes what the plan decided: one transaction for the database and, once it is complete, the
// covers and the preferences, which live in localStorage.

import { addCovers, readCovers } from '@/album/covers';
import { type Preferences, savePreference } from '@/preferences/preferences';
import { isRegionReady, updateRegion } from '@/region/region';
import { importBatch, type Link } from '@/storage/import.ts';
import { readEverything } from '@/storage/read.ts';
import type { Photo } from '@/storage/types.ts';
import { crc32Of } from './crc32';
import { type Current, type MergePlan, type Print, planMerge } from './merge-plan';
import type { ValidBackup } from './validate';

export type ImportSummary = Pick<MergePlan, 'counts' | 'lessonsLeftOut' | 'waiting'>;

const chosenHere = (name: string): boolean => {
  try {
    return localStorage.getItem(`coaxo-${name}`) !== null;
  } catch {
    // A browser that forbids the storage keeps nothing either.
    return false;
  }
};

const sizeOf = (print: string) => Number(print.split('-')[0]);

/** CRC only of the photos here with the size of one in the file. */
export async function readCurrent(backup: ValidBackup): Promise<Current> {
  const everything = await readEverything();
  const sizes = new Set(
    backup.photos.map(({ print }) => `${sizeOf(print.corte)} ${sizeOf(print.inteira)}`),
  );
  const prints = new Map<number, Print>();
  for (const { key, value } of everything.fotos) {
    const { corte, inteira } = (value ?? {}) as Partial<Photo>;
    if (corte instanceof Blob && inteira instanceof Blob) {
      if (sizes.has(`${corte.size} ${inteira.size}`)) {
        prints.set(key as number, {
          corte: `${corte.size}-${await crc32Of(corte)}`,
          inteira: `${inteira.size}-${await crc32Of(inteira)}`,
        });
      }
    }
  }
  const stored = new Set(Object.keys(backup.preferences).filter(chosenHere));
  return { ...everything, prints, stored, covers: readCovers() };
}

async function apply(backup: ValidBackup): Promise<ImportSummary> {
  // Read again and planned again: what was shown may be old by now.
  const plan = planMerge(backup, await readCurrent(backup));
  const ids = await importBatch(plan.batch);
  const number = (link: Link) => ('existing' in link ? link.existing : ids.photos[link.added]);
  addCovers(
    Object.fromEntries(
      Object.entries(plan.covers).map(([sci, link]) => [
        sci,
        link === 'app' ? link : (number(link) as number),
      ]),
    ),
  );
  for (const [name, value] of Object.entries(plan.preferences)) {
    if (!chosenHere(name)) {
      savePreference(name as keyof Preferences, value as never);
    }
  }
  // A place that came in: count the region again, as when it is chosen. Before the model is open,
  // the first count reads it in its turn. Not waited for: the album is already saved.
  if (plan.preferences.lugar !== undefined && isRegionReady()) {
    void updateRegion();
  }
  const { counts, lessonsLeftOut, waiting } = plan;
  return { counts, lessonsLeftOut, waiting };
}

let last: Promise<unknown> = Promise.resolve();

/** One import at a time: two that planned together would add everything twice. */
export function applyBackup(backup: ValidBackup): Promise<ImportSummary> {
  const next = last.then(() => apply(backup));
  last = next.catch(() => undefined);
  return next;
}
