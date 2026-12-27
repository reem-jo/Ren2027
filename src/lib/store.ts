import { deriveKey, isSealed, open, seal, type VaultKey } from './crypto.ts';
import type { State } from './types.ts';
import { toState } from './validate.ts';

/**
 * The only place that reads or writes saved data. One IndexedDB record holds
 * the state: encrypted when a passphrase is set, plain when it is not.
 * The key lives in memory only and is dropped when the planner locks.
 */
declare const __DEMO__: boolean;
const DEMO = typeof __DEMO__ !== 'undefined' && __DEMO__;

let key: VaultKey | null = null;
let chain: Promise<unknown> = Promise.resolve();

const db = () =>
  new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('ren-2027', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('vault');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((ok, no) => {
      const t = d.transaction('vault', mode);
      const r = f(t.objectStore('vault'));
      t.oncomplete = () => ok(r.result); // resolve once the write is committed
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally {
    d.close();
  }
}

export type Loaded = { kind: 'new' } | { kind: 'locked' } | { kind: 'open'; state: State };

export async function load(): Promise<Loaded> {
  if (DEMO) return { kind: 'new' };
  const rec = await run<unknown>('readonly', (s) => s.get('state'));
  if (rec === undefined) return { kind: 'new' };
  return isSealed(rec) ? { kind: 'locked' } : { kind: 'open', state: toState(rec) };
}

export async function unlock(passphrase: string): Promise<State> {
  const rec = await run<unknown>('readonly', (s) => s.get('state'));
  if (!isSealed(rec)) throw new Error('bad-file');
  const r = await open(rec, passphrase);
  key = r.key;
  return toState(r.value);
}

/** Writes run one after another, so an older save can never land on top of a newer one. */
export function save(state: State): Promise<void> {
  if (DEMO) return Promise.resolve();
  const k = key;
  const job = chain.then(async () => {
    const rec = k ? await seal(state, k) : state;
    await run('readwrite', (s) => s.put(rec, 'state'));
  });
  chain = job.catch(() => undefined);
  return job;
}

export const hasLock = () => key !== null;
export const forgetKey = () => {
  key = null;
};

export async function setPassphrase(passphrase: string | null, state: State) {
  const before = key;
  key = passphrase ? await deriveKey(passphrase) : null;
  try {
    await save(state);
  } catch (e) {
    key = before;
    throw e;
  }
}

/** Re-checks the passphrase before a sensitive change. */
export async function verify(passphrase: string): Promise<boolean> {
  const rec = await run<unknown>('readonly', (s) => s.get('state'));
  if (!isSealed(rec)) return false;
  try {
    await open(rec, passphrase);
    return true;
  } catch {
    return false;
  }
}

export async function erase() {
  await chain;
  key = null;
  if (!DEMO) await run('readwrite', (s) => s.clear());
}
