/** Only bundled in the dedicated worker. Use libsodium for randomness, derivation and all encryption. */
import sodium from 'libsodium-wrappers-sumo';
import {
  checkFile, goodPassword, obviousPassword, recoveryDigits, CONTEXT_BYTES, FILE_LIMIT, HEADER_BYTES, ID_BYTES,
  KEY_BYTES, MAGIC, NONCE_BYTES, OVERHEAD, PRESET, SALT_BYTES, WRAP_BYTES, type Bytes, type Proof, type Snapshot,
} from './format';

const utf = new TextEncoder();
const decode = new TextDecoder('utf-8', { fatal: true });
const role = { password: utf.encode('password'), recovery: utf.encode('recovery'), body: utf.encode('body') };
export const ready = sodium.ready;
const random = (n: number): Uint8Array => sodium.randombytes_buf(n);
const validId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
type Slot = { key: Uint8Array; header: Uint8Array };

function join(...fields: Uint8Array[]): Bytes {
  const out = new Uint8Array(fields.reduce((size, field) => size + field.length, 0));
  let offset = 0;
  for (const field of fields) { out.set(field, offset); offset += field.length; }
  return out;
}

function passwordKey(password: string, salt: Uint8Array): Uint8Array {
  if (!goodPassword(password)) throw new Error('password');
  const bytes = utf.encode(password.normalize('NFC'));
  try {
    return sodium.crypto_pwhash(KEY_BYTES, bytes, salt, 3, 64 * 1024 * 1024, sodium.crypto_pwhash_ALG_ARGON2ID13);
  } finally { sodium.memzero(bytes); }
}

function seal(message: Uint8Array, key: Uint8Array, context: Uint8Array): Bytes {
  const nonce = random(NONCE_BYTES);
  return join(nonce, sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(message, context, null, nonce, key));
}

function open(box: Uint8Array, key: Uint8Array, context: Uint8Array): Uint8Array {
  return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
    null, box.subarray(NONCE_BYTES), context, box.subarray(0, NONCE_BYTES), key,
  );
}

export function encrypt(slot: Slot, progress: string, parent: string | null): Snapshot {
  if (parent !== null && !validId(parent)) throw new Error('revision');
  const head = sodium.to_hex(random(ID_BYTES));
  const message = utf.encode(JSON.stringify({ version: 1, head, parent, progress }));
  try {
    if (message.length + OVERHEAD > FILE_LIMIT) throw new Error('size');
    return { bytes: join(slot.header, seal(message, slot.key, join(role.body, slot.header))), head };
  } finally { sodium.memzero(message); }
}

export function unlock(bytes: Bytes, proof: Proof): { slot: Slot; progress: string; head: string; parent: string | null } {
  checkFile(bytes);
  const context = bytes.subarray(0, CONTEXT_BYTES);
  const header = bytes.slice(0, HEADER_BYTES);
  const recovery = proof.method === 'recovery';
  const wrap = recovery ? sodium.from_hex(recoveryDigits(proof.secret)) : passwordKey(proof.secret, context.subarray(-SALT_BYTES));
  const offset = CONTEXT_BYTES + (recovery ? WRAP_BYTES : 0);
  let key: Uint8Array | undefined;
  let plain: Uint8Array | undefined;
  try {
    key = open(bytes.subarray(offset, offset + WRAP_BYTES), wrap, join(role[proof.method], context));
    plain = open(bytes.subarray(HEADER_BYTES), key, join(role.body, header));
    const data: unknown = JSON.parse(decode.decode(plain));
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 ||
        !('head' in data) || !validId(data.head) || !('parent' in data) || !(data.parent === null || validId(data.parent)) ||
        !('progress' in data) || typeof data.progress !== 'string') throw new Error('payload');
    return { slot: { key, header }, progress: data.progress, head: data.head, parent: data.parent };
  } catch {
    if (key) sodium.memzero(key);
    throw new Error('authentication');
  } finally {
    if (plain) sodium.memzero(plain);
    sodium.memzero(wrap);
  }
}

export function forget(slot: Slot): void { sodium.memzero(slot.key); }

/** Re-key from the authenticated current revision. Never trust a replacement profile supplied alongside it. */
export function create(password: string, source: { progress: string } | { bytes: Bytes; proof: Proof }): { slot: Slot; snapshot: Snapshot; recovery: string; progress: string } {
  if (!goodPassword(password) || obviousPassword(password)) throw new Error('password');
  let progress: string;
  let parent: string | null = null;
  if ('proof' in source) {
    const current = unlock(source.bytes, source.proof);
    forget(current.slot);
    progress = current.progress;
    parent = current.head;
  } else {
    progress = source.progress;
  }
  const salt = random(SALT_BYTES);
  // A new generation has no stable public identifier tying it to previous copies.
  const context = join(MAGIC, Uint8Array.of(PRESET), random(ID_BYTES), salt);
  const wrap = passwordKey(password, salt);
  const recovery = random(KEY_BYTES);
  const key = random(KEY_BYTES);
  try {
    const header = join(context, seal(key, wrap, join(role.password, context)), seal(key, recovery, join(role.recovery, context)));
    const snapshot = encrypt({ header, key }, progress, parent);
    const printed = sodium.to_hex(recovery).toUpperCase().match(/.{8}/g)!.join('-');
    // Reopen the exact bytes both ways before offering a file or switching away from the previous keys.
    for (const proof of [{ method: 'password', secret: password }, { method: 'recovery', secret: printed }] as const) {
      const check = unlock(snapshot.bytes, proof);
      forget(check.slot);
      if (check.progress !== progress || check.head !== snapshot.head || check.parent !== parent) throw new Error('verify');
    }
    return { slot: { header, key }, snapshot, recovery: printed, progress };
  } catch {
    sodium.memzero(key);
    throw new Error('create');
  } finally {
    sodium.memzero(recovery);
    sodium.memzero(wrap);
  }
}
