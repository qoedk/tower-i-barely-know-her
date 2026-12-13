import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { PRACTICE_BOSSES } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { DRIFT, india } from '../../src/data/worlds/india';
import { en } from '../../src/i18n/en';
import { cloudsOf, gathering } from '../../src/sim/events/india';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: ReturnType<typeof sandbox>, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
/** Seconds the cloud takes to cross, and one whole turn of the rhythm. */
const TRAVEL = (DRIFT.from - DRIFT.to) / DRIFT.speed;
const TURN = DRIFT.quiet + DRIFT.warn + TRAVEL;

describe('Maharaja India map', () => {
  const map = new GameMap(india.map);
  const r = map.groundRoutes[0]!;

  test('the eleventh world: tier 10, after the Faroe Islands, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('india')).toBe(10);
    expect(WORLD_IDS[9]).toBe('faroe');
    // The knob is Venice's and the rule still grows the purse a little each world (decision 57).
    expect(WORLD_BALANCE.india.startCoins).toBeGreaterThanOrEqual(WORLD_BALANCE.venice.startCoins);
    expect(india.unlocks).toEqual([]);
  });

  test("the owner's limit: one bridge, three levels and a landing, one road that meets itself in two places", () => {
    const s = mapStats(map);
    expect(s.routes.court).toBe(52);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(80);
    expect(s.high).toBeGreaterThanOrEqual(8);
    expect(wideRoad(map)).toEqual([]);
    // The well's floor, the court and the terrace; the landing half-way down the well and the three half steps on
    // the road (the terrace stair, the heads of the humped bridge) are the only other heights.
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(land.filter((t) => t.y === 1.5).map((t) => `${t.x},${t.z}`).sort()).toEqual(['13,5', '16,12', '16,6']);
    expect(map.monument.y).toBe(2);
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // Two tiles are walked twice and no more: the middle of the garden's cross, on the level, and the second flight
    // in the well, which the bridge goes over a unit and a half above.
    const seen = new Map<string, number[]>();
    r.points.forEach((p, i) => seen.set(`${p.x},${p.z}`, [...(seen.get(`${p.x},${p.z}`) ?? []), i]));
    const twice = [...seen].filter(([, at]) => at.length > 1);
    expect(twice.map(([key]) => key).sort()).toEqual(['10,9', '16,8']);
    for (const [, at] of twice) expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(12);
    const [under, over] = seen.get('16,8')!;
    expect([r.deck[under!], r.deck[over!]]).toEqual([false, true]);
    expect(r.points[over!]!.y - r.points[under!]!.y).toBe(1.5);
    expect(seen.get('10,9')!.map((i) => r.deck[i])).toEqual([false, false]);
    // The deck: over the south landing, the pool, the second flight and the foot of the north wall.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['SCENERY', 'WATER', 'WATER', 'PATH', 'SCENERY']);
    // Fourteen turns between the gate and Her.
    expect(india.map.routes.court!.length).toBe(16);
  });

  test('the stepwell holds three passes of the road at three heights, and its floor is the best ground on the island', () => {
    const floor = r.points.filter((p) => p.y === 0);
    expect(floor.length).toBe(8);
    expect(new Set(floor.map((p) => p.z))).toEqual(new Set([7, 8, 9]));
    // Over the floor on the bridge, and then along the rim above the north wall.
    expect(r.points.filter((_, i) => r.deck[i]).every((p) => p.y === 1.5 && p.x === 16)).toBe(true);
    expect(r.points.filter((p) => p.z === 6 && p.x >= 13 && p.x <= 15).map((p) => p.y)).toEqual([1, 1, 1]);
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    for (const [x, z] of [[13, 7], [14, 7], [14, 9], [13, 10], [14, 10]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(map.tile(x, z)!.y).toBe(0);
      expect(reach(x, z)).toBeGreaterThanOrEqual(16);
    }
    // Nothing off the well's floor sees as much, and there are weak places too: the east balcony sees a quarter of
    // it (it is HIGH ground, so a tower there reaches the rim road and little else).
    const best = Math.max(...map.tiles.filter((t) => (t.type === 'BUILD' || t.type === 'HIGH') && t.y > 0).map((t) => reach(t.x, t.z)));
    expect(best).toBeLessThan(reach(14, 9));
    expect(map.buildable(17, 4, 1)).toBe(true);
    expect(reach(14, 9)).toBeGreaterThanOrEqual(reach(17, 4) * 4);
    expect(map.tiles.filter((t) => t.type === 'HIGH' && t.z === 4 && t.x >= 12).length).toBe(6);
  });

  test("the garden's cross: the road walks through its middle twice, round a tank that only a water tower can hold", () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    // Four arms of road meet at (10, 9), and both passes go straight over.
    for (const [x, z] of [[9, 9], [11, 9], [10, 8], [10, 10]] as const) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('PATH');
    // The tank is shut in by the loop on every side: whatever floats there has all twelve tiles of it in reach.
    for (const [x, z] of [[8, 7], [9, 7], [8, 8], [9, 8]] as const) {
      expect(map.floatable(x, z, 1), `${x},${z}`).toBe(true);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(['PATH', 'WATER']).toContain(map.tile(x + dx, z + dz)!.type);
      expect(reach(x, z)).toBeGreaterThanOrEqual(13);
    }
    expect(map.floatable(8, 7, 2)).toBe(true);
    // And the quarters beside the cross are good dry ground.
    for (const [x, z] of [[9, 10], [11, 10], [11, 7]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(reach(x, z)).toBeGreaterThanOrEqual(14);
    }
  });

  test('the drift keeps to the middle of the court: the terrace and both edges are never under it', () => {
    const covered = (x: number, z: number): boolean => Math.abs(z - DRIFT.z) <= DRIFT.radius && x >= 0;
    const ground = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    const under = ground.filter((t) => covered(t.x, t.z));
    expect(under.length / ground.length).toBeGreaterThan(0.3);
    expect(under.length / ground.length).toBeLessThan(0.5);
    expect(ground.filter((t) => t.y === 2).some((t) => covered(t.x, t.z))).toBe(false);
    expect(ground.filter((t) => t.y === 0).every((t) => covered(t.x, t.z))).toBe(true);
    // It comes in from beyond the gate and leaves beyond the west wall, whole.
    expect(DRIFT.from - DRIFT.radius).toBeGreaterThanOrEqual(map.width - 1);
    expect(DRIFT.to + DRIFT.radius).toBeLessThanOrEqual(1);
  });

  test('little water, but real places to float: the pool in the well, the tank and the garden channel, never under the bridge', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    for (const [x, z] of [[15, 9], [17, 9], [18, 10], [15, 10], [8, 7], [9, 8], [4, 6], [5, 9], [5, 13]] as const) expect(floats(x, z), `${x},${z}`).toBe(true);
    expect(floats(16, 9) || floats(16, 10)).toBe(false);
    // Room for the wide forms: in the well beside the bridge, in the tank and along the channel.
    for (const [x, z] of [[17, 9], [8, 7], [4, 6]] as const) expect(map.floatable(x, z, 2), `${x},${z}`).toBe(true);
    const open = map.tiles.filter((t) => floats(t.x, t.z)).length;
    expect(open).toBe(26);
    expect(open).toBeLessThan(mapStats(map).build / 3);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of india.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(under?.type, `${egg.id} above ${s.x},${s.z}`).toBe('SCENERY');
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road, off build ground and out of the water, and a good few stand inside the court', () => {
    let interior = 0;
    for (const it of india.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe('SCENERY');
      if (it.z >= 4 && it.x > 2 && it.x < 22) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(10);
  });

  test('world rules and words: Sun shrugged off, Tide feared, The Colours as the stage event, nothing left unnamed', () => {
    expect(india.shrugsOff).toBe('sun');
    expect(india.fears).toBe('tide');
    expect(india.stageEvent).toBe('theColours');
    expect([india.miniBoss.id, india.boss.id]).toEqual(['jewelledPeacock', 'brassTusker']);
    const sim = sandbox('india');
    const e = spawn(sim, 'soldier');
    expect(sim.damage(e, 10, 'elemental', 'tide', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(6);
    const words = en as {
      world: { india: Record<string, unknown> }; enemy: { india: Record<string, string> }; egg: { india: Record<string, { name: string; note: string }> };
      boss: Record<string, Record<string, string>>; ability: Record<string, { name: string }>; card: { boss: { ability: Record<string, string> } }; ui: { stageEvent: Record<string, string> };
    };
    expect(Object.keys(words.enemy.india).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.india).sort()).toEqual(india.eggs.map((g) => g.id.split('.')[1]).sort());
    for (const g of Object.values(words.egg.india)) expect(g.name && g.note).toBeTruthy();
    expect(Object.keys(words.world.india)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her']));
    for (const b of [india.miniBoss, india.boss]) {
      expect(Object.keys(words.boss[b.id]!)).toEqual(expect.arrayContaining(['name', 'epithet', 'ability', 'counter', 'counters']));
    }
    for (const type of ['shakeOut', 'colourSpray', 'stampede']) {
      expect(words.ability[type]?.name, type).toBeTruthy();
      expect(words.card.boss.ability[type], type).toBeTruthy();
    }
    expect(words.ui.stageEvent.colours).toContain('gate');
    // Both come to the Training Ground whole: nothing they do needs this island.
    for (const id of ['jewelledPeacock', 'brassTusker']) expect(PRACTICE_BOSSES.find((b) => b.id === id)?.missing).toEqual([]);
  });
});

describe('The Colours (stage event)', () => {
  /** A tower on the well's floor, one on the balcony above it, and walkers that neither move nor die. */
  const scene = () => {
    const sim = sandbox('india');
    const low = build(sim, 'archer', 14, 9), high = build(sim, 'archer', 14, 4);
    const walker = spawn(sim, 'soldier', 10), far = spawn(sim, 'soldier', 22), flyer = spawn(sim, 'flyer', 9);
    for (const e of [walker, far, flyer]) {
      e.baseSpeed = 0;
      e.hp = e.maxHp = 1e9;
    }
    return { sim, low, high, walker, far, flyer };
  };
  /** Seconds after the warning at which the cloud's middle is at `x`. */
  const at = (x: number): number => DRIFT.warn + (DRIFT.from - x) / DRIFT.speed;

  test('a 4 s warning at the gate, then the cloud crosses: a tower inside sees 40% less far, a walker inside takes 30% more', () => {
    const { sim, low, high, walker, far, flyer } = scene();
    expect([walker.x, walker.z]).toEqual([15, 8]);
    const range = sim.towerRange(low), highRange = sim.towerRange(high), overhead = sim.damage(flyer, 10, 'physical', undefined, null);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    expect(fx(sim, 'stageEventWarn', 'colours')[0]!.v).toBe(DRIFT.warn);
    expect(fx(sim, 'fx', 'coloursGather').length).toBe(1);
    run(sim, DRIFT.warn - 0.1);
    // Still gathering beyond the gate: nothing is in the air over the court.
    expect(cloudsOf(sim)).toEqual([]);
    expect(gathering(sim)).toBeGreaterThan(0.9);
    expect(fx(sim, 'stageEvent', 'colours').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'stageEvent', 'colours').length).toBe(1);
    expect(gathering(sim)).toBe(0);
    const [cloud] = cloudsOf(sim);
    expect(cloud!.z).toBe(DRIFT.z);
    expect(cloud!.r).toBe(DRIFT.radius);
    expect(cloud!.x).toBeGreaterThan(DRIFT.from - 0.2);
    // It has not reached the well yet.
    run(sim, at(18) - DRIFT.warn - 0.1);
    expect(sim.towerRange(low)).toBeCloseTo(range);
    expect(sim.damage(walker, 10, 'physical', undefined, null)).toBeCloseTo(10);
    // Now its middle is over the pool.
    run(sim, at(15) - at(18));
    expect(cloudsOf(sim)[0]!.x).toBeCloseTo(15, 0);
    expect(sim.towerRange(low)).toBeCloseTo(range * DRIFT.rangeMul);
    expect(DRIFT.rangeMul).toBe(0.6);
    expect(sim.towerRange(high)).toBeCloseTo(highRange);
    expect(sim.damage(walker, 10, 'physical', undefined, null)).toBeCloseTo(10 * DRIFT.dusted);
    expect(DRIFT.dusted).toBe(1.3);
    // Out of its reach, and above it.
    expect(sim.damage(far, 10, 'physical', undefined, null)).toBeCloseTo(10);
    expect(sim.damage(flyer, 10, 'physical', undefined, null)).toBeCloseTo(overhead);
    // The tower is told once, as the cloud reaches it, and not every tick.
    expect(fx(sim, 'fx', 'blinded').length).toBe(1);
    // It passes the walker first, who stays dusted for two seconds more; the tower, further west, is still inside.
    run(sim, at(15 - DRIFT.radius - 0.2) - at(15));
    expect(sim.damage(walker, 10, 'physical', undefined, null)).toBeCloseTo(13);
    expect(sim.towerRange(low)).toBeCloseTo(range * DRIFT.rangeMul);
    // Then the tower, which sees again at once; by now the walker is clean.
    run(sim, at(14 - DRIFT.radius - 0.2) - at(15 - DRIFT.radius - 0.2));
    expect(sim.towerRange(low)).toBeCloseTo(range);
    expect(sim.damage(walker, 10, 'physical', undefined, null)).toBeCloseTo(10);
    // And it leaves over the west wall.
    run(sim, at(DRIFT.to) - at(14 - DRIFT.radius - 0.2));
    expect(cloudsOf(sim)).toEqual([]);
    expect(fx(sim, 'fx', 'blinded').length).toBe(1);
  });

  test('one cloud out of turn at a time: a second call while it gathers or drifts is not heard', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 20);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'colours').length).toBe(1);
    expect(cloudsOf(sim).length).toBe(1);
    run(sim, TRAVEL);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'colours').length).toBe(2);
  });

  test('it keeps time with the wave: 14 s of clear air, 4 s of warning, then the crossing, from wave 2 on and never in wave 1', () => {
    const play = (wave: number, seconds: number) => {
      const sim = sandbox('india');
      sim.apply({ type: 'Dev', action: 'invulnerable' });
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      sim.apply({ type: 'StartWave' });
      run(sim, COUNTDOWN + 1);
      // Somebody who never arrives, so the wave lasts as long as the test needs it to.
      const loiterer = spawn(sim, 'soldier', 1);
      loiterer.baseSpeed = 0;
      loiterer.hp = loiterer.maxHp = 1e9;
      run(sim, seconds - 1);
      return [fx(sim, 'stageEventWarn', 'colours').length, fx(sim, 'stageEvent', 'colours').length];
    };
    expect(play(1, 60)).toEqual([0, 0]);
    expect(play(2, DRIFT.quiet - 0.1)).toEqual([0, 0]);
    expect(play(2, DRIFT.quiet + 0.1)).toEqual([1, 0]);
    expect(play(2, DRIFT.quiet + DRIFT.warn + 0.1)).toEqual([1, 1]);
    expect(TURN).toBeCloseTo(71.6);
    expect(play(9, TURN + DRIFT.quiet + DRIFT.warn + 0.1)).toEqual([2, 2]);
    expect(DRIFT.fromWave).toBe(2);
  });

  test('between waves the air is clear, and the same seed gives the same evening', () => {
    const sim = sandbox('india');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    const low = build(sim, 'archer', 20, 9);
    const range = sim.towerRange(low);
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + DRIFT.quiet + DRIFT.warn + (DRIFT.from - 20) / DRIFT.speed);
    expect(sim.towerRange(low)).toBeCloseTo(range * DRIFT.rangeMul);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(cloudsOf(sim)).toEqual([]);
    expect(sim.towerRange(low)).toBeCloseTo(range);
    const play = (): string => {
      const s = sandbox('india', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 14, 9);
      build(s, 'storm', 14, 10);
      build(s, 'archer', 13, 10);
      s.apply({ type: 'StartWave' });
      run(s, 60);
      return s.hash();
    };
    expect(play()).toBe(play());
  });
});

