import { describe, expect, test } from 'vitest';
import { EGYPT_PROPS, egypt } from '../../src/data/worlds/egypt';
import { GREECE_PROPS, greece } from '../../src/data/worlds/greece';
import type { SceneryItem, WorldDef } from '../../src/data/types';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { build, run, sandbox, spawn } from './helpers';

/** A generous upper bound on a fully grown tower's height in world units. */
const TALLEST_TOWER = 2.7;
const OFF_LIMITS = ['BUILD', 'HIGH', 'PATH', 'ENTRANCE', 'MONUMENT', 'VOID'];

describe('Egypt map (§9.2)', () => {
  const map = new GameMap(egypt.map);
  test('one route: along the bank, over the rope bridge, up the zigzag, back over the gorge to Her', () => {
    expect(mapStats(map).routes.bank).toBe(50);
    expect(map.groundRoutes).toHaveLength(1);
    const r = map.groundRoutes[0]!;
    expect(r.length).toBeGreaterThanOrEqual(50);
    expect(r.length).toBeLessThanOrEqual(64);
    // Two bridges, both over the river and nothing else: the low one off the bank, the high one over the gorge.
    expect(map.bridges).toHaveLength(2);
    for (const b of map.bridges) expect(b.tiles.every((t) => map.tile(t.x, t.z)!.type === 'WATER')).toBe(true);
    const [rope, causeway] = map.bridges.map((b) => b.tiles[0]!.y);
    expect(causeway! - rope!).toBeGreaterThanOrEqual(2);
    expect(r.deck.filter(Boolean)).toHaveLength(5);
    expect(wideRoad(map)).toEqual([]);
    // It only ever climbs, and ends on the highest ground.
    for (let i = 1; i < r.points.length; i++) expect(r.points[i]!.y).toBeGreaterThanOrEqual(r.points[i - 1]!.y);
    expect(r.points[r.points.length - 1]!.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    const s = mapStats(map);
    expect(s.relief).toBe(2.5);
    // Calm and readable: the bank, the middle terrace, the top and Her mound, and nothing else off the road.
    const levels = new Set(map.tiles.filter((t) => ['BUILD', 'HIGH', 'SCENERY', 'BLOCKED'].includes(t.type)).map((t) => t.y));
    expect([...levels].sort()).toEqual([1, 2, 3, 3.5]);
    expect(s.high).toBeGreaterThanOrEqual(6);
    // The flat map had 131 build tiles.
    expect(s.build).toBeGreaterThanOrEqual(131 * 0.93);
    expect(s.build).toBeLessThanOrEqual(131 * 1.07);
  });
  test('the river splits the build area and several build tiles sit beside water', () => {
    const builds = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    const bank = Math.min(...map.bridges.flatMap((b) => b.tiles.map((t) => t.x)));
    const west = builds.filter((t) => t.x < bank), east = builds.filter((t) => t.x > bank);
    expect(west.length).toBeGreaterThanOrEqual(40);
    expect(east.length).toBeGreaterThanOrEqual(40);
    expect(west.length + east.length).toBe(builds.length);
    expect(builds.filter((t) => map.besideWater(t.x, t.z, 1)).length).toBeGreaterThanOrEqual(12);
    // Room for the 2×2 towers on both banks.
    expect(west.some((t) => map.buildable(t.x, t.z, 2))).toBe(true);
    expect(east.some((t) => map.buildable(t.x, t.z, 2))).toBe(true);
  });
  test('affinities, unlocks and wave growth', () => {
    expect(egypt.shrugsOff).toBe('sun');
    expect(egypt.fears).toBe('tide');
    expect(egypt.unlocks).toEqual(['sun', 'bell']);
    const count = (w: WorldDef): number => w.waves.reduce((n, wave) => n + wave.groups.reduce((m, g) => m + g.count, 0), 0);
    // §10.2: at least 12% more enemies than Greece.
    expect(count(egypt)).toBeGreaterThanOrEqual(Math.floor(count(greece) * 1.12));
    // Any role may appear from wave 2.
    expect(egypt.waves[1]!.groups.some((g) => g.unit === 'flyer')).toBe(true);
  });
});

describe.each([['egypt', egypt, EGYPT_PROPS], ['greece', greece, GREECE_PROPS]] as [string, WorldDef, SceneryItem[]][])('%s props and curiosities', (_id, w, props) => {
  const map = new GameMap(w.map);
  const tileOf = (x: number, z: number) => map.tile(Math.round(x), Math.round(z));
  test('no prop stands on buildable ground or on the path', () => {
    for (const it of [...props, ...w.map.scenery]) expect(OFF_LIMITS, `${it.type} at ${it.x},${it.z}`).not.toContain(tileOf(it.x, it.z)?.type ?? 'VOID');
    expect(props.length).toBeGreaterThanOrEqual(45);
  });
  test('every curiosity spot is off the build and path tiles and cannot be hidden by a tower', () => {
    for (const egg of w.eggs)
      for (const s of egg.spots) {
        expect(OFF_LIMITS, `${egg.id} at ${s.x},${s.z}`).not.toContain(tileOf(s.x, s.z)?.type ?? 'VOID');
        // The fixed isometric camera looks down the (+x, +z) diagonal, and each tile along it drops the view by one
        // unit of height. A tower d tiles in front therefore hides the spot only if its top, less d, is above it.
        for (const d of [1, 2, 3]) {
          const t = tileOf(s.x + d, s.z + d);
          const hides = !!t && (t.type === 'BUILD' || t.type === 'HIGH') && t.y + TALLEST_TOWER - d > s.y + 0.1;
          expect(hides, `${egg.id} at ${s.x},${s.z} behind ${t?.x},${t?.z}`).toBe(false);
        }
      }
  });
});

describe('the Unravelled Vizier', () => {
  test('releases 6 Scarab Skitters at 60% and again at 30% health, after a telegraph', () => {
    const sim = sandbox('egypt');
    const boss = spawn(sim, 'miniBoss', 10);
    boss.haltUntil = 0;
    const runners = (): number => sim.enemies.filter((e) => e.kind === 'runner' && !e.dead).length;
    const fired = (): number => sim.events.filter((e) => e.type === 'bossAbility' && e.s === 'unravel').length;
    run(sim, 2);
    expect(runners()).toBe(0);
    sim.damage(boss, boss.maxHp * 0.41, 'elemental', undefined, null);
    sim.step();
    // Telegraphed: he stands still and nothing has spilled out yet.
    expect(sim.events.some((e) => e.type === 'bossTelegraph' && e.s === 'unravel')).toBe(true);
    expect(runners()).toBe(0);
    const at = boss.dist;
    run(sim, 1);
    expect(boss.dist).toBeCloseTo(at, 5);
    expect(fired()).toBe(0);
    run(sim, 0.3);
    expect(fired()).toBe(1);
    expect(runners()).toBe(6);
    // They spill out round him, not at the entrance.
    for (const e of sim.enemies) if (e.kind === 'runner') expect(Math.abs(e.dist - boss.dist)).toBeLessThan(4);
    sim.damage(boss, boss.maxHp * 0.3, 'elemental', undefined, null);
    run(sim, 1.4);
    expect(fired()).toBe(2);
    expect(runners()).toBe(12);
    // Only twice.
    sim.damage(boss, boss.maxHp * 0.2, 'elemental', undefined, null);
    run(sim, 2);
    expect(fired()).toBe(2);
    expect(runners()).toBe(12);
  });
});

describe('the Sphinx of Ash', () => {
  test('is Warded', () => {
    const sim = sandbox('egypt');
    const boss = spawn(sim, 'boss', 5);
    expect(boss.defence).toBe('ward');
    expect(sim.damage(boss, 100, 'physical', undefined, null)).toBeCloseTo(150);
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(50);
  });
  test('every 20 s her riddle silences the 3 towers that have dealt the most damage, for 4 s', () => {
    const sim = sandbox('egypt');
    // Four towers near Her, far from the boss, with a known damage ranking.
    const towers = [build(sim, 'archer', 19, 2), build(sim, 'archer', 20, 2), build(sim, 'archer', 19, 3), build(sim, 'archer', 20, 3)];
    [500, 100, 300, 200].forEach((d, i) => { towers[i]!.dealt = d; });
    const top = [towers[0]!.id, towers[2]!.id, towers[3]!.id].sort();
    const boss = spawn(sim, 'boss', 2);
    boss.haltUntil = 0;
    boss.hp = boss.maxHp = 1e9;
    run(sim, 19.9);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
    run(sim, 0.2);
    // The wind-up marks the three targets but binds nobody yet.
    expect(sim.events.filter((e) => e.type === 'fx' && e.s === 'riddleMark').map((e) => e.id).sort()).toEqual(top);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
    run(sim, 1.5);
    const silenced = towers.filter((t) => sim.tick < t.disabledUntil);
    expect(silenced.map((t) => t.id).sort()).toEqual(top);
    expect(silenced.every((t) => t.disabledKind === 'silence')).toBe(true);
    // 4 s later they are free again without any help.
    run(sim, 4);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
  });
  test('tapping a silenced tower frees it at once; a tower sold during the wind-up escapes', () => {
    const sim = sandbox('egypt');
    const a = build(sim, 'archer', 19, 2), b = build(sim, 'archer', 20, 2), c = build(sim, 'archer', 19, 3);
    a.dealt = 30; b.dealt = 20; c.dealt = 10;
    const boss = spawn(sim, 'boss', 2);
    boss.haltUntil = 0;
    boss.hp = boss.maxHp = 1e9;
    run(sim, 20.5);
    expect(sim.apply({ type: 'Sell', id: c.id })).toBe(true);
    run(sim, 1.2);
    expect(sim.tick < a.disabledUntil && sim.tick < b.disabledUntil).toBe(true);
    expect(sim.apply({ type: 'TapTower', id: a.id })).toBe(true);
    expect(sim.tick >= a.disabledUntil).toBe(true);
    expect(sim.events.some((e) => e.type === 'towerFreed' && e.id === a.id)).toBe(true);
    expect(sim.tick < b.disabledUntil).toBe(true);
    // A free tower cannot be tapped.
    expect(sim.apply({ type: 'TapTower', id: a.id })).toBe(false);
  });
});
