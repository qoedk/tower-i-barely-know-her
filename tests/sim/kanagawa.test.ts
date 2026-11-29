import { describe, expect, test } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { GREAT_WAVE, kanagawa } from '../../src/data/worlds/kanagawa';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { sec } from '../../src/sim/types';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);

describe('Kanagawa map', () => {
  const map = new GameMap(kanagawa.map);
  test('tide tiles are exactly the low ground, on the boardwalk and on buildable sandbars', () => {
    const tide = map.tiles.filter((t) => t.tide);
    expect(tide.length).toBeGreaterThan(30);
    for (const t of tide) {
      expect(t.y).toBe(0.5);
      expect(t.type).not.toBe('WATER');
    }
    expect(tide.some((t) => t.type === 'PATH')).toBe(true);
    expect(tide.filter((t) => t.type === 'BUILD').length).toBeGreaterThanOrEqual(10);
    // Most of the buildable ground stays dry, so The Wave is a choice and not a tax.
    const buildable = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    expect(buildable.filter((t) => t.tide).length / buildable.length).toBeLessThan(0.4);
  });
  test('every leg of the boardwalk has open water on the side Umibōzu wades', () => {
    const r = map.groundRoutes[0]!;
    let paths = 0;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i]!, b = r.points[i + 1]!, prev = r.points[i - 1] ?? a;
      const ang = Math.atan2(b.x - a.x, b.z - a.z);
      const lane = map.tile(Math.round(a.x + Math.cos(ang)), Math.round(a.z - Math.sin(ang)))!;
      const straight = b.x - a.x === a.x - prev.x && b.z - a.z === a.z - prev.z;
      // On a straight stretch the lane is water; at a turn it may be the boardwalk he is swinging round.
      if (straight && i > 0 && !(r.deck[i] && map.tile(a.x, a.z)!.type === 'PATH')) expect(lane.type, `beside ${a.x},${a.z}`).toBe('WATER');
      else expect(['WATER', 'PATH']).toContain(lane.type);
      if (lane.type === 'PATH') paths++;
    }
    // The bends only: everywhere else he is in open water.
    expect(paths).toBeLessThanOrEqual(8);
  });
  test('the route is long and the eggs sit clear of buildable and path tiles', () => {
    expect(map.groundRoutes[0]!.length).toBeGreaterThanOrEqual(50);
    for (const egg of kanagawa.eggs)
      for (const s of egg.spots) {
        // The tile the spot covers on screen: follow the fixed camera's line of sight down to the sea.
        const t = map.tile(Math.round(s.x - s.y), Math.round(s.z - s.y));
        expect(!t || t.type === 'WATER', `${egg.id} at ${s.x},${s.z}`).toBe(true);
        // And §13: no egg hangs over path or buildable ground, however high it is.
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'WATER', `${egg.id} above ${s.x},${s.z}`).toBe(true);
      }
  });
  test('the simplified map (DECISIONS 25): three rocks, three levels, two bridges and one switchback', () => {
    const s = mapStats(map), r = map.groundRoutes[0]!;
    // The four-bridge map it replaced was 55 tiles long with 95 build tiles, 19 of them high.
    expect(s.routes.boat).toBe(54);
    expect(s.build).toBeGreaterThanOrEqual(95 * 0.94);
    expect(s.build).toBeLessThanOrEqual(95 * 1.05);
    expect(s.high).toBeGreaterThanOrEqual(12);
    expect(s.bridges).toBe(2);
    expect(wideRoad(map)).toEqual([]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    expect(r.points[0]!.y).toBe(0.5);
    // Three levels of ground and no more: the beach, the heads of the rocks, the high ground. The road has no others.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0.5, 1.5, 2.5]);
    expect(s.relief).toBe(2);
    // Both bridges cross open water only: the road never passes over or under itself.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.length).toBe(4);
    for (const p of decks) expect(map.tile(p.x, p.z)!.type).toBe('WATER');
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
    // No straight longer than six tiles, and the road dips back onto tide tiles twice after leaving the beach:
    // at the foot of the first rock and again on the far side of the plank span.
    let run = 0, dips = 0;
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1]!, b = r.points[i]!, c = r.points[i - 2];
      run = c && b.x - a.x === a.x - c.x && b.z - a.z === a.z - c.z ? run + 1 : 1;
      expect(run, `straight ending at ${b.x},${b.z}`).toBeLessThanOrEqual(6);
      const wet = (p: { x: number; z: number }, k: number): boolean => !r.deck[k] && map.tile(p.x, p.z)!.tide;
      if (i > 8 && wet(b, i) && !wet(a, i - 1)) dips++;
    }
    expect(dips).toBe(2);
    // A strong spot and a weak one: a tile inside the switchback sees three times the road a back-ridge corner does.
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    expect(map.buildable(13, 8, 1) && map.buildable(5, 3, 1)).toBe(true);
    expect(reach(13, 8)).toBeGreaterThanOrEqual(reach(5, 3) * 3);
  });
  test('props keep off the road and off build ground, and some stand inside the print', () => {
    let interior = 0;
    for (const it of kanagawa.map.scenery.slice(6)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'BLOCKED', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(t?.type);
      if (it.x > 4 && it.x < 22.6 && it.z > 2.5 && it.z < 12.9) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(8);
  });
  test('world rules: Tide shrugged off, Storm feared, The Wave as the stage event, ten waves with both bosses', () => {
    expect(kanagawa.shrugsOff).toBe('tide');
    expect(kanagawa.fears).toBe('storm');
    expect(kanagawa.stageEvent).toBe('theWave');
    expect(kanagawa.miniBoss.id).toBe('inkOctopus');
    expect(kanagawa.boss.immuneKnockback).toBe(true);
    const sim = sandbox('kanagawa');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'tide', null)).toBeCloseTo(6);
  });
});

