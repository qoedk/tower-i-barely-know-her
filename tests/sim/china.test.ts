import { describe, expect, test } from 'vitest';
import { world } from '../../src/data/worlds';
import { GameMap } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { build, run, sandbox, spawn } from './helpers';

const china = world('china');
const count = (w: typeof china): number => w.waves.reduce((n, wave) => n + wave.groups.reduce((m, g) => m + g.count, 0), 0);

/** A boss or mini-boss that has finished its entrance and stands `dist` tiles along the west road. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): Enemy {
  const e = spawn(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  sim.map.posAt(e.route, e.dist, e);
  return e;
}

describe('China: the map', () => {
  const map = new GameMap(china.map);

  test('two gates share the zigzag bridge, the moon gate and the terraces', () => {
    expect(map.groundRoutes.map((r) => r.name)).toEqual(['west', 'east']);
    expect(map.entrances).toHaveLength(2);
    const [west, east] = map.groundRoutes as [typeof map.groundRoutes[0], typeof map.groundRoutes[0]];
    const key = (p: { x: number; z: number }) => `${p.x},${p.z}`;
    const shared = west.points.map(key).filter((k) => east.points.map(key).includes(k));
    // Everything from the foot of the bridge to Her is common ground.
    expect(shared[0]).toBe('11,12');
    expect(shared).toContain('12,8');
    expect(shared.length).toBeGreaterThan(40);
    expect(west.length).toBeGreaterThan(48);
    expect(east.length).toBeGreaterThan(48);
  });

  test('the bridge is road over water, and nothing buildable is lost to it', () => {
    for (const [x, z] of [[11, 11], [13, 10], [10, 10], [10, 9], [12, 9]] as const) {
      expect(map.tile(x, z)!.type).toBe('PATH');
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => map.tile(x + dx!, z + dz!)?.type === 'WATER');
      expect(wet).toBe(true);
    }
    expect(map.tiles.filter((t) => t.type === 'HIGH').length).toBeGreaterThanOrEqual(6);
    expect(map.tiles.filter((t) => t.type === 'WATER').length).toBeGreaterThan(30);
  });

  test('eggs never sit on build or path tiles', () => {
    for (const egg of china.eggs)
      for (const s of egg.spots) {
        const t = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type)).toBe(true);
      }
  });

  test('gates alternate by wave and both open on waves 8 to 10; counts grow 12% a world', () => {
    china.waves.forEach((w, i) => {
      const routes = new Set(w.groups.map((g) => g.route));
      if (i >= 7) expect([...routes].sort()).toEqual(['east', 'west']);
      else expect([...routes]).toEqual([i % 2 === 0 ? 'west' : 'east']);
    });
    expect(count(china)).toBeGreaterThanOrEqual(Math.floor(count(world('greece')) * Math.pow(1.12, 4)));
    expect(china.shrugsOff).toBe('storm');
    expect(china.fears).toBe('tide');
  });
});

describe('The Terracotta General', () => {
  test('formation: clay soldiers within 3 tiles take 40% less damage; imps and distant soldiers do not', () => {
    const sim = sandbox('china');
    const general = arrive(sim, 'miniBoss', 10);
    const near = spawn(sim, 'soldier', 11.5), far = spawn(sim, 'soldier', 20), imp = spawn(sim, 'runner', 10.5);
    run(sim, 0.05);
    expect(Math.hypot(near.x - general.x, near.z - general.z)).toBeLessThan(3);
    for (const e of [near, far, imp]) e.hp = e.maxHp = 1000;
    sim.damage(near, 100, 'elemental', undefined, null);
    sim.damage(far, 100, 'elemental', undefined, null);
    sim.damage(imp, 100, 'elemental', undefined, null);
    expect(near.hp).toBeCloseTo(940);
    expect(far.hp).toBeCloseTo(900);
    expect(imp.hp).toBeCloseTo(900);
  });

  test('re-forms once at 30% health after 2 s, then dies for good', () => {
    const sim = sandbox('china');
    const g = arrive(sim, 'miniBoss', 10);
    sim.damage(g, 1e6, 'elemental', undefined, null);
    expect(g.dead).toBe(false);
    expect(g.hp).toBeCloseTo(g.maxHp * 0.3);
    expect(sim.speedOf(g)).toBe(0);
    // In pieces he cannot be hurt, and the wind-up is visible for the whole two seconds.
    sim.damage(g, 500, 'elemental', undefined, null);
    expect(g.hp).toBeGreaterThan(g.maxHp * 0.3 - 2);
    expect(g.abilities.some((a) => a.windupUntil > sim.tick)).toBe(true);
    run(sim, 1.9);
    expect(sim.speedOf(g)).toBe(0);
    run(sim, 0.2);
    expect(sim.speedOf(g)).toBeGreaterThan(0);
    expect(sim.events.some((e) => e.type === 'bossAbility' && e.s === 'reform')).toBe(true);
    sim.damage(g, 1e6, 'elemental', undefined, null);
    expect(g.dead).toBe(true);
    expect(sim.stats.miniBossKills).toBe(1);
  });

  test('does not re-form if he falls Soaked or Frozen', () => {
    const wet = sandbox('china');
    const a = arrive(wet, 'miniBoss', 10);
    wet.soak(a, 4);
    wet.damage(a, 1e6, 'elemental', undefined, null);
    expect(a.dead).toBe(true);

    const cold = sandbox('china');
    const b = arrive(cold, 'miniBoss', 10);
    cold.freeze(b, 8);
    expect(cold.isFrozen(b)).toBe(true);
    cold.damage(b, 1e6, 'elemental', undefined, null);
    expect(b.dead).toBe(true);
  });
});

describe('The Nian', () => {
  test('dread: towers within 3 tiles attack 30% slower, and it lifts while he burns', () => {
    const sim = sandbox('china');
    const near = build(sim, 'archer', 3, 11), far = build(sim, 'archer', 18, 11);
    const nian = arrive(sim, 'boss', 2);
    run(sim, 0.05);
    expect(Math.hypot(near.cx - nian.x, near.cz - nian.z)).toBeLessThan(3);
    expect(sim.towerRate(near)).toBeCloseTo(sim.towerRate(far) * 0.7);
    sim.burn(nian, 5, 3);
    run(sim, 0.1);
    expect(sim.towerRate(near)).toBeCloseTo(sim.towerRate(far));
    // The fire goes out and the dread comes back.
    run(sim, 3.2);
    nian.dist = 2;
    sim.map.posAt(nian.route, nian.dist, nian);
    run(sim, 0.05);
    expect(sim.towerRate(near)).toBeCloseTo(sim.towerRate(far) * 0.7);
  });

  test('flinch: a Catapult impact or a bell stuns him for 1 s, at most once every 6 s', () => {
    const sim = sandbox('china');
    const nian = arrive(sim, 'boss', 6);
    sim.noise(nian.x, nian.z, 3, 'impact');
    expect(nian.stunUntil - sim.tick).toBe(60);
    expect(sim.speedOf(nian)).toBe(0);
    run(sim, 2);
    const before = nian.stunUntil;
    sim.noise(nian.x, nian.z, 3, 'bell');
    expect(nian.stunUntil).toBe(before);
    run(sim, 4.1);
    // Fire alone does not startle him, and a far-off impact is not heard.
    sim.noise(nian.x, nian.z, 0, 'fire', nian);
    sim.noise(nian.x + 8, nian.z, 3, 'impact');
    expect(nian.stunUntil).toBe(before);
    sim.noise(nian.x, nian.z, 3, 'bell');
    expect(nian.stunUntil - sim.tick).toBe(60);
  });

  test('a real Catapult shot makes him flinch', () => {
    const sim = sandbox('china');
    build(sim, 'catapult', 5, 10);
    const nian = arrive(sim, 'boss', 5);
    let flinched = false;
    for (let i = 0; i < 600 && !flinched; i++) {
      sim.step();
      flinched = sim.events.some((e) => e.type === 'bossAbility' && e.s === 'flinch');
    }
    expect(flinched).toBe(true);
    expect(nian.dead).toBe(false);
  });
});
