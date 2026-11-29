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
    // Long, but no longer the 72 tiles that made the stage overrun its thirteen minutes.
    expect(r.length).toBeGreaterThanOrEqual(60);
    expect(r.length).toBeLessThanOrEqual(64);
    // It climbs all the way and never runs straight for long.
    let run = 1;
    for (let i = 1; i < r.points.length; i++) {
      expect(r.points[i]!.y).toBeGreaterThanOrEqual(r.points[i - 1]!.y);
      if (i < 2) continue;
      const [a, b, c] = [r.points[i - 2]!, r.points[i - 1]!, r.points[i]!];
      run = c.x - b.x === b.x - a.x && c.z - b.z === b.z - a.z ? run + 1 : 1;
      expect(run).toBeLessThanOrEqual(6);
    }
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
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
    // The first red bridge: a deck over the moat, which is also the koi pond, with water on both sides.
    const [moat, barbican] = map.bridges;
    expect(map.bridges).toHaveLength(2);
    for (const t of moat!.tiles) {
      expect(map.tile(t.x, t.z)!.type).toBe('WATER');
      expect(map.tile(t.x, t.z - 1)!.type).toBe('WATER');
      expect(map.tile(t.x, t.z + 1)!.type).toBe('WATER');
    }
    // The second carries the road from the barbican stair over the lane it came in by, a unit and a half up.
    const r = map.groundRoutes[0]!;
    const over = barbican!.tiles[0]!;
    const visits = r.points.map((p, i) => (p.x === over.x && p.z === over.z ? i : -1)).filter((i) => i >= 0);
    expect(visits).toHaveLength(2);
    expect([r.deck[visits[0]!], r.deck[visits[1]!]]).toEqual([false, true]);
    expect(r.points[visits[1]!]!.y - r.points[visits[0]!]!.y).toBeGreaterThanOrEqual(1.5);
    // A tower on the wall top between the two passes reaches both.
    expect(map.buildable(13, 10, 1)).toBe(true);
    expect(r.points.filter((p) => Math.hypot(p.x - 13, p.z - 10) <= 3).length).toBeGreaterThanOrEqual(14);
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
    build(sim, 'archer', 20, 8);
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
