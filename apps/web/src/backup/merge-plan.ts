// Decides what comes in, without touching anything: what is already here wins, and only what is
// empty gets filled. The rules are "Obrigações de quem importa", of the spec of the export.

import type { Preferences } from '@/preferences/preferences';
import type { ImportBatch, Link } from '@/storage/import.ts';
import type { readEverything } from '@/storage/read.ts';
import type { EncounterData, RecordData, StoreName } from '@/storage/types.ts';
import type { ValidBackup } from './validate';

export type Print = { corte: string; inteira: string };

export type Current = Awaited<ReturnType<typeof readEverything>> & {
  /** Of the photos here that may be the same as one in the file. */
  prints: ReadonlyMap<number, Print>;
  /** The preferences that were already chosen here. */
  stored: ReadonlySet<string>;
  covers: Record<string, number | 'app'>;
};

/** Of the items of the file: how many come in and how many were already here. */
export type Count = { total: number; added: number; here: number };

export type PlanCounts = Record<StoreName | 'covers', Count>;

export type MergePlan = {
  batch: ImportBatch;
  counts: PlanCounts;
  /** Scientific names. */
  lessonsLeftOut: string[];
  /** What waits for all the parts to be chosen together, and is not here yet. */
  waiting: { photos: number; species: string[] };
  covers: Record<string, Link | 'app'>;
  preferences: Partial<Preferences>;
};

type Row = { key: IDBValidKey; value: unknown };

const recordId = (value: Omit<RecordData, 'fotos'>) =>
  JSON.stringify([value.quando, value.origem, value.duracao, value.titulo ?? '']);
const meetingId = (value: { sci: string; quando: number }) =>
  JSON.stringify([value.sci, value.quando]);

/**
 * Pairs the items of the file with those here of the same identity, in the order of the keys:
 * the first with the first, and so on. Two items can be twins.
 */
function pairUp<B, D>(
  incoming: B[],
  here: D[],
  identity: { incoming(one: B): string; here(one: D): string },
): (D | undefined)[] {
  const groups = new Map<string, D[]>();
  for (const one of here) {
    const id = identity.here(one);
    const group = groups.get(id);
    if (group) {
      group.push(one);
    } else {
      groups.set(id, [one]);
    }
  }
  const used = new Map<string, number>();
  return incoming.map((one) => {
    const id = identity.incoming(one);
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    return groups.get(id)?.[n];
  });
}

const byKey = (rows: Row[]) =>
  [...rows].sort((a, b) => (a.key as number) - (b.key as number)) as Row[];

const photosOf = (row: Row) => (row.value as RecordData).fotos ?? [];

/** Finds for each photo of the file the one here, or puts it among those to add. */
function photoResolver(backup: ValidBackup, current: Current, owned: ReadonlySet<number>) {
  const inFile = new Map(backup.photos.map((one) => [one.key, one]));
  const links = new Map<number, Link>();
  const claimed = new Set<number>();
  const added: ImportBatch['photos'] = [];
  const samePrint = new Map<string, number[]>();
  for (const { key } of byKey(current.fotos)) {
    const print = current.prints.get(key as number);
    if (print) {
      const id = `${print.corte} ${print.inteira}`;
      samePrint.set(id, [...(samePrint.get(id) ?? []), key as number]);
    }
  }
  return {
    added,
    links,
    /** The same photo at the same place of a record that is already here. */
    claim(key: number, id: number) {
      claimed.add(id);
      links.set(key, { existing: id });
    },
    /** `free`: not one that a record here already owns. */
    resolve(key: number, free = false): Link | null {
      const known = links.get(key);
      const photo = inFile.get(key);
      if (known || !photo) {
        return known ?? null;
      }
      const print = `${photo.print.corte} ${photo.print.inteira}`;
      const same = samePrint.get(print)?.find((id) => !claimed.has(id) && !(free && owned.has(id)));
      let link: Link;
      if (same !== undefined) {
        claimed.add(same);
        link = { existing: same };
      } else if (photo.value) {
        link = { added: added.length };
        added.push(photo.value);
      } else {
        return null;
      }
      links.set(key, link);
      return link;
    },
  };
}

