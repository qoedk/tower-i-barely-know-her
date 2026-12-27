/** Fixed sizes for .towersave v1. A file cannot request a more expensive KDF or supply its own algorithm. */
export const FILE_LIMIT = 256 * 1024;
export const MIN_PASSWORD = 15;
export const MAX_PASSWORD = 256;
export const KEY_BYTES = 32;
export const SALT_BYTES = 16;
export const NONCE_BYTES = 24;
export const ID_BYTES = 16;
export const MAGIC = new TextEncoder().encode('TOWSAVE1');
export const PRESET = 1;
const TAG_BYTES = 16;
export const CONTEXT_BYTES = MAGIC.length + 1 + ID_BYTES + SALT_BYTES;
export const WRAP_BYTES = NONCE_BYTES + KEY_BYTES + TAG_BYTES;
export const HEADER_BYTES = CONTEXT_BYTES + 2 * WRAP_BYTES;
export const OVERHEAD = HEADER_BYTES + NONCE_BYTES + TAG_BYTES;

export type Bytes = Uint8Array<ArrayBuffer>;
export type Proof = { method: 'password' | 'recovery'; secret: string };
export type Snapshot = { bytes: Bytes; head: string };

export function checkFile(bytes: Uint8Array): void {
  if (bytes.length <= OVERHEAD || bytes.length > FILE_LIMIT || bytes[MAGIC.length] !== PRESET ||
      !MAGIC.every((n, i) => bytes[i] === n)) throw new Error('format');
}

export function goodPassword(value: string): boolean {
  const size = Array.from(value.normalize('NFC')).length;
  return size >= MIN_PASSWORD && size <= MAX_PASSWORD && value.trim().length > 0 && !/[\uD800-\uDFFF]/u.test(value);
}

/** Offline check for obvious repeats, sequences and the game title. Never send a password to a lookup service.
 * Apply only to new passwords so a stricter check cannot lock a player out of an existing file. */
export function obviousPassword(value: string): boolean {
  const lower = value.normalize('NFKC').trim().toLowerCase();
  const compact = lower.replace(/[\s.,!_…-]/g, '');
  if (compact === 'toweribarelyknowher' || /^(password|letmein|qwerty|welcome|changeme)\d*$/.test(compact)) return true;
  if (['0123456789', '9876543210', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm']
    .some(sequence => sequence.repeat(Math.ceil(lower.length / sequence.length) + 1).includes(lower))) return true;
  return /^(.{1,12})\1+$/u.test(lower);
}

/** Spaces and grouping dashes are for transcription. A missing digit must never be guessed. */
export function recoveryDigits(value: string): string {
  const digits = value.replace(/[\s-]/g, '').toLowerCase();
  if (digits.length !== KEY_BYTES * 2 || !/^[0-9a-f]+$/.test(digits)) throw new Error('key');
  return digits;
}

export interface Commands {
  open: { input: { bytes: Bytes; proof: Proof }; result: { head: string; progress: string } };
  setup: {
    input: { password: string; source: { progress: string } | { bytes: Bytes; proof: Proof } };
    result: { snapshot: Snapshot; recovery: string; progress: string };
  };
  write: { input: { progress: string; parent: string }; result: Snapshot };
}
export type Request = { [K in keyof Commands]: { id: number; op: K; input: Commands[K]['input'] } }[keyof Commands];
export type Reply = { id: number; result?: Commands[keyof Commands]['result'] };
