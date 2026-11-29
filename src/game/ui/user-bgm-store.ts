/**
 * Persistent storage for user-added BGM tracks using IndexedDB, with automatic in-memory session fallback
 * when IndexedDB is unavailable or restricted (for example on some `file://` or private-browsing contexts).
 *
 * Pure binary storage (`ArrayBuffer` + metadata): zero network calls, zero `localStorage` quota usage.
 */

export const USER_BGM_DB_NAME = 'qroker.user-bgm';
export const USER_BGM_STORE_NAME = 'tracks';
export const USER_BGM_ID_PREFIX = 'user:';

/** Safety ceiling (30 MB) to prevent accidental browser memory exhaustion on huge uncompressed files. */
export const MAX_USER_BGM_BYTES = 30 * 1024 * 1024;
export const MAX_USER_BGM_MB = 30;

export interface StoredUserBgm {
  readonly id: string;
  readonly name: string;
  readonly mimeType: string;
  readonly data: ArrayBuffer;
  readonly addedAt: number;
}

export interface UserBgmSaveResult {
  /** True when stored durably in IndexedDB; false when kept for the current session only. */
  readonly durable: boolean;
}

export interface UserBgmStore {
  list(): Promise<readonly StoredUserBgm[]>;
  put(record: StoredUserBgm): Promise<UserBgmSaveResult>;
  remove(id: string): Promise<void>;
  /** True when currently backed by durable IndexedDB (not session-only fallback). */
  isDurable(): boolean;
}

/** Formats a user filename into a clean track display name without extension. */
export function userTrackDisplayName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const cleaned = stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : 'Custom BGM';
}

/** Creates a stable unique track ID prefixed with `user:` so user tracks never collide with bundled tracks. */
export function makeUserTrackId(fileName: string, timestamp: number, existingIds: ReadonlySet<string>): string {
  const stem = userTrackDisplayName(fileName)
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'track';
  let candidate = `${USER_BGM_ID_PREFIX}${stem}-${timestamp.toString(36)}`;
  let suffix = 1;
  while (existingIds.has(candidate)) {
    candidate = `${USER_BGM_ID_PREFIX}${stem}-${timestamp.toString(36)}-${suffix++}`;
  }
  return candidate;
}

/** Session-only in-memory store (used in tests and as fallback when IndexedDB is unavailable). */
export function memoryUserBgmStore(initial: readonly StoredUserBgm[] = []): UserBgmStore {
  const items = new Map<string, StoredUserBgm>();
  for (const item of initial) items.set(item.id, item);

  return {
    list: async () => [...items.values()].sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id)),
    put: async (record) => {
      items.set(record.id, record);
      return { durable: false };
    },
    remove: async (id) => {
      items.delete(id);
    },
    isDurable: () => false,
  };
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const request = factory.open(USER_BGM_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(USER_BGM_STORE_NAME)) {
          db.createObjectStore(USER_BGM_STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
      request.onblocked = () => reject(new Error('IndexedDB open blocked'));
    } catch (error) {
      reject(error);
    }
  });
}

function runTransaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(USER_BGM_STORE_NAME, mode);
      const store = tx.objectStore(USER_BGM_STORE_NAME);
      const req = work(store);
      let result: T;
      req.onsuccess = () => {
        result = req.result;
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    } catch (error) {
      reject(error);
    }
  });
}

function isValidStoredRecord(raw: unknown): raw is StoredUserBgm {
  if (typeof raw !== 'object' || raw === null) return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.startsWith(USER_BGM_ID_PREFIX) &&
    typeof r.name === 'string' &&
    typeof r.mimeType === 'string' &&
    r.data instanceof ArrayBuffer &&
    r.data.byteLength > 0 &&
    typeof r.addedAt === 'number' &&
    Number.isFinite(r.addedAt)
  );
}

/**
 * Browser IndexedDB-backed store for user BGM tracks.
 * If IndexedDB is absent or any open/read/write fails (e.g., restricted `file://` or private mode),
 * transparently degrades to the in-memory session store without throwing.
 */
export function browserUserBgmStore(factory?: IDBFactory | null): UserBgmStore {
  const fallback = memoryUserBgmStore();
  const idb: IDBFactory | null =
    factory !== undefined
      ? factory
      : typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
        ? (globalThis.indexedDB ?? null)
        : null;

  if (!idb) return fallback;

  let dbPromise: Promise<IDBDatabase | null> | null = null;
  let durable = true;

  function getDb(): Promise<IDBDatabase | null> {
    if (!durable) return Promise.resolve(null);
    if (dbPromise === null) {
      dbPromise = openDatabase(idb!).catch(() => {
        durable = false;
        return null;
      });
    }
    return dbPromise;
  }

  return {
    async list(): Promise<readonly StoredUserBgm[]> {
      const db = await getDb();
      if (!db) return fallback.list();
      try {
        const raw = await runTransaction<unknown[]>(db, 'readonly', (store) => store.getAll());
        const valid = (Array.isArray(raw) ? raw : []).filter(isValidStoredRecord);
        return valid.sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id));
      } catch {
        durable = false;
        return fallback.list();
      }
    },
    async put(record: StoredUserBgm): Promise<UserBgmSaveResult> {
      // Keep a session copy in fallback as well so even a mid-session DB failure loses nothing.
      await fallback.put(record);
      const db = await getDb();
      if (!db) return { durable: false };
      try {
        await runTransaction(db, 'readwrite', (store) => store.put(record));
        return { durable: true };
      } catch {
        durable = false;
        return { durable: false };
      }
    },
    async remove(id: string): Promise<void> {
      await fallback.remove(id);
      const db = await getDb();
      if (!db) return;
      try {
        await runTransaction(db, 'readwrite', (store) => store.delete(id));
      } catch {
        durable = false;
      }
    },
    isDurable: () => durable,
  };
}
