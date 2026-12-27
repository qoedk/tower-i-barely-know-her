import { afterEach, expect, test, vi } from 'vitest';
import { FileConflict, readFile, replaceFile, type DriveHandle } from '../../src/save/drive/files';
import { FILE_LIMIT, MAGIC, OVERHEAD, PRESET, type Bytes } from '../../src/save/drive/format';

// File IO has its own failure modes. Stand-in bytes carry only a recognised header, never player data.
const example = (value: number): Bytes => {
  const bytes = new Uint8Array(OVERHEAD + 8).fill(value);
  bytes.set(MAGIC);
  bytes[MAGIC.length] = PRESET;
  return bytes;
};
const original = example(1);
const fresh = example(2);
const other = example(3);

function store() {
  const state = {
    file: original.slice(), open: 0, closed: 0, aborted: 0,
    onWrite: (): void => {}, onClose: (): void => {},
  };
  const handle = {
    getFile: async () => new File([state.file], 'sample.towersave'),
    createWritable: async ({ mode }: { mode: string }) => {
      expect(mode).toBe('exclusive');
      state.open++;
      let staged: Bytes;
      return {
        write: async (bytes: Bytes) => { staged = bytes.slice(); state.onWrite(); },
        close: async () => { state.closed++; state.file = staged; state.onClose(); },
        abort: async () => { state.aborted++; },
      };
    },
  } as unknown as DriveHandle;
  vi.stubGlobal('navigator', { locks: { request: async (_key: string, _options: object, f: (lock: object) => Promise<void>) => f({}) } });
  return { state, handle };
}

afterEach(() => vi.unstubAllGlobals());

test('a different file or a nonempty new destination never opens a writer', async () => {
  const { state, handle } = store();
  for (const expected of [null, other]) await expect(replaceFile(handle, expected, fresh, () => true)).rejects.toThrow(FileConflict);
  expect(state.open).toBe(0);
  expect(state.file).toEqual(original);
});

test('an interrupted update aborts the staged change and leaves the original alone', async () => {
  const { state, handle } = store();
  state.onWrite = () => { throw new DOMException('full', 'QuotaExceededError'); };
  await expect(replaceFile(handle, original, fresh, () => true)).rejects.toThrow();
  expect(state.aborted).toBe(1);
  expect(state.closed).toBe(0);
  expect(state.file).toEqual(original);
});

test('another writer or a lock during an update cancels the pending stream', async () => {
  const { state, handle } = store();
  let active = true;
  state.onWrite = () => { active = false; };
  await expect(replaceFile(handle, original, fresh, () => active)).rejects.toThrow();
  expect(state.file).toEqual(original);
  state.onWrite = () => { state.file = other.slice(); };
  await expect(replaceFile(handle, original, fresh, () => true)).rejects.toThrow(FileConflict);
  expect(state.file).toEqual(other);
  expect(state.closed).toBe(0);
  expect(state.aborted).toBe(2);
});

test('a successful close does not acknowledge incorrect read-back bytes', async () => {
  const { state, handle } = store();
  state.onClose = () => { state.file = other.slice(); };
  await expect(replaceFile(handle, original, fresh, () => true)).rejects.toThrow(FileConflict);
  expect(state.closed).toBe(1);
  expect(state.file).toEqual(other);
});

test('without Web Locks only a new empty destination can be written and checked', async () => {
  const { state, handle } = store();
  vi.stubGlobal('navigator', {});
  await expect(replaceFile(handle, original, fresh, () => true)).rejects.toThrow(FileConflict);
  expect(state.open).toBe(0);
  state.file = new Uint8Array();
  await replaceFile(handle, null, fresh, () => true);
  expect(await readFile(await handle.getFile())).toEqual(fresh);
});

test('a file over the size limit is rejected before reading its contents', async () => {
  const read = vi.fn();
  const file = { size: FILE_LIMIT + 1, arrayBuffer: read } as unknown as File;
  await expect(readFile(file)).rejects.toThrow();
  expect(read).not.toHaveBeenCalled();
});
