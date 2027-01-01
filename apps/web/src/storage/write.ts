// Everything that changes the database. Each call is one transaction and resolves when it is
// complete: all of it is written, or nothing.

import { answer, transaction } from './db.ts';
import type {
  Encounter,
  EncounterData,
  Lesson,
  LessonData,
  Photo,
  RecordData,
  StoredRecord,
  StoreName,
  TaughtSpecies,
} from './types.ts';
import { without } from './without.ts';

/** Adds to a store and returns the number it got. */
async function add(current: IDBTransaction, store: StoreName, value: unknown): Promise<number> {
  return (await answer(current.objectStore(store).add(value))) as number;
}

function write<T>(store: StoreName, request: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return transaction([store], 'readwrite', (current) =>
    answer(request(current.objectStore(store)) as IDBRequest<T>),
  );
}

const remove = (store: StoreName, key: IDBValidKey) => write<void>(store, (one) => one.delete(key));

async function insert<T extends object>(store: StoreName, value: T): Promise<T & { id: number }> {
  const data = without(value, 'id');
  const id = await write<number>(store, (one) => one.add(data));
  return { ...data, id };
}

export function addRecord(record: RecordData, sound?: Blob): Promise<StoredRecord> {
  return transaction(['fichas', 'sons'], 'readwrite', async (current) => {
    const data = without(record, 'id');
    const id = await add(current, 'fichas', data);
    if (sound) {
      await answer(current.objectStore('sons').put(sound, id));
    }
    return { ...data, id };
  });
}

/** change is synchronous and gets a copy of what is stored now. null: the record is gone. */
export function changeRecord(
  id: number,
  change: (now: StoredRecord) => StoredRecord,
): Promise<StoredRecord | null> {
  return transaction(['fichas'], 'readwrite', async (current) => {
    const store = current.objectStore('fichas');
    const now = (await answer(store.get(id))) as StoredRecord | undefined;
    if (!now) {
      return null;
    }
    const next = { ...change(now), id };
    await answer(store.put(next));
    return next;
  });
}

/**
 * A photo-only record that gained its song: adds the new one, points the encounters to it and
 * deletes the old one, keeping the photos. The old id is a text when it never fit on the device.
 */
export function replaceRecord(
  oldId: number | string,
  record: RecordData,
  sound: Blob,
): Promise<StoredRecord> {
  return transaction(['fichas', 'sons', 'encontros'], 'readwrite', async (current) => {
    const data = without(record, 'id');
    const id = await add(current, 'fichas', data);
    await answer(current.objectStore('sons').put(sound, id));
    const encounters = current.objectStore('encontros');
    for (const encounter of (await answer(encounters.getAll())) as Encounter[]) {
      if (encounter.gravacao === oldId) {
        await answer(encounters.put({ ...encounter, gravacao: id }));
      }
    }
    if (typeof oldId === 'number') {
      await answer(current.objectStore('fichas').delete(oldId));
      await answer(current.objectStore('sons').delete(oldId));
    }
    return { ...data, id };
  });
}

/**
 * Deletes the record, its sound and its photos, except those that an encounter or another record
 * uses, or that are in `keep`.
 */
export function deleteRecord(id: number, keep: ReadonlySet<number>): Promise<void> {
  return transaction(['fichas', 'sons', 'fotos', 'encontros'], 'readwrite', async (current) => {
    const records = current.objectStore('fichas');
    const record = (await answer(records.get(id))) as StoredRecord | undefined;
    const encounters = (await answer(current.objectStore('encontros').getAll())) as Encounter[];
    const used = new Set<unknown>(encounters.map((one) => one.foto));
    for (const other of (await answer(records.getAll())) as StoredRecord[]) {
      if (other.id !== id) {
        for (const photo of other.fotos ?? []) {
          used.add(photo.id);
        }
      }
    }
    for (const photo of record?.fotos ?? []) {
      if (typeof photo.id === 'number' && !used.has(photo.id) && !keep.has(photo.id)) {
        await answer(current.objectStore('fotos').delete(photo.id));
      }
    }
    await answer(current.objectStore('sons').delete(id));
    await answer(records.delete(id));
  });
}

export function addPhoto(photo: Photo): Promise<number> {
  return write('fotos', (store) => store.add(photo));
}

export async function replacePhoto(id: number, photo: Photo): Promise<void> {
  await write('fotos', (store) => store.put(photo, id));
}

export function deletePhoto(id: number): Promise<void> {
  return remove('fotos', id);
}

export function addEncounter(encounter: EncounterData): Promise<Encounter> {
  return insert('encontros', encounter);
}

export function deleteEncounter(id: number): Promise<void> {
  return remove('encontros', id);
}

export function addLesson(lesson: LessonData): Promise<Lesson> {
  return insert('licoes', lesson);
}

export function deleteLesson(id: number): Promise<void> {
  return remove('licoes', id);
}

export async function saveTaught(species: TaughtSpecies): Promise<void> {
  await write('ensinadas', (store) => store.put(species));
}

export function deleteTaught(sci: string): Promise<void> {
  return remove('ensinadas', sci);
}
