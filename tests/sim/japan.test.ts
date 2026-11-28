import { describe, expect, test } from 'vitest';
import { world } from '../../src/data/worlds';
import { GameMap } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { build, run, sandbox, spawn } from './helpers';

const japan = world('japan');
const count = (w: typeof japan): number => w.waves.reduce((n, wave) => n + wave.groups.reduce((m, g) => m + g.count, 0), 0);

function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): Enemy {
  const e = spawn(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  sim.map.posAt(e.route, e.dist, e);
  return e;
}

describe('Japan: the map', () => {
  const map = new GameMap(japan.map);

  test('one long clockwise spiral that ends at the keep in the middle', () => {
    expect(map.groundRoutes).toHaveLength(1);
    const r = map.groundRoutes[0]!;
    expect(r.length).toBeGreaterThan(64);
    // Clockwise seen from above (x right, z towards the viewer): the signed area of the route is positive.
    let area = 0;
    for (let i = 1; i < r.points.length; i++) area += r.points[i - 1]!.x * r.points[i]!.z - r.points[i]!.x * r.points[i - 1]!.z;
    expect(area).toBeGreaterThan(0);
    const m = map.monument;
    expect(Math.abs(m.x - (map.width - 1) / 2)).toBeLessThan(2);
    expect(Math.abs(m.z - (map.depth - 1) / 2)).toBeLessThan(2.5);
  });

  test('the garden court is open build ground with high tiles by the keep', () => {
    const court = map.tiles.filter((t) => t.x >= 7 && t.x <= 18 && t.z >= 6 && t.z <= 10);
    expect(court.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').length).toBeGreaterThan(30);
    const high = map.tiles.filter((t) => t.type === 'HIGH');
    expect(high.length).toBeGreaterThanOrEqual(6);
    for (const t of high) expect(Math.hypot(t.x - map.monument.x, t.z - map.monument.z)).toBeLessThan(5);
    // The red bridge: road with pond water on both sides.
    for (const z of [9, 10]) {
      expect(map.tile(2, z)!.type).toBe('PATH');
      expect(map.tile(1, z)!.type).toBe('WATER');
      expect(map.tile(3, z)!.type).toBe('WATER');
    }
  });

  test('eggs never sit on build or path tiles; counts grow 12% a world', () => {
    for (const egg of japan.eggs)
      for (const s of egg.spots) {
        const t = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type)).toBe(true);
      }
    expect(count(japan)).toBeGreaterThanOrEqual(Math.floor(count(world('greece')) * Math.pow(1.12, 5)));
    expect(japan.shrugsOff).toBe('sun');
    expect(japan.fears).toBe('frost');
  });
});

describe('The Masked Ronin', () => {
  test('parries for 2 s in every 6, after a 1 s stance', () => {
    const sim = sandbox('japan');
    const ronin = spawn(sim, 'miniBoss', 0);
    ronin.hp = ronin.maxHp = 1e9;
    let parrying = 0, firstAt = -1, telegraphAt = -1;
    for (let i = 0; i < 18 * 60; i++) {
      sim.step();
      if (telegraphAt < 0 && sim.events.some((e) => e.type === 'bossTelegraph' && e.s === 'parry')) telegraphAt = sim.tick;
      if (sim.tick < ronin.parryUntil) {
        parrying++;
        if (firstAt < 0) firstAt = sim.tick;
      }
    }
    expect(firstAt - telegraphAt).toBeGreaterThanOrEqual(59);
    expect(firstAt - telegraphAt).toBeLessThanOrEqual(61);
    // Three full 6 s cycles in 18 s: about 6 s of parrying.
    expect(parrying).toBeGreaterThan(5 * 60);
    expect(parrying).toBeLessThanOrEqual(6 * 60 + 2);
  });

  test('the stance deflects Physical projectiles; Elemental and Arcane still land', () => {
    const sim = sandbox('japan');
    build(sim, 'archer', 3, 12);
    const ronin = spawn(sim, 'miniBoss', 0);
    ronin.baseSpeed = 0.0001;
    // He stands at the gate, in range. Before the first stance arrows hurt him.
    run(sim, 3);
    expect(ronin.hp).toBeLessThan(ronin.maxHp);
    while (sim.tick >= ronin.parryUntil) sim.step();
    // Let arrows already in flight resolve, then watch a clear second of the stance.
    run(sim, 0.4);
    const hp = ronin.hp;
    run(sim, 1);
    expect(sim.tick).toBeLessThan(ronin.parryUntil);
    expect(ronin.hp).toBe(hp);
    expect(sim.events.some((e) => e.type === 'fx' && e.s === 'parry')).toBe(true);
    sim.damage(ronin, 50, 'elemental', undefined, null);
    expect(ronin.hp).toBeCloseTo(hp - 50);
    sim.damage(ronin, 50, 'arcane', undefined, null);
    expect(ronin.hp).toBeCloseTo(hp - 100);
  });
});

describe('Gashadokuro', () => {
  test('at 66% and 33% health he collapses for 5 s, takes double damage, and 10 skeletal Ashigaru climb out', () => {
    const sim = sandbox('japan');
    const g = arrive(sim, 'boss', 20);
    const soldiers = (): number => sim.enemies.filter((e) => e.kind === 'soldier' && !e.dead).length;
    for (const [n, frac] of [[1, 0.65], [2, 0.32]] as const) {
      sim.damage(g, g.hp - g.maxHp * frac, 'elemental', undefined, null);
      run(sim, 0.05);
      // One second of warning, standing still.
      expect(sim.events.filter((e) => e.type === 'bossTelegraph' && e.s === 'bonePile')).toHaveLength(n);
      expect(sim.speedOf(g)).toBe(0);
      run(sim, 1.05);
      const hp = g.hp;
      sim.damage(g, 100, 'elemental', undefined, null);
      expect(hp - g.hp).toBeCloseTo(200);
      const at = g.dist;
      run(sim, 4.8);
      expect(g.dist).toBe(at);
      expect(g.abilities.some((a) => a.windupUntil > sim.tick)).toBe(true);
      expect(soldiers()).toBe(n * 10);
      run(sim, 0.4);
      expect(sim.speedOf(g)).toBeGreaterThan(0);
      const up = g.hp;
      sim.damage(g, 100, 'elemental', undefined, null);
      expect(up - g.hp).toBeCloseTo(100);
    }
    // No third collapse.
    run(sim, 3);
    expect(sim.events.filter((e) => e.type === 'bossTelegraph' && e.s === 'bonePile')).toHaveLength(2);
    expect(soldiers()).toBe(20);
  });
});
