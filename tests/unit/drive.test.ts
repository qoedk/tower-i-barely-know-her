import { beforeAll, expect, test } from 'vitest';
import { ready, create, encrypt, unlock, forget } from '../../src/save/drive/cipher';
import { checkFile, goodPassword, obviousPassword, recoveryDigits, CONTEXT_BYTES, FILE_LIMIT, HEADER_BYTES, MAGIC, OVERHEAD, WRAP_BYTES } from '../../src/save/drive/format';
import { openProgress, progressText } from '../../src/save/drive/progress';
import { freshProfile } from '../../src/save/schema';
import { stageWorld } from '../../src/data/practice';
import { Sim } from '../../src/sim/sim';
import { build, sandbox } from '../sim/helpers';

const password = 'Synthetic phrase for the game 1';
const nextPassword = 'Synthetic phrase for the game 2';
const credential = { method: 'password', secret: password } as const;

// Share only ciphertext and the disposable fixture's recovery string. Each test opens its own key.
type Fixture = Pick<ReturnType<typeof create>, 'snapshot' | 'recovery'>;
let original: Fixture;
let rotated: Fixture;
function keep(data: ReturnType<typeof create>): Fixture {
  forget(data.slot);
  return { snapshot: data.snapshot, recovery: data.recovery };
}
function sample(fixture = original) {
  const { slot } = unlock(fixture.snapshot.bytes, { method: 'recovery', secret: fixture.recovery });
  return { ...fixture, slot };
}
beforeAll(async () => {
  await ready;
  original = keep(create(password, { progress: progressText() }));
});
beforeAll(() => {
  rotated = keep(create(nextPassword, { bytes: original.snapshot.bytes, proof: { method: 'recovery', secret: original.recovery } }));
});

test('password length counts normalised code points, supports paste and rejects malformed text', () => {
  expect(goodPassword('x'.repeat(14))).toBe(false);
  expect(goodPassword('🗼'.repeat(14))).toBe(false);
  expect(goodPassword('e\u0301'.repeat(15))).toBe(true);
  expect(goodPassword('🗼'.repeat(256))).toBe(true);
  expect(goodPassword(' '.repeat(16))).toBe(false);
  expect(goodPassword('x'.repeat(257))).toBe(false);
  expect(goodPassword(password + '\uD800')).toBe(false);
  expect(() => recoveryDigits('1234')).toThrow();
});

test('new passwords reject obvious guesses locally without changing how existing files unlock', () => {
  for (const text of ['123456789012345', 'Tower… I Barely Know Her!', 'z'.repeat(30), 'password123456789', '🗼'.repeat(15)]) {
    expect(obviousPassword(text)).toBe(true);
    expect(() => create(text, { progress: progressText() })).toThrow();
  }
  expect(obviousPassword(password)).toBe(false);
});

test('one file opens by either independent secret. Rewrites authenticate their exact parent and use new bytes', () => {
  const progress = progressText();
  const first = sample();
  expect(first.recovery.split('-')).toHaveLength(8);
  const a = unlock(first.snapshot.bytes, credential);
  const b = unlock(first.snapshot.bytes, { method: 'recovery', secret: first.recovery.toLowerCase().replaceAll('-', ' ') });
  expect(a.progress).toBe(progress);
  expect(b.progress).toBe(a.progress);
  expect(a.parent).toBeNull();
  const newer = progressText({ ...freshProfile('', ''), xp: 123 });
  const updates = [encrypt(a.slot, newer, a.head), encrypt(a.slot, newer, a.head)];
  expect(updates[0]!.head).not.toBe(updates[1]!.head);
  expect(updates[0]!.bytes.slice(HEADER_BYTES)).not.toEqual(updates[1]!.bytes.slice(HEADER_BYTES));
  for (const update of updates) {
    const child = unlock(update.bytes, { method: 'recovery', secret: first.recovery });
    expect(child.progress).toEqual(newer);
    expect(child.parent).toBe(a.head);
    forget(child.slot);
  }
  for (const slot of [a.slot, b.slot, first.slot]) {
    forget(slot);
    expect(slot.key.every(n => n === 0)).toBe(true);
  }
});

