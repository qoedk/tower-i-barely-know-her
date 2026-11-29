import { describe, expect, test } from 'vitest';
import { TARGETING } from '../../src/data/types';
import { world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { Enemy, Tower } from '../../src/sim/types';
import { build, sandbox, spawn } from './helpers';

/** A tower whose reach covers the whole island, so only the targeting rule decides. */
function watcher(sim: Sim): Tower {
  const tile = sim.map.tiles.find((tl) => tl.type === 'BUILD' && sim.canPlace('archer', tl.x, tl.z))!;
  const t = build(sim, 'archer', tile.x, tile.z);
  sim.apply({ type: 'SetTargeting', id: t.id, mode: 'fastest' });
  return t;
}
const pick = (sim: Sim, t: Tower): Enemy | null => sim.pickTarget(t, 99, true);

describe('targeting: Fastest (decision 35)', () => {
  test('the mode exists and is the last of the cycle, so saved towers keep their old modes', () => {
    expect(TARGETING).toEqual(['first', 'last', 'strongest', 'weakest', 'nearest', 'fastest']);
  });

  test('prefers the highest current speed in range', () => {
    const sim = sandbox();
    const t = watcher(sim);
    spawn(sim, 'brute', 6);
    const runner = spawn(sim, 'runner', 1);
    spawn(sim, 'soldier', 4);
    expect(sim.speedOf(runner)).toBeGreaterThan(0);
    expect(pick(sim, t)).toBe(runner);
  });

  test('it is the speed right now that counts: a slowed or frozen Runner gives way, a hastened Soldier takes over', () => {
    const sim = sandbox();
    const t = watcher(sim);
    const runner = spawn(sim, 'runner', 1);
    const soldier = spawn(sim, 'soldier', 4);
    sim.applySlow(runner, 'test', 0.7, 5);
    expect(sim.speedOf(runner)).toBeLessThan(sim.speedOf(soldier));
    expect(pick(sim, t)).toBe(soldier);
    runner.slows.length = 0;
    expect(pick(sim, t)).toBe(runner);
    sim.freeze(runner, 3, undefined, true);
    expect(pick(sim, t)).toBe(soldier);
    runner.frozenUntil = 0;
    soldier.speedMul = 4;
    soldier.speedUntil = sim.tick + 600;
    expect(pick(sim, t)).toBe(soldier);
  });

  test('equal speeds go to whoever is furthest along, then to the lowest id, whatever the list order', () => {
    const sim = sandbox();
    const t = watcher(sim);
    const a = spawn(sim, 'soldier', 2), b = spawn(sim, 'soldier', 5), c = spawn(sim, 'soldier', 3);
    expect(pick(sim, t)).toBe(b);
    sim.enemies.reverse();
    expect(pick(sim, t)).toBe(b);
    // Three abreast: the oldest (lowest id) is chosen, in either list order.
    a.dist = b.dist = c.dist = 4;
    expect(pick(sim, t)).toBe(a);
    sim.enemies.reverse();
    expect(pick(sim, t)).toBe(a);
  });

  test('respects range, the skip list and ground-only towers like every other mode', () => {
    const sim = sandbox();
    const t = watcher(sim);
    const runner = spawn(sim, 'runner', 1);
    const soldier = spawn(sim, 'soldier', 4);
    const flyer = spawn(sim, 'flyer', 2);
    expect(sim.pickTarget(t, 99, true, 0, (e) => e === runner || e === flyer)).toBe(soldier);
    expect(sim.pickTarget(t, 99, false, 0, (e) => e === runner)).toBe(soldier);
    expect(sim.pickTarget(t, 0.01, true)).toBeNull();
  });

  test('a snapshot keeps the mode, and a save from before it existed still loads', () => {
    const sim = sandbox();
    const t = watcher(sim);
    const snap = JSON.parse(JSON.stringify(sim.snapshot())) as ReturnType<Sim['snapshot']>;
    expect(snap.towers[0]!.targeting).toBe('fastest');
    expect(Sim.restore(snap, { world: world('greece') }).tower(t.id)!.targeting).toBe('fastest');
    snap.towers[0]!.targeting = 'weakest';
    delete snap.towers[0]!.paid;
    expect(Sim.restore(snap, { world: world('greece') }).tower(t.id)!.targeting).toBe('weakest');
  });
});
