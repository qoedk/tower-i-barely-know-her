import { expect, test, vi } from 'vitest';
import { RecordingCache } from '../../src/audio/recordings';

type Recording = Pick<AudioBuffer, 'length' | 'numberOfChannels'>;
const clip = { numberOfChannels: 2, length: 10 };

test('recordings share pending loads and failures do not block retries', async () => {
  const cache = new RecordingCache<Recording>(160);
  const load = vi.fn(async () => clip);
  expect(await cache.load('a', async () => null)).toBeNull();
  expect(await cache.load('a', async () => { throw new Error('offline'); })).toBeNull();
  const first = cache.load('a', load);
  expect(cache.load('a', load)).toBe(first);
  expect(await first).toBe(clip);
  expect(load).toHaveBeenCalledTimes(1);
  expect(cache.decodedBytes).toBe(80);
});

test('the least recently played recording is evicted by decoded size', async () => {
  const cache = new RecordingCache<Recording>(160);
  const load = vi.fn(async () => clip);
  for (const track of ['a', 'b', 'a', 'c', 'a']) await cache.load(track, load);
  expect(load).toHaveBeenCalledTimes(3);
  expect(cache.decodedBytes).toBe(160);
  await cache.load('b', load);
  expect(load).toHaveBeenCalledTimes(4);
  const huge = { ...clip, length: 1000 };
  expect(await cache.load('big', async () => huge)).toBe(huge);
  expect(cache.size).toBe(2);
  cache.delete('b');
  expect(cache.decodedBytes).toBe(80);
  cache.clear();
  expect(cache.decodedBytes).toBe(0);
});

test('an abandoned load cannot repopulate the cache or remove its replacement', async () => {
  const cache = new RecordingCache<Recording>();
  const abandoned = cache.load('a', async () => clip);
  cache.delete('a');
  const current = { ...clip, length: 5 };
  await cache.load('a', async () => current);
  await abandoned;
  expect(await cache.load('a', async () => null)).toBe(current);
  expect(cache.decodedBytes).toBe(40);
  const late = cache.load('b', async () => clip);
  cache.clear();
  await late;
  expect(cache.size).toBe(0);
  expect(cache.decodedBytes).toBe(0);
});