describe('The Ink Octopus', () => {
  test('every 12 s an ink cloud halves the range of towers within 2.5 tiles for 4 s', () => {
    const sim = sandbox('kanagawa');
    const near = build(sim, 'archer', 4, 7), far = build(sim, 'archer', 8, 9);
    const boss = spawn(sim, 'miniBoss', 8);
    boss.baseSpeed = 0;
    expect(boss.x).toBe(5);
    expect(boss.z).toBe(6);
    const full = sim.towerRange(near), fullFar = sim.towerRange(far);
    run(sim, 11.9);
    expect(fx(sim, 'bossTelegraph', 'inkCloud').length).toBe(0);
    run(sim, 0.2);
    // The wind-up is announced a full second before the cloud lands.
    expect(fx(sim, 'bossTelegraph', 'inkCloud').length).toBe(1);
    expect(sim.towerRange(near)).toBeCloseTo(full);
    run(sim, 1);
    expect(fx(sim, 'fx', 'inkCloud').length).toBe(1);
    expect(fx(sim, 'fx', 'inkCloud')[0]!.x2).toBe(2.5);
    expect(sim.towerRange(near)).toBeCloseTo(full * 0.5);
    expect(sim.towerRange(far)).toBeCloseTo(fullFar);
    expect(sim.zones.some((z) => z.kind === 'ink')).toBe(true);
    run(sim, 3.8);
    expect(sim.towerRange(near)).toBeCloseTo(full * 0.5);
    run(sim, 0.4);
    expect(sim.towerRange(near)).toBeCloseTo(full);
    // And again twelve seconds after the first.
    run(sim, 9);
    expect(fx(sim, 'fx', 'inkCloud').length).toBe(2);
  });
});

describe('Umibōzu', () => {
  test('immune to knockback and to being swept away', () => {
    const sim = sandbox('kanagawa');
    const boss = spawn(sim, 'boss', 10);
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(10);
    sim.sweep(boss, null);
    expect(boss.dead).toBe(false);
  });
  test('Capsize every 20 s: towers within 2 tiles are stunned for 2.5 s and nearby enemies hurry for 3 s', () => {
    const sim = sandbox('kanagawa');
    const near = build(sim, 'archer', 4, 7), far = build(sim, 'archer', 8, 9);
    const boss = spawn(sim, 'boss', 8);
    boss.baseSpeed = 0;
    run(sim, 20.5);
    expect(fx(sim, 'bossTelegraph', 'capsize').length).toBe(1);
    expect(fx(sim, 'fx', 'capsize').length).toBe(0);
    const close = spawn(sim, 'soldier', 7.5), away = spawn(sim, 'soldier', 1);
    close.baseSpeed = away.baseSpeed = 0.001;
    run(sim, 0.8);
    expect(fx(sim, 'fx', 'capsize').length).toBe(1);
    expect(near.disabledKind).toBe('stun');
    expect(near.disabledUntil - sim.tick).toBeGreaterThan(sec(2.3));
    expect(near.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(2.5));
    expect(far.disabledUntil).toBe(0);
    expect(sim.speedOf(close)).toBeCloseTo(0.0013);
    expect(sim.speedOf(away)).toBeCloseTo(0.001);
    run(sim, 3.1);
    expect(sim.speedOf(close)).toBeCloseTo(0.001);
    expect(sim.tick).toBeGreaterThanOrEqual(near.disabledUntil);
  });
  test('below 40% health The Wave breaks every 10 s', () => {
    const sim = sandbox('kanagawa');
    const boss = spawn(sim, 'boss', 8);
    boss.baseSpeed = 0;
    run(sim, 5);
    expect(fx(sim, 'stageEventWarn', 'wave').length).toBe(0);
    boss.hp = boss.maxHp * 0.39;
    run(sim, 1.1);
    expect(fx(sim, 'bossTelegraph', 'greatWave').length).toBe(1);
    expect(fx(sim, 'stageEventWarn', 'wave').length).toBe(1);
    run(sim, 3);
    expect(fx(sim, 'stageEvent', 'wave').length).toBe(1);
    run(sim, 20);
    expect(fx(sim, 'stageEvent', 'wave').length).toBe(3);
  });
});

