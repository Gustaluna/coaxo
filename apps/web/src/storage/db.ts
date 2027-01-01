// The only opening of the database (gravacoes.js). Nothing outside this folder touches it.
// These files import nothing from outside but types, and name each other with ".ts": the browser
// tests load them in a page as they are, without the types.

import type { StoreName } from './types.ts';

const NAME = 'coaxo';
// The current app asks for 3: a higher number here would stop it from opening the database.
const VERSION = 3;

export const STORES: readonly StoreName[] = [
  'fichas',
  'sons',
  'fotos',
  'encontros',
  'licoes',
  'ensinadas',
];

let connection: Promise<IDBDatabase> | null = null;

let newer = false;
let told = false;
const listeners = new Set<() => void>();

function tell(): void {
  const [listener] = listeners;
  if (newer && !told && listener) {
    told = true;
    listener();
  }
}

/** Calls once, even if it already happened: the database was made by a newer version. */
export function onNewerDatabase(listener: () => void): () => void {
  listeners.add(listener);
  tell();
  return () => {
    listeners.delete(listener);
  };
}

// The same steps as gravacoes.js, so that either app can be the one that creates the database.
function upgrade(database: IDBDatabase, from: number): void {
  const create = (name: StoreName, options?: IDBObjectStoreParameters) =>
    database.createObjectStore(name, options);
  if (from < 1) {
    create('fichas', { keyPath: 'id', autoIncrement: true });
    create('sons');
  }
  if (from < 2) {
    create('licoes', { keyPath: 'id', autoIncrement: true });
    create('ensinadas', { keyPath: 'sci' });
  }
  if (from < 3) {
    create('encontros', { keyPath: 'id', autoIncrement: true });
    create('fotos', { autoIncrement: true });
  }
}

/** The connection kept, or a new one. A failed, blocked or closed one is forgotten. */
function open(): Promise<IDBDatabase> {
  if (connection) {
    return connection;
  }
  const opening = new Promise<IDBDatabase>((done, fail) => {
    const request = indexedDB.open(NAME, VERSION);
    let blocked = false;
    request.onupgradeneeded = ({ oldVersion }) => upgrade(request.result, oldVersion);
    request.onblocked = () => {
      blocked = true;
      fail(new Error('feche as outras abas do Coaxo'));
    };
    request.onerror = () => {
      if (request.error?.name === 'VersionError') {
        newer = true;
        tell();
      }
      fail(request.error);
    };
    request.onsuccess = () => {
      const database = request.result;
      // Who asked was already told that it failed.
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => {
        database.close();
        forget(opening);
      };
      database.onclose = () => forget(opening);
      done(database);
    };
  });
  connection = opening;
  // Any failure, indexedDB.open() throwing included: the next call tries again.
  opening.catch(() => forget(opening));
  return opening;
}

function forget(opening: Promise<IDBDatabase>): void {
  if (connection === opening) {
    connection = null;
  }
}

/** A transaction that has not done anything yet, on a connection that is alive. */
async function begin(stores: readonly StoreName[], mode: IDBTransactionMode) {
  const opening = open();
  const database = await opening;
  try {
    return database.transaction(stores, mode);
  } catch (error) {
    if ((error as DOMException).name !== 'InvalidStateError') {
      throw error;
    }
    // The browser closed the connection. Nothing was started, so trying again writes once.
    forget(opening);
    return (await open()).transaction(stores, mode);
  }
}

/** The answer of one request, inside a transaction. */
export function answer<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
}

/**
 * One action, one transaction: resolves with what `work` gives once the transaction is complete,
 * and a failure anywhere undoes all of it. `work` may only wait for answer() of its own requests,
 * or the browser closes the transaction under it.
 */
export async function transaction<T>(
  stores: readonly StoreName[],
  mode: IDBTransactionMode,
  work: (transaction: IDBTransaction) => Promise<T>,
): Promise<T> {
  const current = await begin(stores, mode);
  return new Promise((done, fail) => {
    let value: T;
    let failure: unknown;
    current.oncomplete = () => done(value);
    current.onabort = () => fail(failure ?? current.error);
    work(current).then(
      (result) => {
        value = result;
      },
      (error: unknown) => {
        failure = error;
        try {
          current.abort();
        } catch {
          // A request that failed has already aborted it.
        }
      },
    );
  });
}
