import { afterEach, expect, test } from 'vitest';
import { RunTracker } from '../../src/app/runTracker';
import { stageWorld } from '../../src/data/practice';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { freshProfile, IMPORT_LIMIT_BYTES, RUN_VERSION, SETTINGS_VERSION } from '../../src/save/schema';
import { KEYS } from '../../src/save/store';
import { Sim } from '../../src/sim/sim';
import { build, sandbox, spawn } from '../sim/helpers';

const opened: Meta[] = [];
function open(store = new MemoryBackend()): Meta {
  const m = new Meta(store);
  opened.push(m);
  return m;
}
afterEach(() => {
  for (const m of opened.splice(0)) m.dispose();
});

test('older clients leave future settings and a future checkpoint untouched', () => {
  const store = new MemoryBackend();
  const settings = JSON.stringify({ version: SETTINGS_VERSION + 1, active: 0 });
  const future = JSON.stringify({ ...freshProfile('New', '2026'), run: { v: RUN_VERSION + 1 } });
  store.set(KEYS.settings, settings);
  store.set(KEYS.profile(0), future);
  const m = open(store);
  m.createProfile(1, 'Local');
  expect(store.get(KEYS.settings)).toBe(settings);
  expect(store.get(KEYS.profile(0))).toBe(future);
  expect(store.get(KEYS.corrupt(KEYS.profile(0)))).toBeNull();
});

test('a failed replacement keeps the current owner, history and previously saved bytes', () => {
  class Full extends MemoryBackend {
    block = false;
    override set(key: string, value: string): void {
      if (!this.block) super.set(key, value);
    }
  }
  const store = new Full();
  const m = open(store);
  m.createProfile(0, 'First');
  m.markSeen('world.greece');
  m.logRun(new RunTracker(false).finish('lost', sandbox(), 'A'));
  const other = open();
  other.createProfile(0, 'Second');
  const bytes = store.get(KEYS.profile(0));
  store.block = true;
  expect(m.resetProfile()).toBe(false);
  expect(m.importApply(other.exportSave()!.json)).toBe(false);
  expect(store.get(KEYS.profile(0))).toEqual(bytes);
  expect(m.profile.value?.name).toBe('First');
  expect(m.runs.value.map((r) => r.at)).toEqual(['A']);
  expect(open(store).runs.value.map((r) => r.at)).toEqual(['A']);
  store.block = false;
  expect(m.importApply(other.exportSave()!.json)).toBe(true);
  expect(open(store).profile.value?.name).toBe('Second');
  expect(store.get(KEYS.backup(KEYS.profile(0)))).toBeNull();
  expect(store.get(KEYS.runs(0))).toBeNull();
});

test('an import without a target cannot silently replace the first of three full slots', () => {
  const m = open();
  for (const slot of [0, 1, 2]) m.createProfile(slot, 'Player ' + slot);
  expect(m.importApply(m.exportSave()!.json, null)).toBe(false);
  expect(m.slots.value[0]?.name).toBe('Player 0');
});

test('an incomplete or overlapping stage cannot replace a profile through import', () => {
  const m = open();
  m.createProfile(0, 'Keep');
  const incoming = open();
  incoming.createProfile(0, 'New');
  const sim = sandbox();
  build(sim, 'archer', 8, 11);
  build(sim, 'archer', 9, 11);
  const file = JSON.parse(incoming.exportSave()!.json);
  const snap = sim.snapshot();
  const asExport = () => JSON.stringify({ ...file, profile: { ...file.profile, run: snap } });
  expect(m.importPreview(asExport())).toBeTruthy();
  snap.towers[1]!.x = snap.towers[0]!.x;
  expect(m.importPreview(asExport())).toBeNull();
  expect(m.importApply(asExport())).toBe(false);
  snap.towers[1]!.x = 9;
  snap.towers[1]!.id = snap.towers[0]!.id;
  expect(m.importApply(asExport())).toBe(false);
  snap.towers[1]!.id = 2;
  snap.towers[1]!.tier = 5;
  expect(m.importApply(asExport())).toBe(false);
  expect(m.importApply(' '.repeat(IMPORT_LIMIT_BYTES) + incoming.exportSave()!.json)).toBe(false);
  expect(m.profile.value?.name).toBe('Keep');
});

test('a restored two by two footprint and a barge survive a low ID gap', () => {
  const sim = sandbox('kanagawa', 'superEasy', 51);
  const land = sim.map.tiles.find((t) => sim.siteFor('archer', t.x, t.z) === 'land')!;
  const gap = build(sim, 'archer', land.x, land.z);
  const anchor = sim.map.tiles.find((t) => sim.canPlace('catapult', t.x, t.z))!;
  const large = build(sim, 'catapult', anchor.x, anchor.z);
  const water = sim.map.tiles.find((t) => sim.siteFor('archer', t.x, t.z) === 'water')!;
  const barge = build(sim, 'archer', water.x, water.z);
  sim.apply({ type: 'Sell', id: gap.id });
  const restored = Sim.restore(sim.snapshot(), { world: stageWorld('kanagawa') });
  expect(restored.towers.find((t) => t.id === barge.id)?.water).toBe(true);
  expect(restored.apply({ type: 'Sell', id: barge.id })).toBe(true);
  for (const x of [large.x, large.x + 1])
    for (const z of [large.z, large.z + 1]) {
      expect(restored.towerAt(x, z)).toBe(large.id);
      expect(restored.canPlace('archer', x, z)).toBe(false);
    }
  expect(restored.canPlace('archer', water.x, water.z)).toBe(true);
});