describe('The Wave (stage event)', () => {
  test('a 3 s swell, then enemies on tide tiles go back 2 tiles and towers there stop for 3 s', () => {
    const sim = sandbox('kanagawa');
    const low = build(sim, 'archer', 5, 11), lowBig = build(sim, 'catapult', 6, 11), dry = build(sim, 'archer', 4, 7);
    const soldier = spawn(sim, 'soldier', 21), brute = spawn(sim, 'brute', 22), dryOne = spawn(sim, 'soldier', 5), flyer = spawn(sim, 'flyer', 3);
    for (const e of [soldier, brute, dryOne, flyer]) e.baseSpeed = 0;
    expect(sim.map.tile(soldier.x, soldier.z)!.tide).toBe(true);
    expect(sim.map.tile(dryOne.x, dryOne.z)!.tide).toBe(false);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    expect(fx(sim, 'stageEventWarn', 'wave')[0]!.v).toBe(3);
    run(sim, 2.9);
    expect(soldier.dist).toBe(21);
    expect(low.disabledUntil).toBe(0);
    expect(fx(sim, 'stageEvent', 'wave').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'stageEvent', 'wave').length).toBe(1);
    expect(fx(sim, 'fx', 'waveBreak').length).toBe(1);
    expect(soldier.dist).toBe(19);
    // Brutes shrug off most of a control effect.
    expect(brute.dist).toBeCloseTo(22 - 2 * (1 - ENEMIES.brute.controlResist));
    expect(dryOne.dist).toBe(5);
    expect(flyer.dist).toBe(3);
    expect(fx(sim, 'fx', 'waveWash').length).toBe(2);
    for (const t of [low, lowBig]) {
      expect(t.disabledKind).toBe('tide');
      expect(t.disabledUntil - sim.tick).toBeGreaterThan(sec(2.8));
      expect(t.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(3));
    }
    expect(dry.disabledUntil).toBe(0);
    run(sim, 3.1);
    expect(sim.tick).toBeGreaterThanOrEqual(low.disabledUntil);
  });
  test('it breaks into the waves that follow waves 3, 6 and 9, and no others', () => {
    const times = (wave: number): number[] => {
      const sim = sandbox('kanagawa');
      sim.apply({ type: 'Dev', action: 'invulnerable' });
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      sim.apply({ type: 'StartWave' });
      run(sim, 5 + GREAT_WAVE.delay + GREAT_WAVE.swell + 1);
      return [fx(sim, 'stageEventWarn', 'wave').length, fx(sim, 'stageEvent', 'wave').length];
    };
    for (const w of [4, 7, 10]) expect(times(w), `wave ${w}`).toEqual([1, 1]);
    for (const w of [1, 2, 3, 5, 6, 8, 9]) expect(times(w), `wave ${w}`).toEqual([0, 0]);
  });
  test('the swell starts 12 s into the wave and a cleared wave 3 announces the gathering sea', () => {
    const sim = sandbox('kanagawa');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
    sim.apply({ type: 'StartWave' });
    run(sim, 5 + GREAT_WAVE.delay - 0.1);
    expect(fx(sim, 'stageEventWarn', 'wave').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'stageEventWarn', 'wave').length).toBe(1);
    const again = sandbox('kanagawa');
    again.apply({ type: 'Dev', action: 'jumpWave', n: 3 });
    again.apply({ type: 'StartWave' });
    run(again, 6);
    again.apply({ type: 'Dev', action: 'skipWave' });
    run(again, 0.1);
    expect(again.waveIndex).toBe(3);
    expect(fx(again, 'fx', 'waveGather').length).toBe(1);
  });
  test('the same seed gives the same sea', () => {
    const play = (): string => {
      const sim = sandbox('kanagawa', 'medium', 5);
      sim.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(sim, 'archer', 5, 11);
      build(sim, 'storm', 4, 7);
      sim.apply({ type: 'StartWave' });
      run(sim, 40);
      return sim.hash();
    };
    expect(play()).toBe(play());
  });
});
