import { describe, expect, test } from 'vitest';
import { world } from '../../src/data/worlds';
import { GameMap, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { run, sandbox, spawn } from './helpers';

const w = world('aztec');

/** Make the first ability due now and return its state. */
function due(sim: Sim, e: Enemy) {
  const st = e.abilities[0]!;
  st.next = sim.tick;
  return st;
}

describe('Aztec map (§9.3)', () => {
  const map = new GameMap(w.map);
  test('two entrances meet at the plaza and share the temple stair', () => {
    expect(map.groundRoutes.map((r) => r.name)).toEqual(['north', 'west']);
    expect(map.entrances.length).toBe(2);
    const [north, west] = map.groundRoutes as [typeof map.groundRoutes[number], typeof map.groundRoutes[number]];
    const key = (p: { x: number; z: number }) => `${p.x},${p.z}`;
    const shared = west.points.filter((p) => north.points.some((q) => key(q) === key(p)));
    expect(key(shared[0]!)).toBe('15,11');
    // They merge once: every shared tile lies at the end of both routes, and nothing is visited twice.
    expect(shared.length).toBe(26);
    for (const r of [north, west]) {
      expect(r.points.slice(-shared.length).map(key)).toEqual(shared.map(key));
      expect(new Set(r.points.map(key)).size).toBe(r.points.length);
    }
    // Until the last few steps into the plaza the two causeways keep at least two tiles of garden or water
    // between them.
    const own = (r: typeof north) => r.points.slice(0, -shared.length - 3);
    for (const p of own(north)) for (const q of own(west)) expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.z - q.z))).toBeGreaterThan(2);
    expect(wideRoad(map)).toEqual([]);
    // The stair to Her never goes down.
    const stair = north.points.slice(-12);
    for (let i = 1; i < stair.length; i++) expect(stair[i]!.y).toBeGreaterThanOrEqual(stair[i - 1]!.y);
    expect(map.routes.filter((r) => r.air).map((r) => r.name)).toEqual(['air:north', 'air:west']);
  });
  test('the shared road climbs level by level and reaches the temple rock on a rope bridge', () => {
    const [north, west] = map.groundRoutes as [typeof map.groundRoutes[number], typeof map.groundRoutes[number]];
    // From the plaza on, neither route ever steps down, and never by more than half a unit at once.
    for (const r of [north, west]) {
      const from = r.points.findIndex((p) => p.x === 15 && p.z === 11);
      for (let i = from + 1; i < r.points.length; i++) {
        const d = r.points[i]!.y - r.points[i - 1]!.y;
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(0.5);
      }
    }
    expect(map.monument.y - north.points[0]!.y).toBe(3);
    // Three levels of ground and no more (DECISIONS 25): lake gardens, the middle terrace, the temple rock.
    const ground = map.tiles.filter((t) => ['BUILD', 'HIGH', 'SCENERY', 'BLOCKED'].includes(t.type));
    expect([...new Set(ground.map((t) => t.y))].sort()).toEqual([0.5, 2, 3.5]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    // No road crosses another any more: the one deck on the map is the rope bridge, and the only tiles
    // either route walks on a deck are its three.
    expect(map.bridges.map((b) => b.style)).toEqual(['rope']);
    expect(north.deck.filter(Boolean).length).toBe(3);
    // The rope bridge climbs from the middle terrace to the temple rock, over open water.
    const rope = map.bridges[0]!;
    expect(rope.by).toBeGreaterThan(rope.ay);
    expect(rope.tiles.every((t) => map.tile(t.x, t.z)!.type === 'WATER')).toBe(true);
    // A tower on the terrace's high ground stands inside the sweep, with the road on three sides of it.
    expect(map.tile(11, 5)!.type).toBe('HIGH');
    expect(map.buildable(11, 5, 1)).toBe(true);
  });
  test('both entrances are active in every wave from wave 4 (§10.2)', () => {
    w.waves.forEach((wave, i) => {
      const used = new Set(wave.groups.map((g) => g.route ?? 'north'));
      if (i >= 3) expect([...used].sort()).toEqual(['north', 'west']);
      for (const g of wave.groups) expect(['north', 'west']).toContain(g.route);
    });
  });
  test('space is tight: far fewer build tiles than Greece, and eggs and props keep off them', () => {
    const buildable = (m: GameMap) => m.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').length;
    expect(buildable(map)).toBeLessThan(buildable(new GameMap(world('greece').map)) * 0.75);
    const type = (x: number, z: number) => map.tile(Math.round(x), Math.round(z))?.type;
    for (const egg of w.eggs) for (const s of egg.spots) expect(['BUILD', 'HIGH', 'PATH', 'ENTRANCE', 'MONUMENT']).not.toContain(type(s.x, s.z));
    for (const it of w.map.scenery) if (it.type !== 'plaza') expect(['BUILD', 'HIGH', 'PATH', 'MONUMENT']).not.toContain(type(it.x, it.z));
  });
  test('shrugs off Tide and fears Frost (§6.7)', () => {
    const sim = sandbox('aztec');
    expect(sim.affinity('tide')).toBeCloseTo(0.6);
    expect(sim.affinity('frost')).toBeCloseTo(1.4);
    expect(sim.affinity('storm')).toBe(1);
  });
});