describe('The Jewelled Peacock', () => {
  test('a Ward; every 11 s it stops for 1.5 s and shakes out a cloud 2.4 tiles wide that hangs for 6 s', () => {
    const sim = sandbox('india');
    const near = build(sim, 'archer', 14, 9), also = build(sim, 'archer', 17, 7), far = build(sim, 'archer', 20, 8);
    const boss = spawn(sim, 'miniBoss', 10), follower = spawn(sim, 'soldier', 8);
    for (const e of [boss, follower]) {
      e.baseSpeed = 0;
      e.hp = e.maxHp = 1e9;
    }
    expect(india.miniBoss.defence).toBe('ward');
    expect([boss.x, boss.z]).toEqual([15, 8]);
    const range = sim.towerRange(near);
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'shakeOut').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'shakeOut').length).toBe(1);
    expect(boss.haltUntil).toBeGreaterThan(sim.tick);
    expect(sim.towerRange(near)).toBeCloseTo(range);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'shakeOut').length).toBe(1);
    expect(fx(sim, 'fx', 'shakeOut')[0]!.x2).toBe(2.4);
    expect(cloudsOf(sim)).toEqual([{ x: 15, z: 8, r: 2.4 }]);
    expect(sim.towerRange(near)).toBeCloseTo(range * 0.6);
    expect(sim.towerRange(also)).toBeCloseTo(range * 0.6);
    expect(sim.towerRange(far)).toBeCloseTo(range);
    expect(fx(sim, 'fx', 'blinded').length).toBe(2);
    // Whoever follows it through is dusted, and so is the Peacock while it stands in its own cloud.
    expect(sim.tick).toBeLessThan(follower.ampUntil);
    expect(follower.ampMul).toBe(1.3);
    expect(sim.tick).toBeLessThan(boss.ampUntil);
    run(sim, 6.1);
    expect(cloudsOf(sim)).toEqual([]);
    expect(sim.towerRange(near)).toBeCloseTo(range);
    // And again eleven seconds and a wind-up after the first.
    run(sim, 6.5);
    expect(fx(sim, 'fx', 'shakeOut').length).toBe(2);
  });
});

