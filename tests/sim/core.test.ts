import { describe, expect, test } from 'vitest';
import { DIFFICULTY } from '../../src/data/difficulty';
import { ENEMIES } from '../../src/data/enemies';
import { TOWER_LIST } from '../../src/data/towers';
import { WORLD_LIST, world } from '../../src/data/worlds';
import { GameMap } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Command } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, replay, run, sandbox, spawn } from './helpers';

describe('damage table (§6.5)', () => {
  const cases: [string, 'physical' | 'elemental' | 'arcane', 'soldier' | 'shieldbearer' | 'flyer', number][] = [
    ['physical vs none', 'physical', 'soldier', 1], ['physical vs armour', 'physical', 'shieldbearer', 0.5], ['physical vs ward', 'physical', 'flyer', 1.5],
    ['elemental vs armour', 'elemental', 'shieldbearer', 1], ['elemental vs ward', 'elemental', 'flyer', 1],
    ['arcane vs armour', 'arcane', 'shieldbearer', 1.5], ['arcane vs ward', 'arcane', 'flyer', 0.5],
  ];
  test.each(cases)('%s', (_n, family, kind, mul) => {
    const sim = sandbox();
    const e = spawn(sim, kind);
    expect(sim.damage(e, 20, family, undefined, null)).toBeCloseTo(20 * mul);
  });
  test('minimum damage is 1', () => {
    const sim = sandbox();
    expect(sim.damage(spawn(sim, 'shieldbearer'), 0.5, 'physical', undefined, null)).toBe(1);
  });
  test('sunder removes armour; brittle, soaked and marked multiply', () => {
    const sim = sandbox();
    const e = spawn(sim, 'brute');
    e.defence = 'armour';
    sim.sunder(e, 4, false);
    expect(sim.damage(e, 10, 'physical', undefined, null)).toBeCloseTo(10);
    sim.freeze(e, 2, undefined, true);
    expect(sim.damage(e, 10, 'physical', undefined, null)).toBeCloseTo(15);
    e.frozenUntil = 0;
    sim.soak(e, 4);
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(15);
    sim.mark(e, 3);
    expect(sim.damage(e, 10, 'arcane', undefined, null)).toBeCloseTo(11.5);
  });
});

describe('statuses (§6.6)', () => {
  test('slows multiply and cap at 75%, 50% for bosses', () => {
    const sim = sandbox();
    const e = spawn(sim, 'soldier');
    sim.applySlow(e, 'a', 0.5, 5);
    expect(sim.speedOf(e)).toBeCloseTo(e.baseSpeed * 0.5);
    sim.applySlow(e, 'b', 0.4, 5);
    expect(sim.speedOf(e)).toBeCloseTo(e.baseSpeed * 0.3);
    sim.applySlow(e, 'c', 0.9, 5);
    expect(sim.speedOf(e)).toBeCloseTo(e.baseSpeed * 0.25);
    const b = spawn(sim, 'boss');
    b.haltUntil = 0;
    sim.applySlow(b, 'a', 0.9, 5);
    expect(sim.speedOf(b)).toBeCloseTo(b.baseSpeed * 0.5);
  });
  test('a second freeze within 6 s lasts half as long; control resistance shortens it', () => {
    const sim = sandbox();
    const e = spawn(sim, 'soldier');
    sim.freeze(e, 2);
    expect(e.frozenUntil - sim.tick).toBe(120);
    run(sim, 3);
    sim.freeze(e, 2);
    expect(e.frozenUntil - sim.tick).toBe(60);
    const brute = spawn(sim, 'brute');
    sim.freeze(brute, 2);
    expect(brute.frozenUntil - sim.tick).toBe(Math.round(120 * (1 - ENEMIES.brute.controlResist)));
  });
  test('knockback is cut by control resistance on brutes and bosses', () => {
    const sim = sandbox();
    const s = spawn(sim, 'soldier', 10), br = spawn(sim, 'brute', 10), bo = spawn(sim, 'boss', 10);
    for (const e of [s, br, bo]) sim.knockback(e, 2);
    expect(s.dist).toBeCloseTo(8);
    expect(br.dist).toBeCloseTo(10 - 2 * (1 - ENEMIES.brute.controlResist));
    expect(bo.dist).toBeCloseTo(9.8);
  });
});