test('Second Wind and invulnerability report the actual loss, including zero', () => {
  for (const immune of [false, true]) {
    const sim = sandbox('greece', 'medium', 4, { boosts: { secondWind: 1 } });
    sim.lives = 2;
    sim.invulnerable = immune;
    spawn(sim, 'brute', sim.map.routes[0]!.length - 0.001);
    sim.step();
    const events = sim.drainEvents();
    expect(events.find((e) => e.type === 'leak')?.v).toBe(immune ? 0 : 1);
    expect(events.some((e) => e.type === 'secondWind')).toBe(!immune);
    expect(sim.lives).toBe(immune ? 2 : 1);
  }
});

test('a newer slot stays reserved even with no other profiles', () => {
  const store = new MemoryBackend();
  const newer = JSON.stringify({ ...freshProfile('Future', '2026'), version: 3 });
  store.set(KEYS.profile(0), newer);
  const m = open(store);
  expect(m.needsUpdate(0)).toBe(true);
  expect(m.createProfile(0, 'Replacement')).toBe(false);
  m.markSeen('world.greece');
  expect(m.activeSlot).toBe(1);
  expect(store.get(KEYS.profile(0))).toBe(newer);
});

test('a denied read is never mistaken for a missing profile', () => {
  class Blocked extends MemoryBackend {
    readFailed = false;
    deny = false;
    override get(key: string) {
      this.readFailed = this.deny;
      return this.deny ? null : super.get(key);
    }
  }
  const store = new Blocked();
  const primary = JSON.stringify(freshProfile('Original', '2026'));
  store.set(KEYS.profile(0), primary);
  store.deny = true;
  const m = open(store);
  expect(m.createProfile(0, 'Guest')).toBe(true);
  expect(m.progressSaved.value).toBe(false);
  expect(m.notices.value.map(n => n.key)).toContain('notice.unavailable');
  store.deny = false;
  m.markSeen('world.greece');
  expect(m.exportSave()?.json).toContain('Guest');
  expect(store.get(KEYS.profile(0))).toBe(primary);
});

test('a slot cannot be handed over when the old history cannot be removed', () => {
  class Locked extends MemoryBackend {
    override remove(key: string) {
      if (key !== KEYS.runs(0)) super.remove(key);
    }
  }
  const store = new Locked();
  const m = open(store);
  m.createProfile(0, 'Previous');
  m.logRun(new RunTracker(false).finish('lost', sandbox(), 'A'));
  const other = open();
  other.createProfile(0, 'New');
  expect(m.deleteProfile(0)).toBe(false);
  expect(m.importApply(other.exportSave()!.json)).toBe(false);
  expect(m.profile.value?.name).toBe('Previous');
  const reload = open(store);
  expect(reload.profile.value?.name).toBe('Previous');
  expect(reload.runs.value.map(r => r.at)).toEqual(['A']);
});

test('a full store cannot destroy the only copy when attempting a repair', () => {
  class Full extends MemoryBackend {
    override set(key: string, value: string) {
      if (!key.endsWith('.corrupt')) super.set(key, value);
    }
  }
  const store = new Full();
  store.set(KEYS.profile(0), 'unreadable');
  const m = open(store);
  expect(m.notices.value.map(n => n.key)).toContain('notice.unavailable');
  m.createProfile(0, 'Guest');
  expect(store.get(KEYS.profile(0))).toBe('unreadable');
});

test('an optional backup cannot displace the primary progress write', () => {
  class OneWrite extends MemoryBackend {
    remaining = Infinity;
    override set(key: string, value: string) {
      if (this.remaining-- > 0) super.set(key, value);
    }
  }
  const store = new OneWrite();
  const m = open(store);
  m.createProfile(0, 'Player');
  store.remaining = 1;
  m.markSeen('world.greece');
  expect(m.progressSaved.value).toBe(true);
  expect(open(store).profile.value?.codex).toContain('world.greece');
});

test('only known progress fields survive an import and inconsistent counters leave the slot intact', () => {
  const m = open();
  m.createProfile(0, 'Keep');
  const sim = sandbox('greece', 'medium', 17);
  build(sim, 'archer', 8, 11, 4, 'active');
  const file = JSON.parse(m.exportSave()!.json);
  const original = m.exportSave()!.json;
  const snap = sim.snapshot();
  const run = {
    ...snap, notes: 'private-marker', config: { ...snap.config, notes: 'private-marker' },
    stats: { ...snap.stats, notes: 'private-marker' },
    towers: snap.towers.map(t => ({ ...t, notes: 'private-marker' })),
  };
  const full = (patch: Record<string, unknown> = {}) => JSON.stringify({ ...file, profile: { ...file.profile, run: { ...run, ...patch } } });
  for (const patch of [
    { waveIndex: Number.MAX_SAFE_INTEGER }, { tick: 0.1 }, { favour: -1 }, { lives: 0 },
    { stats: { ...run.stats, leaks: -1 } }, { eggsFound: [] },
    { config: { ...run.config, towers: ['archer', 'archer'] } },
    { config: { ...run.config, eggSpots: [0, 0, 500] } },
    { towers: [{ ...run.towers[0], paid: [10] }] },
  ]) {
    expect(m.importApply(full(patch))).toBe(false);
  }
  expect(JSON.parse(m.exportSave()!.json).profile).toEqual(JSON.parse(original).profile);
  expect(m.importApply(full())).toBe(true);
  expect(m.exportSave()!.json).not.toContain('private-marker');
  expect(m.loadRun()).toEqual(snap);
});