describe('The Brass Tusker', () => {
  test('armoured, and cannot be pushed back or swept away', () => {
    const sim = sandbox('india');
    const boss = spawn(sim, 'boss', 10);
    expect(india.boss.defence).toBe('armour');
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(10);
    sim.sweep(boss, null);
    expect(boss.dead).toBe(false);
  });

  test('Colour Spray every 14 s: he halts for the wind-up, then the hardest-hitting tower within 5 tiles and its neighbours are under a cloud for 5 s', () => {
    const sim = sandbox('india');
    const keen = build(sim, 'archer', 14, 7), beside = build(sim, 'archer', 15, 7), quiet = build(sim, 'archer', 14, 10), away = build(sim, 'archer', 9, 10);
    const boss = spawn(sim, 'boss', 10);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    expect([boss.x, boss.z]).toEqual([15, 8]);
    const range = sim.towerRange(keen);
    run(sim, 14.1);
    expect(fx(sim, 'bossTelegraph', 'colourSpray').length).toBe(1);
    expect(boss.haltUntil).toBeGreaterThan(sim.tick);
    expect(fx(sim, 'fx', 'colourSpray').length).toBe(0);
    keen.dealt = 1e6;
    beside.dealt = 20;
    quiet.dealt = 10;
    away.dealt = 1e9;
    run(sim, 1.5);
    const spray = fx(sim, 'fx', 'colourSpray');
    expect(spray.length).toBe(1);
    expect(spray[0]!.id).toBe(keen.id);
    expect([spray[0]!.x2, spray[0]!.z2]).toEqual([keen.cx, keen.cz]);
    expect(cloudsOf(sim)).toEqual([{ x: 14, z: 7, r: 1.9 }]);
    expect(sim.towerRange(keen)).toBeCloseTo(range * 0.6);
    expect(sim.towerRange(beside)).toBeCloseTo(range * 0.6);
    expect(sim.towerRange(quiet)).toBeCloseTo(range);
    expect(sim.towerRange(away)).toBeCloseTo(range);
    run(sim, 5.1);
    expect(cloudsOf(sim)).toEqual([]);
    expect(sim.towerRange(keen)).toBeCloseTo(range);
  });

  test('Stampede at 60% and at 30% health: he rears for 1.5 s and then charges 5 tiles past every slow; a stun while he rears stops it', () => {
    const sim = sandbox('india');
    const boss = spawn(sim, 'boss', 2);
    boss.hp = boss.maxHp = 1e9;
    run(sim, 2);
    expect(fx(sim, 'bossTelegraph', 'stampede').length).toBe(0);
    boss.hp = boss.maxHp * 0.59;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'stampede').length).toBe(1);
    const from = boss.dist;
    run(sim, 1.5);
    expect(boss.speedMul).toBe(3);
    expect(boss.ignoreSlowUntil).toBeGreaterThan(sim.tick);
    run(sim, 6);
    expect(boss.dist - from).toBeGreaterThan(5);
    // The second time he is stunned as he rears, and stays where he is.
    boss.hp = boss.maxHp * 0.29;
    run(sim, 0.5);
    expect(fx(sim, 'bossTelegraph', 'stampede').length).toBe(2);
    sim.stun(boss, 1);
    run(sim, 1.5);
    expect(sim.tick).toBeGreaterThanOrEqual(boss.speedUntil);
    // Twice and no more.
    boss.hp = boss.maxHp * 0.05;
    run(sim, 10);
    expect(fx(sim, 'bossTelegraph', 'stampede').length).toBe(2);
  });

  test('his escort: two Parasol Guards from the gate every 9 s', () => {
    const sim = sandbox('india');
    const boss = spawn(sim, 'boss', 30);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e9;
    run(sim, 11);
    expect(sim.enemies.filter((e) => e.kind === 'shieldbearer').length).toBe(2);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('india', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('india', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
