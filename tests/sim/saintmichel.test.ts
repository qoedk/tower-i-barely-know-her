import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { TIDE, saintmichel } from '../../src/data/worlds/saintmichel';
import { en } from '../../src/i18n/en';
import { tideIsHigh, tideLevel } from '../../src/sim/events/saintmichel';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { sec } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;

describe('Mont-Saint-Michel map', () => {
  const map = new GameMap(saintmichel.map);
  const r = map.groundRoutes[0]!;

  test('the eighth world: tier 7, right after Kanagawa, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('saintmichel')).toBe(7);
    expect(WORLD_IDS[6]).toBe('kanagawa');
    expect(WORLD_BALANCE.saintmichel.startCoins).toBeGreaterThan(WORLD_BALANCE.kanagawa.startCoins);
    expect(saintmichel.unlocks).toEqual([]);
  });

  test('the owner\'s limit: one bridge, three levels, one road that only ever climbs', () => {
    const s = mapStats(map);
    expect(s.routes.causeway).toBe(50);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(75);
    expect(s.high).toBeGreaterThanOrEqual(8);
    expect(wideRoad(map)).toEqual([]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 1, 2]);
    expect(map.monument.y).toBe(2);
    for (let i = 1; i < r.points.length; i++) {
      const d = r.points[i]!.y - r.points[i - 1]!.y;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
    }
    // The road never crosses itself, and the bridge carries it over open water only.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.length).toBe(2);
    for (const p of decks) expect(map.tile(p.x, p.z)!.type).toBe('WATER');
    // No more than ten corners between the far shore and Her: a zigzag the eye follows in one pass.
    expect(saintmichel.map.routes.causeway!.length).toBeLessThanOrEqual(11);
  });

  test('tide ground is exactly the sands and the low causeway: land at sea level, never open water', () => {
    const tide = map.tiles.filter((t) => t.tide);
    for (const t of map.tiles) expect(t.tide, `${t.x},${t.z}`).toBe(t.y === 0 && t.type !== 'WATER' && t.type !== 'VOID');
    // The causeway floods for its first eighteen tiles, then the road is dry all the way up.
    expect(r.points.map((p) => map.tile(p.x, p.z)!.tide).lastIndexOf(true)).toBe(18);
    expect(r.points.slice(0, 19).every((p) => map.tile(p.x, p.z)!.tide)).toBe(true);
    const buildable = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    const wet = buildable.filter((t) => t.tide).length;
    expect(wet).toBeGreaterThanOrEqual(25);
    // More than half of the building ground stays dry, so the tide is a choice and not a tax; all of the HIGH ground does.
    expect(wet / buildable.length).toBeLessThan(0.46);
    expect(map.tiles.filter((t) => t.type === 'HIGH').every((t) => !t.tide)).toBe(true);
    expect(tide.length).toBeGreaterThan(60);
  });

  test('sand is strong at low water: a tile inside the causeway\'s dog-leg sees more road than any dry tile off the street', () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    expect(map.buildable(18, 10, 1) && map.tile(18, 10)!.tide).toBe(true);
    expect(map.buildable(12, 2, 1) && !map.tile(12, 2)!.tide).toBe(true);
    expect(reach(18, 10)).toBeGreaterThanOrEqual(8);
    // A weak spot too: the far corner of the terrace sees a third of that.
    expect(reach(18, 10)).toBeGreaterThanOrEqual(reach(15, 2) * 3);
  });

  test('the four water forms have real places to float: both pools, the bay under the rampart and the sea by the west tower', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    for (const [x, z] of [[15, 10], [16, 11], [20, 8], [21, 9], [5, 10], [7, 10], [3, 8], [23, 8]] as const) expect(floats(x, z), `${x},${z}`).toBe(true);
    // Nothing floats under the bridge or on a skerry.
    expect(floats(8, 9) || floats(9, 9)).toBe(false);
    for (const [x, z] of saintmichel.map.reefs ?? []) expect(floats(x, z)).toBe(false);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = map.tiles.filter((t) => floats(t.x, t.z) && r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(20);
    }
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of saintmichel.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        // The fixed camera looks down the diagonal: whatever stands one or two tiles nearer along it is drawn over the spot.
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road and off build ground, and a good few stand inside the island', () => {
    let interior = 0;
    for (const it of saintmichel.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(t?.type);
      if (t?.type === 'SCENERY' && it.z >= 4) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(10);
  });

  test('world rules and words: Frost shrugged off, Storm feared, The Tide as the stage event, nothing left unnamed', () => {
    expect(saintmichel.shrugsOff).toBe('frost');
    expect(saintmichel.fears).toBe('storm');
    expect(saintmichel.stageEvent).toBe('theTide');
    expect([saintmichel.miniBoss.id, saintmichel.boss.id]).toEqual(['quickmire', 'tideWarden']);
    const sim = sandbox('saintmichel');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['quickmire', 'tideWarden', 'quicksand', 'springTide', 'tideborne', 'anchorCast']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { saintmichel: Record<string, unknown> }; enemy: { saintmichel: Record<string, string> }; egg: { saintmichel: Record<string, string> } };
    expect(Object.keys(words.enemy.saintmichel).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.saintmichel).sort()).toEqual(saintmichel.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.saintmichel)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her']));
  });
});

