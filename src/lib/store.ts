import { deriveKey, isSealed, open, seal, unseal, type VaultKey } from './crypto.ts';
import type { Photos, State } from './types.ts';
import { toState } from './validate.ts';

/**
 * The only place that reads or writes saved data. One IndexedDB record holds
 * the state and each board photo has its own, so typing a note never rewrites
 * the pictures. All of them are encrypted when a passphrase is set.
 * The key lives in memory only and is dropped when the planner locks.
 */
declare const __DEMO__: boolean;
const DEMO = typeof __DEMO__ !== 'undefined' && __DEMO__;
const STATE = 'state';
const PHOTO = 'photo:';

let key: VaultKey | null = null;
let chain: Promise<unknown> = Promise.resolve();
const demoPhotos = new Map<string, string>();

const db = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('ren-2027', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('vault');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * Only the window that opened the planner last may write. The mark is shared by
 * every window, so one that was asleep in the background cannot wake up later
 * and put old data on top of new.
 */
const OWNER_MARK = 'ren-owner';
const me = crypto.randomUUID();
export const claim = () => localStorage.setItem(OWNER_MARK, me);
const isOwner = () => localStorage.getItem(OWNER_MARK) === me;

/** Runs one transaction and resolves only once it is committed. */
async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  if (mode === 'readwrite' && !isOwner()) throw new Error('not-owner');
  const database = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction('vault', mode);
      const request = work(tx.objectStore('vault'));
      tx.oncomplete = () => resolve(request?.result as T);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    database.close();
  }
}

/** Writes run one after another, so an older save can never land on top of a newer one. */
function queue<T>(job: () => Promise<T>): Promise<T> {
  const result = chain.then(job);
  chain = result.catch(() => undefined);
  return result;
}

const wrap = (value: unknown, k: VaultKey | null) => (k ? seal(value, k) : Promise.resolve(value));
const read = (name: string) => run<unknown>('readonly', (s) => s.get(name));

export type Loaded = { kind: 'new' } | { kind: 'locked' } | { kind: 'open'; state: State };

export async function load(): Promise<Loaded> {
  const record = await read(STATE);
  if (record === undefined) return { kind: 'new' };
  return isSealed(record) ? { kind: 'locked' } : { kind: 'open', state: toState(record) };
}

export async function unlock(passphrase: string): Promise<State> {
  const record = await read(STATE);
  if (!isSealed(record)) throw new Error('bad-file');
  const opened = await open(record, passphrase);
  key = opened.key;
  return toState(opened.value);
}

export function save(state: State): Promise<void> {
  if (DEMO) return Promise.resolve();
  const k = key;
  return queue(async () => {
    const record = await wrap(state, k);
    await run('readwrite', (s) => s.put(record, STATE));
  });
}

export function savePhoto(id: string, data: string): Promise<void> {
  if (DEMO) {
    demoPhotos.set(id, data);
    return Promise.resolve();
  }
  const k = key;
  return queue(async () => {
    const record = await wrap(data, k);
    await run('readwrite', (s) => s.put(record, PHOTO + id));
  });
}

/** Resolves to undefined when the photo is missing or cannot be read. */
export async function loadPhoto(id: string): Promise<string | undefined> {
  if (DEMO) return demoPhotos.get(id);
  const k = key;
  const record = await read(PHOTO + id);
  if (typeof record === 'string') return record;
  if (!isSealed(record) || !k) return undefined;
  const data = await unseal(record, k).catch(() => undefined);
  return typeof data === 'string' ? data : undefined;
}

export async function loadPhotos(ids: string[]): Promise<Photos> {
  const found = await Promise.all(ids.map(async (id) => [id, await loadPhoto(id)] as const));
  return Object.fromEntries(found.filter((e): e is [string, string] => e[1] !== undefined));
}

/** Replaces everything in one transaction: either all of it is written or none. */
function writeAll(state: State, photos: Photos, k: VaultKey | null): Promise<void> {
  return queue(async () => {
    const records: [string, unknown][] = [[STATE, await wrap(state, k)]];
    for (const [id, data] of Object.entries(photos)) records.push([PHOTO + id, await wrap(data, k)]);
    await run('readwrite', (s) => {
      s.clear();
      for (const [name, record] of records) s.put(record, name);
    });
  });
}

export const hasLock = () => key !== null;
export const forgetKey = () => {
  key = null;
};

/** Turns encryption on, off, or over to a new passphrase, for the state and every photo together. */
export async function setPassphrase(passphrase: string | null, state: State, photos: string[]) {
  if (DEMO) return;
  await chain;
  const next = passphrase ? await deriveKey(passphrase) : null;
  const pictures = await loadPhotos(photos);
  // Never carry on with a picture that failed to load: the rewrite would lose it.
  if (Object.keys(pictures).length !== new Set(photos).size) throw new Error('photo-missing');
  const before = key;
  key = next; // anything saved from here on is queued after the rewrite, under the new key
  try {
    await writeAll(state, pictures, next);
  } catch (e) {
    key = before;
    throw e;
  }
}

export async function replaceAll(state: State, photos: Photos) {
  if (!DEMO) return writeAll(state, photos, key);
  demoPhotos.clear();
  for (const [id, data] of Object.entries(photos)) demoPhotos.set(id, data);
}

/** Deletes pictures that are no longer on the board. */
export function sweepPhotos(keep: string[]): Promise<void> {
  if (DEMO) return Promise.resolve();
  return queue(async () => {
    const wanted = new Set(keep.map((id) => PHOTO + id));
    const names = await run('readonly', (s) => s.getAllKeys());
    const old = names.filter((n) => typeof n === 'string' && n.startsWith(PHOTO) && !wanted.has(n));
    if (old.length) await run('readwrite', (s) => old.forEach((n) => s.delete(n)));
  });
}

/** Re-checks the passphrase before a sensitive change. */
export async function verify(passphrase: string): Promise<boolean> {
  const record = await read(STATE);
  if (!isSealed(record)) return false;
  return open(record, passphrase).then(
    () => true,
    () => false,
  );
}

export async function erase() {
  await chain;
  key = null;
  demoPhotos.clear();
  if (!DEMO) await run('readwrite', (s) => s.clear());
}
