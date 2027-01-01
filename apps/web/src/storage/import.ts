// Brings in what comes from an export file. Only adds: nothing here can name something on the
// device to change or delete.

import { answer, STORES, transaction } from './db.ts';
import type {
  EncounterData,
  LessonData,
  Photo,
  RecordData,
  RecordPhoto,
  StoreName,
  TaughtSpecies,
} from './types.ts';

/** What a link points to: something already on the device, or the n-th item added by this call. */
export type Link = { existing: number } | { added: number };

export type ImportBatch = {
  photos: Photo[];
  records: {
    value: Omit<RecordData, 'fotos'>;
    sound?: Blob;
    photos: (Omit<RecordPhoto, 'id'> & { link: Link | null })[];
  }[];
  /** The sound of a record that is already here without one. */
  sounds: { record: number; sound: Blob }[];
  encounters: {
    value: Omit<EncounterData, 'gravacao' | 'foto'>;
    record: Link | null;
    photo: Link | null;
  }[];
  lessons: LessonData[];
  taught: TaughtSpecies[];
};

/** null stays null: the number of the other device would point to something else here. */
function resolve(link: Link | null, added: number[]): number | null {
  if (!link) {
    return null;
  }
  if ('existing' in link) {
    return link.existing;
  }
  const id = added[link.added];
  if (id === undefined) {
    throw new Error(`no item ${link.added} in this import`);
  }
  return id;
}

function withoutId<T extends object>(value: T): T {
  const { id: _, ...rest } = value as T & { id?: unknown };
  return rest as T;
}

/** All or nothing. Gives the new numbers, in the order of the lists, for the covers. */
export function importBatch(
  batch: ImportBatch,
): Promise<{ photos: number[]; records: number[]; encounters: number[] }> {
  return transaction(STORES, 'readwrite', async (current) => {
    const add = async (name: StoreName, value: unknown, key?: IDBValidKey) =>
      (await answer(current.objectStore(name).add(value, key))) as number;
    const photos: number[] = [];
    const records: number[] = [];
    const encounters: number[] = [];

    for (const photo of batch.photos) {
      photos.push(await add('fotos', photo));
    }
    // A text id is a photo that is not on the device: the current app already deals with it.
    let lost = Date.now();
    for (const record of batch.records) {
      const fotos = record.photos.map(({ link, ...photo }): RecordPhoto => {
        const id = resolve(link, photos);
        lost += 1;
        return { ...photo, id: id ?? `solta${lost}` };
      });
      const value = withoutId(record.value);
      const id = await add('fichas', fotos.length ? { ...value, fotos } : value);
      records.push(id);
      if (record.sound) {
        await add('sons', record.sound, id);
      }
    }
    for (const { record, sound } of batch.sounds) {
      if (!(await answer(current.objectStore('fichas').count(record)))) {
        throw new Error(`no record ${record} to give a sound to`);
      }
      // add() refuses a record that already has one.
      await add('sons', sound, record);
    }
    for (const encounter of batch.encounters) {
      const gravacao = resolve(encounter.record, records);
      const foto = resolve(encounter.photo, photos);
      encounters.push(
        await add('encontros', {
          ...withoutId(encounter.value),
          ...(gravacao === null ? {} : { gravacao }),
          ...(foto === null ? {} : { foto }),
        }),
      );
    }
    for (const lesson of batch.lessons) {
      await add('licoes', withoutId(lesson));
    }
    // add() refuses a species that is already there.
    for (const species of batch.taught) {
      await add('ensinadas', species);
    }
    return { photos, records, encounters };
  });
}