describe('The Tide (stage event)', () => {
  /** A sandbox at low water with a tower on the sands, one on the rampart and one afloat, and walkers that cannot be hurt. */
  const scene = () => {
    const sim = sandbox('saintmichel');
    const sand = build(sim, 'archer', 12, 10), dry = build(sim, 'archer', 10, 8), afloat = build(sim, 'archer', 15, 10);
    const wader = spawn(sim, 'soldier', 2), brute = spawn(sim, 'brute', 12), dryOne = spawn(sim, 'soldier', 34), flyer = spawn(sim, 'flyer', 3);
    for (const e of [wader, brute, dryOne, flyer]) {
      e.baseSpeed = 0.001;
      e.hp = e.maxHp = 1e9;
    }
    return { sim, sand, dry, afloat, wader, brute, dryOne, flyer };
  };

  test('a 4 s warning, then towers on the sands stop for the 11 s of high water and walkers on flooded road wade', () => {
    const { sim, sand, dry, afloat, wader, brute, dryOne, flyer } = scene();
    expect(sim.map.tile(sand.x, sand.z)!.tide).toBe(true);
    expect(afloat.water).toBe(true);
    expect(sim.map.tile(wader.x, wader.z)!.tide).toBe(true);
    expect(sim.map.tile(dryOne.x, dryOne.z)!.tide).toBe(false);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    expect(fx(sim, 'stageEventWarn', 'tide')[0]!.v).toBe(TIDE.rise);
    expect(fx(sim, 'fx', 'tideRise').length).toBe(1);
    run(sim, TIDE.rise - 0.1);
    // Still coming in: nothing has stopped and nobody wades yet.
    expect(tideIsHigh(sim)).toBe(false);
    expect(tideLevel(sim)).toBeGreaterThan(0.9);
    expect(sand.disabledUntil).toBe(0);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
    expect(fx(sim, 'stageEvent', 'tide').length).toBe(0);
    run(sim, 0.2);
    expect(tideIsHigh(sim)).toBe(true);
    expect(tideLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'tide').length).toBe(1);
    expect(sand.disabledKind).toBe('tide');
    expect(sand.disabledUntil - sim.tick).toBeGreaterThan(sec(TIDE.high - 0.3));
    expect(sand.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(TIDE.high));
    // The rampart and the float carry on.
    expect(dry.disabledUntil).toBe(0);
    expect(afloat.disabledUntil).toBe(0);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001 * (1 - TIDE.wade));
    expect(sim.speedOf(brute)).toBeCloseTo(0.001 * (1 - TIDE.wade));
    expect(sim.speedOf(dryOne)).toBeCloseTo(0.001);
    expect(sim.speedOf(flyer)).toBeCloseTo(0.001);
    // A tower built into the flood stops as soon as it stands, until the same ebb.
    const late = build(sim, 'archer', 17, 11);
    run(sim, 0.1);
    expect(late.disabledKind).toBe('tide');
    expect(late.disabledUntil).toBe(sand.disabledUntil);
    // Each stopped tower is told once, not every tick.
    expect(sim.events.filter((e) => e.type === 'towerDisabled' && e.s === 'tide').length).toBe(2);
    run(sim, TIDE.high);
    expect(tideIsHigh(sim)).toBe(false);
    expect(tideLevel(sim)).toBe(0);
    expect(sim.tick).toBeGreaterThanOrEqual(sand.disabledUntil);
    expect(sand.disabledKind).toBe('');
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
  });

  test('a tide on its way is not called twice; one that is in is held for a whole high water more', () => {
    const { sim, sand } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(1);
    run(sim, 2 + 6);
    const first = sand.disabledUntil;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 0.1);
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(1);
    expect(sand.disabledUntil - first).toBeGreaterThan(sec(5.5));
    expect(sand.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(TIDE.high));
  });

  test('it keeps time with the wave: out for 20 s, in over 4, high for 11, from wave 2 on and never in wave 1', () => {
    const play = (wave: number, seconds: number) => {
      const sim = sandbox('saintmichel');
      sim.apply({ type: 'Dev', action: 'invulnerable' });
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      sim.apply({ type: 'StartWave' });
      run(sim, COUNTDOWN + seconds);
      return [fx(sim, 'stageEventWarn', 'tide').length, fx(sim, 'stageEvent', 'tide').length];
    };
    expect(play(1, 60)).toEqual([0, 0]);
    expect(play(2, TIDE.low - 0.1)).toEqual([0, 0]);
    expect(play(2, TIDE.low + 0.1)).toEqual([1, 0]);
    expect(play(2, TIDE.low + TIDE.rise + 0.1)).toEqual([1, 1]);
    // And again one full turn of the tide later, as long as the wave lasts.
    const turn = TIDE.low + TIDE.rise + TIDE.high;
    expect(turn).toBe(35);
    expect(play(9, turn + TIDE.low + TIDE.rise + 0.1)).toEqual([2, 2]);
    expect(TIDE.fromWave).toBe(2);
  });

  test('between waves the sea is out, and the same seed gives the same sea', () => {
    const sim = sandbox('saintmichel');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    const sand = build(sim, 'archer', 12, 10);
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + TIDE.low + TIDE.rise + 2);
    expect(tideIsHigh(sim)).toBe(true);
    expect(sand.disabledKind).toBe('tide');
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(tideLevel(sim)).toBe(0);
    expect(sand.disabledUntil).toBe(0);
    const play = (): string => {
      const s = sandbox('saintmichel', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 12, 10);
      build(s, 'storm', 10, 8);
      build(s, 'tide', 15, 10);
      s.apply({ type: 'StartWave' });
      run(s, 60);
      return s.hash();
    };
    expect(play()).toBe(play());
  });
});