export function planMerge(backup: ValidBackup, current: Current): MergePlan {
  const deviceRecords = byKey(current.fichas);
  const recordIds = new Set(deviceRecords.map((one) => one.key as number));
  const photoIds = new Set(current.fotos.map((one) => one.key as number));
  const soundIds = new Set(current.sons.map((one) => one.key as number));
  const owned = new Set(
    deviceRecords.flatMap((one) => photosOf(one).map((photo) => photo.id as number)),
  );
  const photos = photoResolver(backup, current, owned);
  const batch: ImportBatch = {
    photos: photos.added,
    records: [],
    sounds: [],
    encounters: [],
    lessons: [],
    taught: [],
    links: { recordPhotos: [], encounters: [] },
  };

  const pairs = pairUp(backup.records, deviceRecords, {
    incoming: (one) => recordId(one.value),
    here: (one) => recordId(one.value as RecordData),
  });
  // The photos at the same place of a record that is here are claimed before any is matched.
  const inRecords = new Set<number>();
  backup.records.forEach((record, i) => {
    const here = pairs[i];
    record.photos.forEach((photo, index) => {
      if (typeof photo.id !== 'number') {
        return;
      }
      inRecords.add(photo.id);
      const id = here && photosOf(here)[index]?.id;
      if (typeof id === 'number' && photoIds.has(id)) {
        photos.claim(photo.id, id);
      }
    });
  });

  const recordLinks = new Map<number, Link>();
  backup.records.forEach((record, i) => {
    const here = pairs[i];
    const sound = record.sound instanceof Blob ? record.sound : undefined;
    if (!here) {
      recordLinks.set(record.key, { added: batch.records.length });
      batch.records.push({
        value: record.value,
        ...(sound ? { sound } : {}),
        photos: record.photos.map(({ id, ...photo }) => ({
          ...photo,
          link: typeof id === 'number' ? photos.resolve(id, true) : null,
        })),
      });
      return;
    }
    const key = here.key as number;
    recordLinks.set(record.key, { existing: key });
    if (sound && !soundIds.has(key)) {
      batch.sounds.push({ record: key, sound });
    }
    record.photos.forEach((photo, index) => {
      if (typeof photo.id !== 'number' || typeof photosOf(here)[index]?.id !== 'string') {
        return;
      }
      const link = photos.resolve(photo.id, true);
      if (link) {
        batch.links.recordPhotos.push({ record: key, index, photo: link });
      }
    });
  });

  const meetings = pairUp(backup.encounters, byKey(current.encontros), {
    incoming: (one) => meetingId(one.value),
    here: (one) => meetingId(one.value as EncounterData),
  });
  backup.encounters.forEach(({ value }, i) => {
    const { gravacao, foto, ...data } = value;
    const record = () =>
      typeof gravacao === 'number' ? (recordLinks.get(gravacao) ?? null) : null;
    const photo = () => (foto === undefined ? null : photos.resolve(foto));
    const here = meetings[i];
    if (!here) {
      batch.encounters.push({ value: data, record: record(), photo: photo() });
      return;
    }
    const now = here.value as EncounterData;
    const empty = (id: unknown, ids: Set<number>) => typeof id !== 'number' || !ids.has(id);
    const toRecord = empty(now.gravacao, recordIds) ? record() : null;
    const toPhoto = empty(now.foto, photoIds) ? photo() : null;
    if (toRecord || toPhoto) {
      batch.links.encounters.push({
        encounter: here.key as number,
        ...(toRecord ? { record: toRecord } : {}),
        ...(toPhoto ? { photo: toPhoto } : {}),
      });
    }
  });

  // Lessons come in only for a species that has nothing here.
  const lessonsHere = current.licoes.map((one) => one.value as { sci: string; quando: number });
  const taughtHere = new Set(current.ensinadas.map((one) => one.key as string));
  const speciesHere = new Set([...taughtHere, ...lessonsHere.map((one) => one.sci)]);
  const known = pairUp(backup.lessons, lessonsHere, { incoming: meetingId, here: meetingId });
  const lessonsLeftOut = new Set<string>();
  backup.lessons.forEach((lesson, i) => {
    if (!speciesHere.has(lesson.sci)) {
      batch.lessons.push(lesson);
    } else if (!known[i]) {
      lessonsLeftOut.add(lesson.sci);
    }
  });
  batch.taught = backup.taught.filter((one) => !speciesHere.has(one.sci));

  const covers: MergePlan['covers'] = {};
  for (const [sci, chosen] of Object.entries(backup.covers)) {
    if (!Object.hasOwn(current.covers, sci)) {
      const link = chosen === 'app' ? chosen : photos.resolve(chosen);
      if (link) {
        covers[sci] = link;
      }
    }
  }

  // The photos that nothing uses come too.
  for (const { key } of backup.photos) {
    if (!inRecords.has(key)) {
      photos.resolve(key);
    }
  }

  const preferences = Object.fromEntries(
    Object.entries(backup.preferences).filter(([name]) => !current.stored.has(name)),
  );
  const count = (total: number, added: number, here = total - added): Count => ({
    total,
    added,
    here,
  });
  const matched = (list: unknown[]) => list.filter(Boolean).length;
  const sounds = backup.records.filter((one) => one.sound && one.sound !== 'missing');
  const soundsHere = backup.records.filter((one, i) => {
    const key = pairs[i]?.key as number | undefined;
    return one.sound && key !== undefined && soundIds.has(key);
  });
  return {
    batch,
    counts: {
      fichas: count(backup.records.length, batch.records.length, matched(pairs)),
      sons: count(
        sounds.length,
        batch.sounds.length + batch.records.filter((one) => one.sound).length,
        soundsHere.length,
      ),
      fotos: count(
        backup.photos.length,
        batch.photos.length,
        [...photos.links.values()].filter((link) => 'existing' in link).length,
      ),
      encontros: count(backup.encounters.length, batch.encounters.length, matched(meetings)),
      licoes: count(backup.lessons.length, batch.lessons.length, matched(known)),
      ensinadas: count(backup.taught.length, batch.taught.length),
      covers: count(Object.keys(backup.covers).length, Object.keys(covers).length),
    },
    lessonsLeftOut: [...lessonsLeftOut].sort(),
    waiting: {
      photos: backup.photos.filter((one) => one.split && !photos.links.has(one.key)).length,
      species: backup.heldSpecies.filter((sci) => !speciesHere.has(sci)),
    },
    covers,
    preferences,
  };
}

export function bringsNothing({ batch, covers, preferences }: MergePlan): boolean {
  const lists = [
    batch.photos,
    batch.records,
    batch.sounds,
    batch.encounters,
    batch.lessons,
    batch.taught,
    batch.links.recordPhotos,
    batch.links.encounters,
    Object.keys(covers),
    Object.keys(preferences),
  ];
  return lists.every((list) => !list.length);
}
