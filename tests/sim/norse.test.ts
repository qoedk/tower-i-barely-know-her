import { describe, expect, test } from 'vitest';
import { world } from '../../src/data/worlds';
import { GameMap } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { build, run, sandbox, spawn } from './helpers';

const w = world('norse');

function due(sim: Sim, e: Enemy) {
  const st = e.abilities[0]!;
  st.next = sim.tick;
  return st;
}

describe('Norse map (§9.4)', () => {
  const map = new GameMap(w.map);
  test('one long route from the landing that crosses itself at the rope bridge', () => {
    expect(map.groundRoutes.length).toBe(1);
    const r = map.groundRoutes[0]!;
    expect(r.length).toBeGreaterThanOrEqual(54);
    const seen = new Map<string, number>();
    for (const p of r.points) seen.set(`${p.x},${p.z}`, (seen.get(`${p.x},${p.z}`) ?? 0) + 1);
    const twice = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
    expect(twice).toEqual(['13,9']);
    const bridge = w.map.scenery.find((s) => s.type === 'ropeBridge')!;
    expect(`${bridge.x},${bridge.z}`).toBe('13,9');
  });
  test('a tower beside the crossing covers two stretches of the route', () => {
    const r = map.groundRoutes[0]!;
    const inRange = r.points.map((p, i) => ((p.x - 12) ** 2 + (p.z - 8) ** 2 <= 9 ? i : -1)).filter((i) => i >= 0);
    let runs = 1;
    for (let i = 1; i < inRange.length; i++) if (inRange[i]! - inRange[i - 1]! > 3) runs++;
    expect(runs).toBeGreaterThanOrEqual(2);
    expect(map.buildable(12, 8, 1)).toBe(true);
  });
  test('eggs and props keep off buildable ground and the road', () => {
    const type = (x: number, z: number) => map.tile(Math.round(x), Math.round(z))?.type;
    for (const egg of w.eggs) for (const s of egg.spots) expect(['BUILD', 'HIGH', 'PATH', 'ENTRANCE', 'MONUMENT']).not.toContain(type(s.x, s.z));
    for (const it of w.map.scenery) if (it.type !== 'ropeBridge') expect(['BUILD', 'HIGH', 'PATH', 'MONUMENT']).not.toContain(type(it.x, it.z));
  });
  test('shrugs off Frost and fears Sun (§6.7)', () => {
    const sim = sandbox('norse');
    expect(sim.affinity('frost')).toBeCloseTo(0.6);
    expect(sim.affinity('sun')).toBeCloseTo(1.4);
  });
});

describe('The Draugr Jarl: Shield Wall', () => {
  test('after a 1 s wind-up, enemies within 3 tiles are Armoured for 4 s', () => {
    const sim = sandbox('norse');
    const jarl = spawn(sim, 'miniBoss', 10);
    const near = spawn(sim, 'soldier', 8), far = spawn(sim, 'soldier', 2);
    expect(jarl.boss!.abilities[0]).toMatchObject({ type: 'shieldWall', every: 10, telegraph: 1 });
    expect(sim.damage(near, 20, 'physical', undefined, null)).toBeCloseTo(20);
    due(sim, jarl);
    run(sim, 1.1);
    expect(sim.defenceOf(near)).toBe('armour');
    expect(sim.defenceOf(jarl)).toBe('armour');
    expect(sim.defenceOf(far)).toBe('none');
    expect(sim.damage(near, 20, 'physical', undefined, null)).toBeCloseTo(10);
    expect(sim.damage(near, 20, 'arcane', undefined, null)).toBeCloseTo(30);
    // Sunder strips the borrowed armour like any other.
    sim.sunder(near, 1, false);
    expect(sim.damage(near, 20, 'physical', undefined, null)).toBeCloseTo(20);
    run(sim, 4);
    expect(sim.defenceOf(near)).toBe('none');
  });
  test('it comes round every 10 s', () => {
    const sim = sandbox('norse');
    spawn(sim, 'miniBoss', 5);
    run(sim, 9.9);
    expect(sim.events.some((e) => e.type === 'bossTelegraph')).toBe(false);
    run(sim, 1.3);
    expect(sim.events.filter((e) => e.type === 'bossAbility' && e.s === 'shieldWall').length).toBe(1);
  });
});

describe('Hrímkaldr: Blizzard', () => {
  /** The Jötunn standing at (6, 12) on the shore road, about to cast. */
  function stage() {
    const sim = sandbox('norse');
    const near = build(sim, 'archer', 6, 11), far = build(sim, 'archer', 12, 2);
    const boss = spawn(sim, 'boss', 5);
    due(sim, boss);
    return { sim, near, far, boss };
  }
  test('towers within 3 tiles freeze solid for 3 s; others are untouched', () => {
    const { sim, near, far, boss } = stage();
    expect(boss.boss!.abilities[0]).toMatchObject({ type: 'blizzard', every: 18, telegraph: 1.5 });
    run(sim, 1.4);
    expect(near.disabledUntil).toBe(0);
    run(sim, 0.2);
    expect(near.disabledKind).toBe('frozen');
    expect(near.disabledUntil - sim.tick).toBeGreaterThan(160);
    expect(near.disabledUntil - sim.tick).toBeLessThanOrEqual(180);
    expect(far.disabledUntil).toBe(0);
    expect(sim.events.some((e) => e.type === 'towerDisabled' && e.s === 'frozen' && e.id === near.id)).toBe(true);
    run(sim, 3);
    expect(sim.tick).toBeGreaterThanOrEqual(near.disabledUntil);
  });
  test('a frozen tower does not fire, and a tap thaws it', () => {
    const { sim, near } = stage();
    run(sim, 1.6);
    expect(sim.apply({ type: 'TapTower', id: near.id })).toBe(true);
    expect(sim.tick).toBeGreaterThanOrEqual(near.disabledUntil);
    expect(sim.events.some((e) => e.type === 'towerFreed' && e.id === near.id)).toBe(true);
    expect(sim.apply({ type: 'TapTower', id: near.id })).toBe(false);
  });
  test('Sun Prisms cannot be frozen and keep towers within 2 tiles thawed', () => {
    const { sim, near } = stage();
    const prism = build(sim, 'sun', 7, 10);
    const warmed = build(sim, 'archer', 7, 11), cold = build(sim, 'archer', 4, 11);
    run(sim, 1.6);
    expect(prism.disabledUntil).toBe(0);
    expect(warmed.disabledUntil).toBe(0);
    expect(near.disabledUntil).toBe(0);
    expect(cold.disabledKind).toBe('frozen');
    // A prism built beside a frozen tower thaws it at once.
    build(sim, 'sun', 3, 11);
    run(sim, 0.05);
    expect(sim.tick).toBeGreaterThanOrEqual(cold.disabledUntil);
    expect(sim.events.some((e) => e.type === 'towerFreed' && e.s === 'sun' && e.id === cold.id)).toBe(true);
  });
  test('he is immune to Frost: no freeze, and frost slows slide off', () => {
    const sim = sandbox('norse');
    const boss = spawn(sim, 'boss', 5);
    sim.freeze(boss, 3);
    expect(sim.isFrozen(boss)).toBe(false);
    sim.applySlow(boss, 'frost', 0.4, 5, 'frost');
    sim.applySlow(boss, 'other', 0.2, 5);
    run(sim, 0.1);
    expect(sim.speedOf(boss)).toBeCloseTo(boss.baseSpeed * 0.8);
  });
});