test('an incorrect secret, a changed wrapper, an altered payload or an unknown preset cannot unlock a file', () => {
  const first = sample();
  const proof = { method: 'recovery', secret: first.recovery } as const;
  const bytes = first.snapshot.bytes;
  expect(() => unlock(bytes, { ...credential, secret: nextPassword })).toThrow();
  expect(() => unlock(bytes, { ...proof, secret: '00'.repeat(32) })).toThrow();
  for (const index of [0, MAGIC.length, CONTEXT_BYTES - 1, CONTEXT_BYTES, CONTEXT_BYTES + WRAP_BYTES, HEADER_BYTES - 1, HEADER_BYTES, bytes.length - 1]) {
    const changed = bytes.slice();
    changed[index] = changed[index]! ^ 1;
    expect(() => unlock(changed, proof)).toThrow();
  }
  expect(() => checkFile(bytes.slice(0, OVERHEAD))).toThrow();
  const huge = new Uint8Array(FILE_LIMIT + 1);
  huge.set(bytes);
  expect(() => checkFile(huge)).toThrow();
  expect(() => encrypt(first.slot, 'x'.repeat(FILE_LIMIT), null)).toThrow();
  expect(() => unlock(bytes.slice(0, -1), proof)).toThrow();
  expect(() => create(nextPassword, { bytes, proof: { ...proof, secret: '00'.repeat(32) } })).toThrow();
  const unaltered = unlock(bytes, proof);
  expect(unaltered.head).toBe(first.snapshot.head);
  forget(unaltered.slot);
  forget(first.slot);
});

test('credential replacement keeps progress, verifies a new pair and leaves an old backup unchanged', () => {
  const progress = progressText();
  const first = sample();
  const proof = { method: 'recovery', secret: first.recovery } as const;
  const second = sample(rotated);
  expect(second.recovery).not.toEqual(first.recovery);
  expect(second.slot.key).not.toEqual(first.slot.key);
  expect(second.slot.header.slice(0, CONTEXT_BYTES)).not.toEqual(first.slot.header.slice(0, CONTEXT_BYTES));
  expect(() => unlock(second.snapshot.bytes, credential)).toThrow();
  expect(() => unlock(second.snapshot.bytes, proof)).toThrow();
  const replacement = unlock(second.snapshot.bytes, { method: 'password', secret: nextPassword });
  expect(replacement.progress).toBe(progress);
  expect(replacement.parent).toBe(first.snapshot.head);
  const older = unlock(first.snapshot.bytes, proof);
  expect(older.progress).toBe(progress);
  for (const slot of [older.slot, replacement.slot, first.slot, second.slot]) forget(slot);
});

test('portable checkpoints exclude identity, arbitrary strings, loose fields, preferences and other profiles', () => {
  const sim = sandbox('greece', 'medium', 1337);
  const tower = build(sim, 'archer', 8, 11);
  const run = sim.snapshot();
  const marker = 'private-example-marker';
  const p = freshProfile(marker, marker);
  p.run = run;
  Object.assign(p, { other: marker, settings: { name: marker } });
  Object.assign(run, { other: marker });
  Object.assign(run.config, { debug: marker });
  Object.assign(run.towers[0]!, { debug: marker });
  Object.assign(run.stats, { log: marker });
  p.training.lessons = [marker];
  p.training.stars = [marker];
  p.codex = ['world.greece', 'tower.archer', marker];
  p.achievements = [marker];
  p.eggs = [marker];
  const text = progressText(p);
  expect(text).not.toContain(marker);
  for (const field of ['name', 'created', 'settings', 'slot', 'exported', 'runs']) expect(text).not.toContain('"' + field + '"');
  const drive = openProgress(text);
  try {
    expect(drive.profile.value?.codex).toEqual(['world.greece', 'tower.archer']);
    const restored = Sim.restore(drive.loadRun()!, { world: stageWorld('greece') });
    expect(restored.towerAt(8, 11)).toBe(tower.id);
    expect(drive.slots.value.filter(Boolean)).toHaveLength(1);
    expect(drive.runs.value).toEqual([]);
  } finally { drive.dispose(); }
  expect(p.name).toEqual(marker);
  expect(p.codex).toContain(marker);
  expect(() => openProgress(JSON.stringify({ ...JSON.parse(text), shadow: true }))).toThrow();
  expect(() => openProgress(JSON.stringify({ ...JSON.parse(text), version: 999 }))).toThrow();
  run.towers[0]!.x = -10;
  expect(() => openProgress(progressText(p))).toThrow();
});
