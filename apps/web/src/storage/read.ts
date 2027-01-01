// Everything that is read from the database.

import { answer, STORES, transaction } from './db.ts';
import type { Encounter, Lesson, Photo, StoredRecord, StoreName, TaughtSpecies } from './types.ts';

function read<T>(store: StoreName, request: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return transaction([store], 'readonly', (current) =>
    answer(request(current.objectStore(store)) as IDBRequest<T>),
  );
}

const all = <T>(store: StoreName) => read<T[]>(store, (one) => one.getAll());

/** The newest first. */
export async function listRecords(): Promise<StoredRecord[]> {
  return (await all<StoredRecord>('fichas')).reverse();
}

export function readRecord(id: number): Promise<StoredRecord | undefined> {
  return read('fichas', (store) => store.get(id));
}

export function readSound(id: number): Promise<Blob | undefined> {
  return read('sons', (store) => store.get(id));
}

export function readPhoto(id: number): Promise<Photo | undefined> {
  return read('fotos', (store) => store.get(id));
}

export function listEncounters(): Promise<Encounter[]> {
  return all('encontros');
}

export function listLessons(): Promise<Lesson[]> {
  return all('licoes');
}

export function listTaught(): Promise<TaughtSpecies[]> {
  return all('ensinadas');
}

/** retrato(): the six stores in one transaction, for the export and the import. */
export function readEverything(): Promise<
  Record<StoreName, { key: IDBValidKey; value: unknown }[]>
> {
  return transaction(STORES, 'readonly', async (current) => {
    const pending = STORES.map((name) => {
      const store = current.objectStore(name);
      return Promise.all([answer(store.getAllKeys()), answer(store.getAll())]);
    });
    const results = await Promise.all(pending);
    return Object.fromEntries(
      results.map(([keys, values], i) => [
        STORES[i],
        keys.map((key, n) => ({ key, value: values[n] as unknown })),
      ]),
    ) as Record<StoreName, { key: IDBValidKey; value: unknown }[]>;
  });
}