describe('The Quickmire', () => {
  test('every 11 s the ground within 2.5 tiles turns to quicksand for 5 s: towers work at half rate, and those on the sands stop for 3 s', () => {
    const sim = sandbox('saintmichel');
    const sand = build(sim, 'archer', 12, 10), dry = build(sim, 'archer', 14, 9), far = build(sim, 'archer', 10, 8);
    const boss = spawn(sim, 'miniBoss', 18);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    expect([boss.x, boss.z]).toEqual([13, 10]);
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'quicksand').length).toBe(0);
    run(sim, 0.2);
    // The wind-up is announced a full second before the ground gives.
    expect(fx(sim, 'bossTelegraph', 'quicksand').length).toBe(1);
    expect(sim.towerRate(dry)).toBeCloseTo(1);
    run(sim, 1);
    expect(fx(sim, 'fx', 'quicksand').length).toBe(1);
    expect(fx(sim, 'fx', 'quicksand')[0]!.x2).toBe(2.5);
    expect(fx(sim, 'fx', 'mired').length).toBe(2);
    expect(sim.zones.some((z) => z.kind === 'mire')).toBe(true);
    expect(sim.towerRate(dry)).toBeCloseTo(0.5);
    expect(dry.disabledUntil).toBe(0);
    expect(sand.disabledKind).toBe('stun');
    expect(sand.disabledUntil - sim.tick).toBeGreaterThan(sec(2.8));
    expect(sand.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(3));
    expect(sim.towerRate(far)).toBeCloseTo(1);
    expect(far.disabledUntil).toBe(0);
    run(sim, 3.1);
    expect(sim.tick).toBeGreaterThanOrEqual(sand.disabledUntil);
    expect(sim.towerRate(sand)).toBeCloseTo(0.5);
    run(sim, 2);
    expect(sim.towerRate(sand)).toBeCloseTo(1);
    expect(sim.towerRate(dry)).toBeCloseTo(1);
    // And again eleven seconds after the first.
    run(sim, 7);
    expect(fx(sim, 'fx', 'quicksand').length).toBe(2);
  });
});