describe('stage flow (§6.2)', () => {
  test('nothing spawns before Play, then a 5 second countdown', () => {
    const sim = sandbox();
    run(sim, 30);
    expect(sim.tick).toBe(0);
    expect(sim.enemies.length).toBe(0);
    sim.apply({ type: 'StartWave' });
    expect(sim.phase).toBe('countdown');
    run(sim, 4.9);
    expect(sim.enemies.length).toBe(0);
    run(sim, 0.3);
    expect(sim.phase).toBe('wave');
    expect(sim.enemies.length).toBeGreaterThan(0);
  });
  test('selling in Prepare refunds in full; later at the difficulty rate', () => {
    const sim = sandbox();
    const before = sim.coins;
    const t = build(sim, 'archer', 8, 11, 2);
    sim.apply({ type: 'Sell', id: t.id });
    expect(sim.coins).toBe(before);
    const u = build(sim, 'archer', 8, 11);
    sim.apply({ type: 'StartWave' });
    run(sim, 12);
    expect(u.hasFired).toBe(true);
    const c = sim.coins;
    sim.apply({ type: 'Sell', id: u.id });
    expect(sim.coins - c).toBe(Math.floor(100 * DIFFICULTY.medium.sellRate));
  });
  test('a leak costs lives; lives at zero is defeat; a boss leak ends the stage', () => {
    const sim = sandbox();
    const len = sim.map.routes[0]!.length;
    spawn(sim, 'brute', len - 0.01);
    run(sim, 0.1);
    expect(sim.lives).toBe(20 - ENEMIES.brute.lifeCost);
    const b = spawn(sim, 'boss', len - 0.01);
    b.haltUntil = 0;
    run(sim, 0.1);
    expect(sim.phase).toBe('defeat');
  });
  test('upgrade prices follow 0.6/0.9/1.4/2 and 3.5 of the build price', () => {
    for (const t of TOWER_LIST) {
      const r5 = (v: number) => Math.round(v / 5) * 5;
      expect(t.upgrades.map((u) => u.cost)).toEqual([0.6, 0.9, 1.4, 2].map((m) => r5(t.cost * m)));
      expect(t.powers.active.cost).toBe(r5(t.cost * 3.5));
      expect(t.powers.alwaysOn.cost).toBe(r5(t.cost * 3.5));
    }
  });
});

describe('maps', () => {
  test.each(WORLD_LIST.map((w) => [w.id, w] as const))('%s is valid', (_id, w) => {
    const map = new GameMap(w.map);
    expect(map.groundRoutes.length).toBeGreaterThan(0);
    const land = map.tiles.filter((t) => !['VOID', 'WATER', 'PATH', 'ENTRANCE', 'MONUMENT'].includes(t.type));
    const buildable = land.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    expect(buildable.length / land.length).toBeGreaterThanOrEqual(0.45);
    expect(map.tiles.filter((t) => t.type === 'HIGH').length).toBeGreaterThanOrEqual(6);
    expect(map.width).toBeGreaterThanOrEqual(18);
    expect(map.width).toBeLessThanOrEqual(26);
    // The monument stands on the highest ground.
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    expect(w.waves[4]!.groups.some((g) => g.unit === 'miniBoss')).toBe(true);
    expect(w.waves[9]!.groups.some((g) => g.unit === 'boss')).toBe(true);
  });
});

describe('determinism (§22.2)', () => {
  const script = new Map<number, Command[]>([
    [0, [{ type: 'PlaceTower', tower: 'archer', x: 8, z: 11 }, { type: 'PlaceTower', tower: 'frost', x: 12, z: 9 }, { type: 'StartWave' }]],
    [900, [{ type: 'PlaceTower', tower: 'catapult', x: 8, z: 9 }, { type: 'Upgrade', id: 1 }]],
    [2400, [{ type: 'PlaceTower', tower: 'archer', x: 16, z: 9 }, { type: 'Upgrade', id: 2 }]],
  ]);
  const make = () => new Sim(makeConfig('greece', 'medium', 42), { world: world('greece'), recordEvents: false });
  test('same seed and commands give the same hash across 100 runs', () => {
    const first = replay(make, script, 9000);
    for (let i = 0; i < 99; i++) expect(replay(make, script, 9000)).toBe(first);
    // As the determinism suite's replays: quick alone, over the default 5 s when the machine is busy.
  }, 30_000);
  test('a different seed gives a different run', () => {
    const a = runStage(makeConfig('greece', 'medium', 1), competentBot(1));
    const b = runStage(makeConfig('greece', 'medium', 2), competentBot(2));
    expect(a.hash).not.toBe(b.hash);
  });
  test('resume equivalence: restoring a wave-boundary snapshot matches the uninterrupted run', () => {
    const play = (sim: Sim, untilWave: number) => {
      const bot = competentBot(7);
      let guard = 0;
      while (sim.phase !== 'victory' && sim.phase !== 'defeat' && guard++ < 400000) {
        if (sim.phase === 'between' && sim.waveIndex >= untilWave) return;
        if (guard % 20 === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
        sim.step();
      }
    };
    const cfg = { ...makeConfig('greece', 'medium', 7), autoStart: false };
    const a = new Sim(cfg, { world: world('greece'), recordEvents: false });
    play(a, 3);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot));
    const b = Sim.restore(snap, { world: world('greece'), recordEvents: false });
    expect(b.hash()).toBe(a.hash());
    // Continue both with identical scripted commands (a fresh bot each, so their RNG streams match).
    const cont = (sim: Sim) => {
      const bot = competentBot(99);
      let guard = 0;
      while (sim.phase !== 'victory' && sim.phase !== 'defeat' && guard++ < 400000) {
        if (guard % 20 === 0 || sim.phase === 'between') bot(sim);
        sim.step();
      }
      return sim.hash();
    };
    expect(cont(b)).toBe(cont(a));
  });
  test('a full stage simulates at 300x real time or better', () => {
    const t0 = performance.now();
    const r = runStage(makeConfig('greece', 'medium', 3), competentBot(3));
    const speed = r.ticks / 60 / ((performance.now() - t0) / 1000);
    expect(speed).toBeGreaterThan(300);
  });
});