describe('The Eagle Captain: rallying cry', () => {
  test('after a 1 s wind-up, enemies within 3 tiles move 30% faster for 4 s', () => {
    const sim = sandbox('aztec');
    const cap = spawn(sim, 'miniBoss', 10);
    const near = spawn(sim, 'soldier', 8), far = spawn(sim, 'soldier', 2);
    expect(cap.boss!.abilities[0]).toMatchObject({ type: 'rally', every: 12, telegraph: 1 });
    due(sim, cap);
    run(sim, 0.5);
    expect(sim.speedOf(near)).toBeCloseTo(near.baseSpeed);
    run(sim, 0.6);
    expect(sim.speedOf(near)).toBeCloseTo(near.baseSpeed * 1.3);
    expect(sim.speedOf(cap)).toBeCloseTo(cap.baseSpeed * 1.3);
    expect(sim.speedOf(far)).toBeCloseTo(far.baseSpeed);
    run(sim, 4);
    expect(sim.speedOf(near)).toBeCloseTo(near.baseSpeed);
  });
  test('it comes round every 12 s', () => {
    const sim = sandbox('aztec');
    const cap = spawn(sim, 'miniBoss', 5);
    run(sim, 11.9);
    expect(sim.events.filter((e) => e.type === 'bossTelegraph').length).toBe(0);
    run(sim, 1.3);
    expect(sim.events.filter((e) => e.type === 'bossAbility' && e.s === 'rally' && e.id === cap.id).length).toBe(1);
  });
});

describe('The Jaguar Colossus: leap and roar', () => {
  test('is Armoured, crouches still for 1.5 s, then lands 2.5 tiles on', () => {
    const sim = sandbox('aztec');
    const boss = spawn(sim, 'boss', 10);
    expect(sim.defenceOf(boss)).toBe('armour');
    expect(boss.boss!.abilities[0]).toMatchObject({ type: 'leap', every: 15, telegraph: 1.5 });
    due(sim, boss);
    run(sim, 0.1);
    const crouchAt = boss.dist;
    run(sim, 1.3);
    expect(boss.dist).toBeCloseTo(crouchAt);
    run(sim, 0.2);
    expect(boss.dist).toBeGreaterThan(crouchAt + 2.5);
    expect(boss.dist).toBeLessThan(crouchAt + 2.7);
  });
  test('the roar on landing clears slows within 3 tiles of where it lands, and only there', () => {
    const sim = sandbox('aztec');
    const boss = spawn(sim, 'boss', 10);
    const near = spawn(sim, 'soldier', 12), far = spawn(sim, 'soldier', 3);
    for (const e of [boss, near, far]) sim.applySlow(e, 'test', 0.5, 30);
    due(sim, boss);
    run(sim, 1.7);
    expect(near.slows.length).toBe(0);
    expect(boss.slows.length).toBe(0);
    expect(sim.speedOf(far)).toBeCloseTo(far.baseSpeed * 0.5);
  });
  test.each(['knockback', 'rewind', 'freeze'] as const)('a %s during the crouch cancels the leap', (how) => {
    const sim = sandbox('aztec');
    const boss = spawn(sim, 'boss', 10);
    run(sim, 2);
    const st = due(sim, boss);
    run(sim, 0.5);
    expect(st.windupUntil).toBeGreaterThan(sim.tick);
    if (how === 'knockback') sim.knockback(boss, 1);
    else if (how === 'rewind') sim.rewindTo(boss, 1);
    else sim.freeze(boss, 1);
    expect(st.windupUntil).toBe(-1);
    const at = boss.dist;
    run(sim, 3);
    expect(boss.dist - at).toBeLessThan(2);
    expect(sim.events.some((e) => e.type === 'bossAbility' && e.s === 'cancel:leap')).toBe(true);
    expect(sim.events.some((e) => e.type === 'bossAbility' && e.s === 'leap')).toBe(false);
  });
  test('it never leaps past Her', () => {
    const sim = sandbox('aztec');
    const len = sim.map.routes[0]!.length;
    const boss = spawn(sim, 'boss', len - 1);
    due(sim, boss);
    run(sim, 1.55);
    expect(boss.dead).toBe(false);
    expect(boss.dist).toBeLessThan(len);
  });
});
