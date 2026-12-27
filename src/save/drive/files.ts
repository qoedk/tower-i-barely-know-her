import { checkFile, FILE_LIMIT, type Bytes } from './format';

const FILE_NAME = 'Tower.towersave';
const ACCEPT = '.towersave';
const pickerTypes = [{ description: 'Tower', accept: { 'application/octet-stream': [ACCEPT] } }];
type Permission = { mode: 'readwrite' };
export interface DriveHandle extends FileSystemFileHandle {
  requestPermission?: (mode: Permission) => Promise<PermissionState>;
  queryPermission?: (mode: Permission) => Promise<PermissionState>;
}
type Pickers = {
  showOpenFilePicker?: (options: { types: typeof pickerTypes; multiple: false }) => Promise<DriveHandle[]>;
  showSaveFilePicker?: (options: { types: typeof pickerTypes; suggestedName: string }) => Promise<DriveHandle>;
};
export class FileConflict extends Error {}
export const canOpen = (): boolean => window.isSecureContext && !!(window as Pickers).showOpenFilePicker;
export const canSave = (): boolean => window.isSecureContext && !!(window as Pickers).showSaveFilePicker;
export const cancelled = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

export async function readFile(file: File): Promise<Bytes> {
  if (file.size > FILE_LIMIT) throw new Error('size');
  const bytes = new Uint8Array(await file.arrayBuffer());
  checkFile(bytes);
  return bytes;
}

export async function pickExisting(): Promise<{ bytes: Bytes; handle: DriveHandle }> {
  const [handle] = await (window as Pickers).showOpenFilePicker!({ types: pickerTypes, multiple: false });
  if (!handle) throw new Error('picker');
  return { handle, bytes: await readFile(await handle.getFile()) };
}

async function assertUnchanged(handle: DriveHandle, expected: Bytes | null): Promise<void> {
  const file = await handle.getFile();
  if (file.size !== (expected?.length ?? 0) || (expected && !equalBytes(new Uint8Array(await file.arrayBuffer()), expected))) {
    throw new FileConflict();
  }
}

/** A save picker can target an existing file. Only a new empty destination is acceptable there.
 * Re-read the selected file just before commit. Cloud clients outside the origin do not honour Web Locks. */
export async function replaceFile(handle: DriveHandle, expected: Bytes | null, bytes: Bytes, active: () => boolean): Promise<void> {
  checkFile(bytes);
  const write = async (): Promise<void> => {
    if (!active()) throw new Error('closed');
    await assertUnchanged(handle, expected);
    const options = { keepExistingData: false, mode: 'exclusive' as const };
    const stream = await handle.createWritable(options);
    try {
      await stream.write(bytes);
      await assertUnchanged(handle, expected);
      if (!active()) throw new Error('closed');
      await stream.close();
    } catch (e) {
      try { await stream.abort(); } catch { /* the stream may already have closed */ }
      throw e;
    }
    await assertUnchanged(handle, bytes);
  };
  if (!navigator.locks) {
    if (expected) throw new FileConflict();
    return write();
  }
  await navigator.locks.request('tibkh:drive-save', { ifAvailable: true }, async lock => {
    if (!lock) throw new FileConflict();
    await write();
  });
}

export async function pickNew(bytes: Bytes, active: () => boolean): Promise<DriveHandle> {
  const handle = await (window as Pickers).showSaveFilePicker!({ types: pickerTypes, suggestedName: FILE_NAME });
  await replaceFile(handle, null, bytes, active);
  return handle;
}

/** Called only from the player's button. A browser download alone proves nothing about the destination. */
export function download(bytes: Bytes): void {
  checkFile(bytes);
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = FILE_NAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