describe('The Tide Warden', () => {
  test('armoured, and cannot be pushed back or swept away', () => {
    const sim = sandbox('saintmichel');
    const boss = spawn(sim, 'boss', 10);
    expect(saintmichel.boss.defence).toBe('armour');
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(10);
    sim.sweep(boss, null);
    expect(boss.dead).toBe(false);
  });

  test('at 70% and at 40% health he calls the tide in out of turn', () => {
    const sim = sandbox('saintmichel');
    const sand = build(sim, 'archer', 20, 10);
    const boss = spawn(sim, 'boss', 30);
    boss.baseSpeed = 0;
    run(sim, 5);
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(0);
    boss.hp = boss.maxHp * 0.69;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'springTide').length).toBe(1);
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(0);
    run(sim, 1.2);
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(1);
    run(sim, TIDE.rise + 0.1);
    expect(tideIsHigh(sim)).toBe(true);
    expect(sand.disabledKind).toBe('tide');
    run(sim, TIDE.high + 1);
    expect(tideIsHigh(sim)).toBe(false);
    boss.hp = boss.maxHp * 0.39;
    run(sim, 1.4);
    expect(fx(sim, 'bossTelegraph', 'springTide').length).toBe(2);
    expect(fx(sim, 'stageEventWarn', 'tide').length).toBe(2);
    // Twice and no more.
    boss.hp = boss.maxHp * 0.1;
    run(sim, 20);
    expect(fx(sim, 'bossTelegraph', 'springTide').length).toBe(2);
  });

  test('Tideborne: on flooded road at high water he strides 40% faster and does not wade; on dry road and at low water he does not', () => {
    const sim = sandbox('saintmichel');
    const boss = spawn(sim, 'boss', 8), soldier = spawn(sim, 'soldier', 8);
    for (const e of [boss, soldier]) {
      e.baseSpeed = 0.001;
      e.hp = e.maxHp = 1e9;
    }
    run(sim, 1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.001);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, TIDE.rise + 0.5);
    expect(sim.speedOf(boss)).toBeCloseTo(0.0014);
    expect(sim.speedOf(soldier)).toBeCloseTo(0.0008);
    // The same tide, but he has reached the rampart.
    boss.dist = 22;
    sim.map.posAt(boss.route, boss.dist, boss);
    run(sim, 0.2);
    expect(sim.map.tile(Math.round(boss.x), Math.round(boss.z))!.tide).toBe(false);
    expect(sim.speedOf(boss)).toBeCloseTo(0.001);
  });

  test('Cast Anchor every 13 s: he halts for the wind-up, then the hardest-hitting tower within 4.5 tiles is held for 4 s', () => {
    const sim = sandbox('saintmichel');
    const quiet = build(sim, 'archer', 12, 8), keen = build(sim, 'archer', 10, 8), away = build(sim, 'archer', 5, 6);
    const boss = spawn(sim, 'boss', 21);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    expect([boss.x, boss.z]).toEqual([11, 9]);
    quiet.dealt = 10;
    keen.dealt = 50;
    away.dealt = 5000;
    run(sim, 13.1);
    expect(fx(sim, 'bossTelegraph', 'anchorCast').length).toBe(1);
    expect(boss.haltUntil).toBeGreaterThan(sim.tick);
    expect(fx(sim, 'fx', 'anchorCast').length).toBe(0);
    quiet.dealt = 10;
    keen.dealt = 1e6;
    run(sim, 1.2);
    const cast = fx(sim, 'fx', 'anchorCast');
    expect(cast.length).toBe(1);
    expect(cast[0]!.id).toBe(keen.id);
    expect([cast[0]!.x2, cast[0]!.z2]).toEqual([keen.cx, keen.cz]);
    expect(keen.disabledKind).toBe('stun');
    expect(keen.disabledUntil - sim.tick).toBeGreaterThan(sec(3.8));
    expect(keen.disabledUntil - sim.tick).toBeLessThanOrEqual(sec(4));
    expect(quiet.disabledUntil).toBe(0);
    expect(away.disabledUntil).toBe(0);
    run(sim, 4.1);
    expect(sim.tick).toBeGreaterThanOrEqual(keen.disabledUntil);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('saintmichel', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('saintmichel', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
