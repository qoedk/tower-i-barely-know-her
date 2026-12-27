import type { SaveBackend } from './backend';

/** Storage keys (the backend adds its own prefix). */
export const KEYS = {
  settings: 'settings',
  profile: (slot: number): string => `profile.${slot}`,
  /** The run log of the profile in that slot (decision 51). */
  runs: (slot: number): string => `runs.${slot}`,
  backup: (key: string): string => `${key}.bak`,
  /** The unreadable text is kept aside rather than thrown away, in case it can be rescued by hand. */
  corrupt: (key: string): string => `${key}.corrupt`,
};

/** Unsupported versions and denied reads must never trigger automatic repair. */
export type ReadStatus = 'ok' | 'empty' | 'restored' | 'lost' | 'newer' | 'unavailable';
interface ReadResult<T> {
  value: T | null;
  status: ReadStatus;
  /** Exact primary bytes at read time. A later write must still match them. */
  original: string | null;
}

export function newerSave(text: string | null, version: number, runVersion?: number): boolean {
  if (text === null) return false;
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== 'object') return false;
    if ('version' in value && typeof value.version === 'number' && value.version > version) return true;
    const run = 'run' in value ? value.run : null;
    return runVersion !== undefined && !!run && typeof run === 'object' && 'v' in run && typeof run.v === 'number' && run.v > runVersion;
  } catch {
    return false;
  }
}

function decodeText<T>(text: string | null, decode: (raw: unknown) => T | null): T | null {
  if (text === null) return null;
  try {
    return decode(JSON.parse(text));
  } catch {
    return null;
  }
}

function matches(backend: SaveBackend, key: string, value: string | null): boolean {
  return backend.get(key) === value && !backend.readFailed;
}

/** Read a key, falling back to its backup (§17). Keep the source if repair is unavailable. */
export function readSave<T>(backend: SaveBackend, key: string, decode: (raw: unknown) => T | null, version?: number, runVersion?: number): ReadResult<T> {
  const main = backend.get(key);
  const unreadable = { value: null, status: 'unavailable', original: main } as const;
  if (backend.readFailed) return unreadable;
  const backupKey = KEYS.backup(key);
  const backup = backend.get(backupKey);
  if (backend.readFailed) return unreadable;
  if (version !== undefined && (newerSave(main, version, runVersion) || newerSave(backup, version, runVersion))) {
    return { value: null, status: 'newer', original: main };
  }
  if (main === null && backup === null) return { value: null, status: 'empty', original: null };
  const value = decodeText(main, decode);
  if (value !== null) return { value, status: 'ok', original: main };
  const restored = decodeText(backup, decode);
  if (!matches(backend, key, main) || !matches(backend, backupKey, backup)) return unreadable;
  const damaged = main ?? (restored === null ? backup : null);
  if (damaged !== null) {
    backend.set(KEYS.corrupt(key), damaged);
    // Keep the only remaining copy if the rescue key could not be written.
    if (!matches(backend, KEYS.corrupt(key), damaged) && restored === null) return unreadable;
  }
  if (restored !== null && backup !== null) {
    backend.set(key, backup);
    if (!matches(backend, key, backup)) return { ...unreadable, value: restored };
    return { value: restored, status: 'restored', original: backup };
  }
  backend.remove(key);
  backend.remove(backupKey);
  if (!matches(backend, key, null) || !matches(backend, backupKey, null)) return unreadable;
  return { value: null, status: 'lost', original: null };
}

/** Give the primary record priority over the optional backup and verify the actual stored text. */
export function writeSave<T>(backend: SaveBackend, key: string, value: T, decode: (raw: unknown) => T | null, expected: string | null): boolean {
  const text = JSON.stringify(value);
  if (!matches(backend, key, expected)) return false;
  if (expected === text) return true;
  backend.set(key, text);
  if (!matches(backend, key, text)) return false;
  if (expected !== null && decodeText(expected, decode) !== null) backend.set(KEYS.backup(key), expected);
  return true;
}

/**
 * Keep the old log and backup until the primary write succeeds. On deletion remove them first
 * so that a surviving backup cannot bring the deleted profile back. Roll back on a failed cleanup
 * when the slot is still ours. LocalStorage cannot make several keys atomic across tabs.
 */
export function replaceProfile(backend: SaveBackend, slot: number, expected: string | null, replacement: string | null): boolean {
  const key = KEYS.profile(slot);
  const saved = new Map<string, string>();
  if (!matches(backend, key, expected)) return false;
  for (const other of [KEYS.runs(slot), KEYS.backup(key), KEYS.corrupt(key)]) {
    const text = backend.get(other);
    if (backend.readFailed) return false;
    if (text !== null) saved.set(other, text);
  }
  if (replacement !== null) {
    if (!matches(backend, key, expected)) return false;
    backend.set(key, replacement);
    if (!matches(backend, key, replacement)) return false;
  }
  const rollback = (): false => {
    if (replacement !== null && matches(backend, key, replacement)) {
      if (expected === null) backend.remove(key);
      else backend.set(key, expected);
    }
    if (matches(backend, key, expected)) {
      for (const [other, text] of saved) if (matches(backend, other, null)) backend.set(other, text);
    }
    return false;
  };
  for (const [other, text] of saved) {
    if (!matches(backend, other, text)) return rollback();
    backend.remove(other);
    if (!matches(backend, other, null)) return rollback();
  }
  if (replacement !== null) return matches(backend, key, replacement);
  if (!matches(backend, key, expected)) return false;
  backend.remove(key);
  return matches(backend, key, null) || rollback();
}
