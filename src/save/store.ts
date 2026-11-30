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

/**
 * 'ok' loaded normally, 'empty' nothing stored, 'restored' the main copy was bad and the backup was used,
 * 'lost' both copies were bad and have been cleared.
 */
export type ReadStatus = 'ok' | 'empty' | 'restored' | 'lost';

function decodeText<T>(text: string | null, decode: (raw: unknown) => T | null): T | null {
  if (text === null) return null;
  try {
    return decode(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Read a key, falling back to its backup (§17). Never throws. */
export function readSave<T>(backend: SaveBackend, key: string, decode: (raw: unknown) => T | null): { value: T | null; status: ReadStatus } {
  const main = backend.get(key);
  const backup = backend.get(KEYS.backup(key));
  if (main === null && backup === null) return { value: null, status: 'empty' };
  const value = decodeText(main, decode);
  if (value !== null) return { value, status: 'ok' };
  if (main !== null) backend.set(KEYS.corrupt(key), main);
  const restored = decodeText(backup, decode);
  if (restored !== null && backup !== null) {
    backend.set(key, backup);
    return { value: restored, status: 'restored' };
  }
  backend.remove(key);
  backend.remove(KEYS.backup(key));
  return { value: null, status: 'lost' };
}

/** Write a key, first moving the copy it replaces into the backup if that copy is still good. */
export function writeSave<T>(backend: SaveBackend, key: string, value: T, decode: (raw: unknown) => T | null): void {
  const text = JSON.stringify(value);
  const prev = backend.get(key);
  if (prev === text) return;
  if (prev !== null && decodeText(prev, decode) !== null) backend.set(KEYS.backup(key), prev);
  backend.set(key, text);
}

export function removeSave(backend: SaveBackend, key: string): void {
  backend.remove(key);
  backend.remove(KEYS.backup(key));
  backend.remove(KEYS.corrupt(key));
}
