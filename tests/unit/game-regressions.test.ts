import { afterEach, expect, test } from 'vitest';
import { RunTracker } from '../../src/app/runTracker';
import { stageWorld } from '../../src/data/practice';
import { BONUS_IDS, WORLD_IDS } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { freshProfile } from '../../src/save/schema';
import { KEYS } from '../../src/save/store';
import { eggSpots, Sim } from '../../src/sim/sim';
import { build, sandbox, spawn } from '../sim/helpers';

const openProfiles: Meta[] = [];
function open(backend = new MemoryBackend()): Meta {
  const m = new Meta(backend);
  openProfiles.push(m);
  return m;
}
afterEach(() => {
  for (const m of openProfiles.splice(0)) m.dispose();
});

const restore = (sim: Sim) => Sim.restore(sim.snapshot(), { world: stageWorld('greece') });

test('after selling an early tower and restoring, each remaining tile belongs to the right tower', () => {
  const sim = sandbox('greece', 'superEasy', 42);
  const tiles = sim.map.tiles.filter((t) => sim.canPlace('archer', t.x, t.z)).slice(0, 3);
  const [first, middle, last] = tiles.map((t) => build(sim, 'archer', t.x, t.z));
  expect(sim.apply({ type: 'Sell', id: first!.id })).toBe(true);
  const saved = restore(sim);
  expect.soft(saved.towers.map((t) => saved.towerAt(t.x, t.z))).toEqual([middle!.id, last!.id]);
  expect(saved.apply({ type: 'Sell', id: last!.id })).toBe(true);
  expect(saved.canPlace('archer', middle!.x, middle!.z)).toBe(false);
});

test('restore retains the full refund for a purchase made since the last wave', () => {
  const sim = sandbox('greece', 'medium', 5);
  build(sim, 'archer', 8, 11);
  sim.apply({ type: 'StartWave' });
  sim.apply({ type: 'StartWave' });
  for (let i = 0; i < 6000 && sim.phase === 'wave'; i++) sim.step();
  expect(sim.phase).toBe('between');
  const tower = build(sim, 'archer', 9, 11);
  const saved = restore(sim);
  expect(saved.sellValue(saved.towers.at(-1)!)).toBe(sim.sellValue(tower));
});

test('a stale rename cannot roll back progress from another tab', () => {
  const storage = new MemoryBackend();
  const first = open(storage);
  first.createProfile(0, 'A');
  const stale = open(storage);
  first.markSeen('world.greece');
  stale.renameProfile(0, 'B');
  expect(open(storage).profile.value?.codex).toContain('world.greece');
});

test('a valid older backup never replaces a future profile', () => {
  const storage = new MemoryBackend();
  const key = KEYS.profile(0);
  const old = freshProfile('Test', '2026-12-27');
  const future = JSON.stringify({ ...old, version: old.version + 1, xp: 3300 });
  storage.set(key, future);
  storage.set(KEYS.backup(key), JSON.stringify(old));
  open(storage);
  expect(storage.get(key)).toBe(future);
});

for (const action of ['reset', 'import']) {
  test(action + ' on the selected slot removes the previous history even after append and reload', () => {
    const storage = new MemoryBackend();
    const m = open(storage);
    m.createProfile(0, 'First');
    const record = new RunTracker(false).finish('lost', sandbox(), 'A');
    m.logRun(record);
    if (action === 'reset') m.resetProfile(0);
    else {
      const replacement = open();
      replacement.createProfile(0, 'Second');
      m.importApply(replacement.exportSave()!.json);
      expect(m.profile.value?.name).toBe('Second');
    }
    expect.soft(m.runs.value.map((r) => r.at)).toEqual([]);
    m.logRun({ ...record, at: 'B' });
    expect(open(storage).runs.value.map((r) => r.at)).toEqual(['B']);
  });
}

test('stars and curiosities from later worlds cannot substitute for missing Greece', () => {
  const storage = new MemoryBackend();
  const p = freshProfile('Test', '2026-12-27');
  for (const w of WORLD_IDS.slice(1, 8)) {
    p.stars[w] = { hard: 3, medium: 3, easy: 3 };
    p.eggs.push(...WORLDS[w]!.eggs.map((e) => e.id));
  }
  storage.set(KEYS.profile(0), JSON.stringify(p));
  const m = open(storage);
  m.selectProfile(0);
  m.setBoost('deepPockets', 1);
  expect(m.profile.value!.achievements.filter((id) => id === 'allStars' || id === 'allCuriosities')).toEqual(
    [],
  );
});

for (const kind of ['runner', 'boss'] as const) {
  test('the last ' + kind + ' leak records actual life lost against the wave it escaped on', () => {
    const sim = sandbox('greece', kind === 'boss' ? 'superEasy' : 'medium', 12);
    const tracker = new RunTracker(false);
    const before = sim.lives;
    spawn(sim, kind, sim.map.routes[0]!.length - 0.001);
    sim.step();
    tracker.on(sim.drainEvents(), sim);
    const record = tracker.finish('restarted', sim, 'test');
    expect(before - sim.lives).toBe(kind === 'boss' ? 25 : 1);
    expect(record.lost.reduce((sum, v) => sum + v, 0)).toBe(before - sim.lives);
    expect(record.lost[0]).toBe(before - sim.lives);
  });
}

test('a new ordinary Sunder cannot inherit an expired Ward reduction', () => {
  const sim = sandbox();
  const flyer = spawn(sim, 'flyer', 1);
  sim.sunder(flyer, 0.1, true);
  sim.tick += 7;
  expect(sim.defenceOf(flyer)).toBe('ward');
  sim.sunder(flyer, 4, false);
  expect(sim.defenceOf(flyer)).toBe('ward');
});

test('a fresh burn does not inherit a jump after expiry', () => {
  const sim = sandbox();
  const flyer = spawn(sim, 'flyer', 1);
  sim.burn(flyer, 1, 1, true);
  sim.tick += 61;
  sim.burn(flyer, 1, 1, false);
  expect(flyer.burnJump).toBe(false);
});

test('curiosities start with the first wave and reward only a valid first find', () => {
  const sim = sandbox();
  const tap = (index = 0) => sim.apply({ type: 'ClickEgg', index });
  expect(tap()).toBe(false);
  sim.apply({ type: 'StartWave' });
  expect(tap()).toBe(false);
  sim.apply({ type: 'StartWave' });
  const coins = sim.coins;
  expect(tap(0.5)).toBe(false);
  expect(tap(3)).toBe(false);
  expect(tap()).toBe(true);
  expect(sim.coins).toBeGreaterThan(coins);
  expect(tap()).toBe(false);
  expect(sim.stats.eggs).toBe(1);
});

test('each replay can avoid all previous spots and a checkpoint keeps the new selection', () => {
  for (const id of [...WORLD_IDS, ...BONUS_IDS]) {
    const world = stageWorld(id);
    let previous = eggSpots(world, 0);
    for (let seed = 1; seed <= 50; seed++) {
      const current = eggSpots(world, seed, previous);
      expect(current.every((n, i) => n !== previous[i] && !!world.eggs[i]!.spots[n]), id).toBe(true);
      previous = current;
    }
  }
  const sim = sandbox('greece', 'medium', 17);
  const next = eggSpots(sim.world, 17, sim.eggSpot);
  const replay = sandbox('greece', 'medium', 17, { eggSpots: next });
  expect(restore(replay).eggSpot).toEqual(next);
  expect(replay.rng.state).toBe(sim.rng.state);
  expect(() => sandbox('greece', 'medium', 17, { eggSpots: [0, 0, 999] })).toThrow();
});
