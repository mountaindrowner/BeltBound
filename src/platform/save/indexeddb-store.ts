import type { SaveStore } from './save-store.ts';

const DB_NAME = 'beltborn';
const STORE = 'saves';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        // Resolve only once the transaction is durable, not when the request merely succeeds.
        tx.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('IndexedDB transaction failed'));
        };
      }),
  );
}

/** Browser save adapter. Not used for anything but save slots. */
export class IndexedDbSaveStore implements SaveStore {
  read(key: string): Promise<string | null> {
    return run<unknown>('readonly', (s) => s.get(key)).then((v) => (typeof v === 'string' ? v : null));
  }

  write(key: string, value: string): Promise<void> {
    return run('readwrite', (s) => s.put(value, key)).then(() => undefined);
  }

  remove(key: string): Promise<void> {
    return run('readwrite', (s) => s.delete(key)).then(() => undefined);
  }
}
