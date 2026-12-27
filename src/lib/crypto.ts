/**
 * Encryption for the vault and for backups.
 * PBKDF2-SHA256 turns the passphrase into a key; AES-256-GCM encrypts and
 * authenticates, so a wrong passphrase and a tampered file both fail to open.
 */
const ITERATIONS = 600_000;
const MAX_ITERATIONS = 5_000_000;

export interface Sealed {
  enc: true;
  v: 1;
  iter: number;
  salt: string;
  iv: string;
  data: string;
}
export interface VaultKey {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
  iter: number;
}

const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export async function deriveKey(passphrase: string, salt = random(16), iter = ITERATIONS): Promise<VaultKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt, iter };
}

export async function seal(value: unknown, k: VaultKey): Promise<Sealed> {
  const iv = random(12); // a fresh nonce every time: reusing one breaks GCM
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    k.key,
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return {
    enc: true,
    v: 1,
    iter: k.iter,
    salt: toB64(k.salt),
    iv: toB64(iv),
    data: toB64(new Uint8Array(data)),
  };
}

/** Opens something sealed with a key that is already at hand. */
export async function unseal(box: Sealed, k: VaultKey): Promise<unknown> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(box.iv) },
    k.key,
    fromB64(box.data),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

export async function open(box: Sealed, passphrase: string): Promise<{ value: unknown; key: VaultKey }> {
  // The file is untrusted: refuse parameters that would freeze the device.
  if (!Number.isInteger(box.iter) || box.iter < 1 || box.iter > MAX_ITERATIONS) throw new Error('bad-file');
  const key = await deriveKey(passphrase, fromB64(box.salt), box.iter);
  return { value: await unseal(box, key), key };
}

export const isSealed = (x: unknown): x is Sealed =>
  !!x &&
  typeof x === 'object' &&
  (x as Sealed).enc === true &&
  ['salt', 'iv', 'data'].every((f) => typeof (x as unknown as Record<string, unknown>)[f] === 'string');
