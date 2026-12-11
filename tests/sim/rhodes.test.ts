// The Colossus of Rhodes (decision 56): an ancient wonder, which is a bonus stage built to a campaign world's standard.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDER_ORDER, isBonus, isWonder } from '../../src/data/bonus';
import { CHAIN } from '../../src/data/bonus/rhodes';
import { DAMAGE_TABLE } from '../../src/data/economy';
import { isPractice, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, ROLES, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS, world } from '../../src/data/worlds';
import { en, t } from '../../src/i18n/en';
import { rhodesStrings } from '../../src/i18n/parts/rhodes';
import { ABILITIES } from '../../src/sim/abilities';
import { chainClock, chainIsDown, chainLevel, crewOf, harbourChain, seaStair } from '../../src/sim/events/rhodes';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import { STAGE_EVENTS } from '../../src/sim/stageEvents';
import type { Enemy, SimEvent, StageConfig, Tower } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox } from './helpers';
import { pinnedRun } from './pins';
import { BAR, roadShape } from './roads.test';

const rhodes = BONUS_STAGES.rhodes;
const map = new GameMap(rhodes.map);
const route = map.groundRoutes[0]!;
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
/** The index of a road tile along the route. */
const at = (x: number, z: number): number => route.points.findIndex((p) => p.x === x && p.z === z);

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'rhodes', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((d) => d.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('rhodes'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

/** Somebody at `dist` who neither walks on nor dies. */
function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  const e = sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
  if (!e.boss) {
    e.baseSpeed = 0;
    e.hp = e.maxHp = 1e9;
  }
  return e;
}

/** A boss that has finished arriving, standing still at `dist`; `pace` is the speed it came at. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): { e: Enemy; pace: number } {
  sim.phase = 'wave';
  const e = sim.spawnEnemy(kind, sim.map.routeIndex(undefined, false), 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  const pace = e.baseSpeed;
  e.dist = dist;
  e.baseSpeed = 0;
  sim.map.posAt(e.route, e.dist, e);
  return { e, pace };
}

/** Start wave `n` as the player would, and stop on its first tick. */
function launch(sim: Sim, n: number): void {
  sim.apply({ type: 'Dev', action: 'jumpWave', n });
  sim.apply({ type: 'StartWave' });
  run(sim, COUNTDOWN);
  expect([sim.phase, sim.tick]).toEqual(['wave', sim.waveStartTick]);
}

const fx = (events: SimEvent[], name: string): SimEvent[] => events.filter((e) => e.type === 'fx' && e.s === name);
const of = (events: SimEvent[], type: string, s: string): SimEvent[] => events.filter((e) => e.type === type && e.s === s);
/** What a hit of 1000 Physical takes off somebody, healed again afterwards. */
function hurt(sim: Sim, e: Enemy): number {
  const hp = e.hp;
  sim.damage(e, 1000, 'physical', undefined, null);
  const lost = hp - e.hp;
  e.hp = hp;
  return lost;
}
const silenced = (sim: Sim, tower: Tower): boolean => sim.tick < tower.disabledUntil;
/** Step until the named `fx` is emitted (within 20 s), and return those events. */
function until(sim: Sim, name: string): SimEvent[] {
  for (let i = 0; i < 1200; i++) {
    sim.step();
    const hit = fx(sim.drainEvents(), name);
    if (hit.length) return hit;
  }
  return [];
}

describe('an ancient wonder is a bonus stage, at a tier of its own choosing', () => {
  test('it stands beside the campaign, second in its chapter, and opens after Kanagawa', () => {
    expect(BONUS_IDS).toContain('rhodes');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(Object.keys(WORLDS)).not.toContain('rhodes');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    expect(isBonus('rhodes')).toBe(true);
    expect(isPractice('rhodes')).toBe(false);
    expect(isWonder('rhodes')).toBe(true);
    expect(WONDER_ORDER[1]).toBe('rhodes');
    expect(stageWorld('rhodes')).toBe(rhodes);
    expect(() => world('rhodes' as never)).toThrow();
    expect(BONUS_AFTER.rhodes).toBe('kanagawa');
  });

  test("it scales as Kanagawa does (tier 6), with Kanagawa's purse and health knobs of its own", () => {
    expect(stageTier('rhodes')).toBe(WORLD_IDS.indexOf('kanagawa'));
    expect(BONUS_BALANCE.rhodes.tier).toBe(6);
    expect(stageBalance('rhodes')).toBe(BONUS_BALANCE.rhodes);
    expect(stage().worldIndex).toBe(6);
    expect(BONUS_BALANCE.rhodes.startCoins).toBe(WORLD_BALANCE.kanagawa.startCoins);
    expect([BONUS_BALANCE.rhodes.bounty, BONUS_BALANCE.rhodes.waveBonus]).toEqual([1, 1]);
  });

  test('ten waves, two bosses of its own, three curiosities, a stage event, and every ability telegraphed', () => {
    expect(rhodes.waves).toHaveLength(10);
    expect(rhodes.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(rhodes.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(rhodes.eggs).toHaveLength(3);
    for (const egg of rhodes.eggs) expect(egg.spots.length).toBeGreaterThanOrEqual(2);
    expect([rhodes.miniBoss.id, rhodes.boss.id]).toEqual(['telchine', 'helepolis']);
    const others = [...Object.values(WORLDS), ...BONUS_LIST.filter((w) => w.id !== 'rhodes')].flatMap((w) => [w!.miniBoss.id, w!.boss.id]);
    for (const b of [rhodes.miniBoss, rhodes.boss]) {
      expect(others).not.toContain(b.id);
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    }
    expect([rhodes.shrugsOff, rhodes.fears]).toEqual(['sun', 'storm']);
    expect(rhodes.stageEvent).toBe('harbourChain');
    expect(STAGE_EVENTS.harbourChain).toBe(harbourChain);
    expect(rhodes.unlocks).toEqual([]);
    expect(Object.keys(rhodes.palette.colors).length).toBeLessThanOrEqual(6);
  });

  test('only one Ram Tortoise walks in by the land gate: the rest come by sea, from wave 6', () => {
    const walking = rhodes.waves.flatMap((w, i) => w.groups.filter((g) => g.unit === 'brute').map((g) => [i + 1, g.count]));
    expect(walking).toEqual([[9, 1]]);
    expect(CHAIN.crew.filter((c) => ROLES[c.role] === 'brute').map((c) => [c.fromWave, c.count])).toEqual([[6, 1]]);
  });
});

describe('the map', () => {
  test('24 by 16: the town at the back, the harbour in front, one road a tile wide, one bridge, two units of relief', () => {
    const stats = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 16]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(1);
    expect(stats.relief).toBe(2);
    expect(stats.routes.harbour).toBe(60);
    expect(route.points).toHaveLength(61);
    expect(stats.build).toBe(112);
    expect(stats.high).toBe(13);
    // The entrance is the land gate at the back; She stands at the head of the east mole, at the harbour mouth.
    expect([map.entrances[0]!.x, map.entrances[0]!.z]).toEqual([20, 0]);
    expect([map.monument.x, map.monument.z]).toEqual([16, 12]);
    expect(map.monument.y).toBe(2.5);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((tile) => tile.y)));
    // The open sea right along the front, and the basin behind the mouth.
    for (let x = 0; x < 24; x++) expect(map.tile(x, 15)!.type, `${x},15`).toBe('WATER');
    for (let x = 8; x <= 15; x++) expect(map.tile(x, 11)!.type, `${x},11`).toBe('WATER');
  });

  test('the road is not a big S: fifteen turns, no straight over seven tiles, and it crosses itself in the agora', () => {
    const shape = roadShape(rhodes.map.routes.harbour!);
    expect(shape.corners).toBe(15);
    expect(shape.corners).toBeGreaterThanOrEqual(BAR.corners);
    expect(shape.straight).toBeLessThanOrEqual(BAR.straight);
    expect(shape.crossings).toBe(1);
    expect(shape.length).toBe(61);
    // The agora's crossing is (14, 3): walked south down the cross street, then west along the middle street.
    const visits = route.points.map((p, i) => (p.x === 14 && p.z === 3 ? i : -1)).filter((i) => i >= 0);
    expect(visits).toEqual([9, 21]);
    expect(visits[1]! - visits[0]!).toBeGreaterThanOrEqual(BAR.apart);
    // A crossing in a plus: the two legs are at right angles.
    expect([route.points[10]!.z - route.points[8]!.z, route.points[22]!.x - route.points[20]!.x]).toEqual([2, -2]);
    expect(new Set(route.points.map((p) => `${p.x},${p.z}`)).size).toBe(route.points.length - 1);
  });

  test('no step on the road is more than half a unit; it goes down to the quays by the sea-gate stair and only climbs after', () => {
    const stair = at(5, 6);
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
      if (i > stair + 1) expect(b.y, `step ${i}`).toBeGreaterThanOrEqual(a.y);
    }
    expect([route.points[0]!.y, route.points[stair + 1]!.y, route.points[route.points.length - 1]!.y]).toEqual([1.5, 0.5, 2.5]);
    expect(route.length).toBe(route.points.length - 1);
  });

  test('the dock bridge: a low deck over the galley dock, with nothing built or floated beneath', () => {
    expect(rhodes.map.bridges!.map((b) => [b.from, b.to, b.style])).toEqual([[[10, 7], [13, 7], 'dock']]);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.map((p) => [p.x, p.z])).toEqual([[11, 7], [12, 7]]);
    for (const p of decks) {
      expect(map.tile(p.x, p.z)!.type).toBe('WATER');
      expect(map.bridgeOver(p.x, p.z)).toBeTruthy();
      expect(map.buildable(p.x, p.z, 1)).toBe(false);
      expect(map.floatable(p.x, p.z, 1)).toBe(false);
      expect(p.y).toBe(0.5);
    }
  });

  test('She stands astride the mouth: Her far plinth is as high as Her own, and the mouth between is open water nothing floats in', () => {
    const far = map.tile(14, 14)!;
    expect([far.type, far.y]).toEqual(['SCENERY', map.monument.y]);
    expect(rhodes.map.scenery.filter((it) => Math.round(it.x) === 14 && Math.round(it.z) === 14).map((it) => it.type)).toEqual(['plinth']);
    // Between the two plinths, and on out to sea along the camera's line of sight, the galley's way is clear.
    for (const [x, z] of [[15, 13], [16, 14], [17, 15], [14, 12], [13, 11]] as const) expect([map.tile(x, z)!.type, map.floatable(x, z, 1)], `${x},${z}`).toEqual(['WATER', false]);
  });

  test('props stand on scenery ground or in the water (the merged dressing is anchored on Her), a good few inside the board', () => {
    let inside = 0;
    for (const it of rhodes.map.scenery) {
      const under = map.tile(Math.round(it.x), Math.round(it.z));
      const merged = ['quays', 'walls', 'buoys'].includes(it.type);
      expect(merged ? under?.type === 'MONUMENT' : !under || ['SCENERY', 'WATER'].includes(under.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (under?.type === 'SCENERY' && it.x >= 1 && it.x <= 22 && it.z >= 1 && it.z <= 13) inside++;
    }
    expect(inside).toBeGreaterThanOrEqual(10);
    // Every reef is open water, and nothing floats on one.
    for (const [x, z] of rhodes.map.reefs!) expect([map.tile(x, z)!.type, map.floatable(x, z, 1)]).toEqual(['WATER', false]);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of rhodes.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z))!;
        expect(under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        // Each lies on the ground it is over; the dolphin's own model reaches down to the waterline.
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo(under.type === 'WATER' ? 0.05 : under.y + 0.05);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('flying fish cut across the town and the basin, but never out of reach of what guards the road', () => {
    const air = map.routeIndex(undefined, true), p = { x: 0, y: 0, z: 0 };
    expect(map.routes[air]!.length).toBeLessThan(route.length * 0.55);
    for (let d = 0; d <= map.routes[air]!.length; d += 0.5) {
      map.posAt(air, d, p);
      expect(Math.min(...route.points.map((q) => Math.hypot(q.x - p.x, q.z - p.z))), `air at ${d}`).toBeLessThanOrEqual(2);
    }
  });
});

describe('The Telchine: tempering', () => {
  const a = rhodes.miniBoss.abilities[0]!;

  test('it lifts the hammer, then plates everybody near it, walking or flying, so they take half the harm for a while; not itself', () => {
    const sim = stage(), { e } = arrive(sim, 'miniBoss', 20);
    const near = put(sim, 'soldier', 19), edge = put(sim, 'runner', 20 + a.params.radius! - 0.1), far = put(sim, 'soldier', 20 + a.params.radius! + 0.1), fish = put(sim, 'flyer', 0);
    fish.x = e.x;
    fish.z = e.z;
    const plain = hurt(sim, near), own = hurt(sim, e);
    expect(own).toBe(plain * DAMAGE_TABLE.physical.ward);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'temper').map((v) => v.v)).toEqual([a.telegraph]);
    expect(hurt(sim, near)).toBe(plain);
    run(sim, a.telegraph);
    const events = sim.drainEvents(), blow = fx(events, 'temper');
    expect(blow).toHaveLength(1);
    // The soldier beside it, the runner at the edge and the fish over its head; the picture is told the reach.
    expect([blow[0]!.v, blow[0]!.x2]).toEqual([3, a.params.radius]);
    expect(fx(events, 'tempered').map((v) => v.id).sort()).toEqual([near.id, edge.id, fish.id].sort());
    expect(hurt(sim, near)).toBeCloseTo(plain * a.params.mul!, 6);
    expect(hurt(sim, fish)).toBeCloseTo(plain * DAMAGE_TABLE.physical.ward * a.params.mul!, 6);
    expect(hurt(sim, far)).toBe(plain);
    expect(hurt(sim, e)).toBe(own);
    // A softer temper later does not undo a harder one, and it wears off on time.
    near.wardMul = 0.3;
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, a.telegraph + 0.1);
    expect(near.wardMul).toBe(0.3);
    run(sim, a.params.duration! - 0.3);
    expect(hurt(sim, near)).toBeLessThan(plain);
    run(sim, 0.4);
    expect(hurt(sim, near)).toBe(plain);
    expect(a.params.mul).toBe(0.5);
  });

  test('a stun while the hammer is up puts it down, and the next blow waits its turn', () => {
    const sim = stage(), { e } = arrive(sim, 'miniBoss', 20), near = put(sim, 'soldier', 19.5);
    const plain = hurt(sim, near);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(of(sim.drainEvents(), 'bossAbility', 'cancel:temper')).toHaveLength(1);
    run(sim, a.telegraph + 1);
    expect(fx(sim.drainEvents(), 'temper')).toHaveLength(0);
    expect(hurt(sim, near)).toBe(plain);
    run(sim, a.every!);
    expect(fx(sim.drainEvents(), 'temper')).toHaveLength(1);
  });
});

describe('The Helepolis', () => {
  const [shut, sally, strip] = rhodes.boss.abilities as [(typeof rhodes.boss.abilities)[number], (typeof rhodes.boss.abilities)[number], (typeof rhodes.boss.abilities)[number]];

  /** The boss on the lower street at (9, 5), too tough to fall while the towers round it shoot. */
  function siege(sim: Sim): Enemy {
    const { e } = arrive(sim, 'boss', at(9, 5));
    e.hp = e.maxHp = 1e12;
    return e;
  }

  test('no shove moves it; it is armoured until stripped', () => {
    const sim = stage(), e = siege(sim);
    sim.knockback(e, 3);
    expect(e.dist).toBe(at(9, 5));
    expect(rhodes.boss.immuneKnockback).toBe(true);
    expect(sim.defenceOf(e)).toBe('armour');
  });

  test('the shutters: the three towers nearest it within reach are knocked out for a few seconds, the older first where two are as near', () => {
    const sim = stage(), e = siege(sim);
    // One a tile off, three at a diagonal (built in this order), one further off in reach and one out of it.
    const [a1, b, c, d, f, out] = [[9, 4], [10, 4], [8, 6], [10, 6], [7, 4], [13, 4]].map(([x, z]) => build(sim, 'archer', x!, z!));
    expect(Math.hypot(out!.cx - e.x, out!.cz - e.z)).toBeGreaterThan(shut.params.range!);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'shutters').map((v) => v.v)).toEqual([shut.telegraph]);
    expect([a1, b, c, d, f, out].some((x) => silenced(sim, x!))).toBe(false);
    run(sim, shut.telegraph);
    const events = sim.drainEvents();
    expect(fx(events, 'shutters').map((v) => [v.v, v.x2])).toEqual([[shut.params.count, shut.params.range]]);
    expect(fx(events, 'shutterShot').map((v) => [v.x2, v.z2])).toEqual([[9, 4], [10, 4], [8, 6]]);
    expect([a1, b, c, d, f, out].map((x) => silenced(sim, x!))).toEqual([true, true, true, false, false, false]);
    expect(a1!.disabledKind).toBe('stun');
    run(sim, shut.params.seconds! - 0.2);
    expect(silenced(sim, a1!)).toBe(true);
    run(sim, 0.3);
    expect(silenced(sim, a1!)).toBe(false);
  });

  test('a freeze while the shutters open bangs them shut', () => {
    const sim = stage(), e = siege(sim), tower = build(sim, 'archer', 9, 4);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.drainEvents();
    sim.freeze(e, 0.5, 'frost', true);
    expect(of(sim.drainEvents(), 'bossAbility', 'cancel:shutters')).toHaveLength(1);
    run(sim, shut.telegraph + 1);
    expect(fx(sim.drainEvents(), 'shutters')).toHaveLength(0);
    expect(silenced(sim, tower)).toBe(false);
  });

  test('the sally port: at 70% a company of Sea Raiders walks out ahead of it, one after another, never too near Her', () => {
    const sim = stage(), { e } = arrive(sim, 'boss', 20);
    e.abilities[0]!.next = Infinity;
    const raiders = (): Enemy[] => sim.enemies.filter((o) => o.kind === ROLES[sally.params.role!] && !o.dead);
    e.hp = e.maxHp * 0.69;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'sallyPort').map((v) => v.v)).toEqual([sally.telegraph]);
    expect(raiders()).toHaveLength(0);
    // Caught on the tick the drawbridge comes down, before anybody has taken a step.
    const out = until(sim, 'sallyPort');
    expect(out.map((v) => v.v)).toEqual([sally.params.count]);
    const dists = raiders().map((o) => o.dist);
    dists.forEach((d, i) => expect(d).toBeCloseTo(20 + sally.params.ahead! * (i + 1), 1));
    expect(raiders().map((o) => o.haltUntil - sim.tick)).toEqual([0, 18, 36, 54, 72]);
    expect(ROLES[sally.params.role!]).toBe('soldier');
    // Once only.
    e.hp = e.maxHp * 0.6;
    run(sim, sally.telegraph + 1);
    expect(fx(sim.drainEvents(), 'sallyPort')).toHaveLength(0);
    // Near Her they come out at its own wheels instead.
    const late = stage(), far = arrive(late, 'boss', route.length - 3).e;
    far.abilities[0]!.next = Infinity;
    far.hp = far.maxHp * 0.69;
    expect(until(late, 'sallyPort')).toHaveLength(1);
    const company = late.enemies.filter((o) => o.kind === 'soldier');
    expect(company).toHaveLength(sally.params.count!);
    for (const o of company) expect(o.dist).toBeCloseTo(route.length - 3, 1);
    expect(sally.params.keep).toBeGreaterThan(3);
  });

  test('stripped for scrap: at 40% the plates come off for good, and it rolls quicker', () => {
    const sim = stage(), { e, pace } = arrive(sim, 'boss', 20);
    e.abilities[0]!.next = Infinity;
    e.hp = e.maxHp * 0.65;
    run(sim, sally.telegraph + 0.2);
    const plated = hurt(sim, e);
    expect(sim.defenceOf(e)).toBe('armour');
    e.baseSpeed = pace;
    e.hp = e.maxHp * 0.39;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'stripped').map((v) => v.v)).toEqual([strip.telegraph]);
    run(sim, strip.telegraph);
    expect(fx(sim.drainEvents(), 'stripped')).toHaveLength(1);
    expect([e.defence, sim.defenceOf(e), e.c.stripped]).toEqual(['none', 'none', 1]);
    expect(hurt(sim, e)).toBeCloseTo(plated / DAMAGE_TABLE.physical.armour, 6);
    expect(e.baseSpeed).toBeCloseTo(pace * strip.params.speedMul!, 9);
    // Still too heavy to shove.
    const d = e.dist;
    sim.knockback(e, 2);
    expect(e.dist).toBe(d);
    expect([sally.atHp, strip.atHp]).toEqual([[0.7], [0.4]]);
  });

  test('both bosses can be sent to the Training Ground with everything they do: nothing of theirs needs the harbour', () => {
    for (const id of ['telchine', 'helepolis']) expect(practiceBoss(id)?.missing, id).toEqual([]);
    expect(practiceBoss('helepolis')!.def).toBe(rhodes.boss);
  });
});

describe('the harbour chain', () => {
  const PERIOD = CHAIN.up + CHAIN.warn + CHAIN.down;

  test('the first wave is fought with the harbour shut', () => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    launch(sim, 1);
    run(sim, PERIOD + 1);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'chain')).toHaveLength(0);
    expect([chainClock(sim), chainLevel(sim), chainIsDown(sim)]).toEqual([-1, 1, false]);
    expect(CHAIN.fromWave).toBe(2);
  });

  test('from the second, the chain is taut, then the ball comes down, then it lies on the sea bed, and the galley lands its crew at the sea stair', () => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    launch(sim, 2);
    const stair = seaStair(sim);
    expect([stair.x, stair.z, stair.dist]).toEqual([14, 7, at(14, 7)]);
    // The crew steps ashore with only the last quarter of the road to walk.
    expect(route.length - stair.dist).toBe(15);
    run(sim, CHAIN.up - 0.1);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'chain')).toHaveLength(0);
    expect(chainLevel(sim)).toBe(1);
    run(sim, 0.1);
    const warn = of(sim.drainEvents(), 'stageEventWarn', 'chain');
    expect(warn.map((v) => [v.v, v.x, v.z])).toEqual([[CHAIN.warn, 14, 7]]);
    run(sim, CHAIN.warn / 2);
    expect(chainLevel(sim)).toBeCloseTo(0.5, 2);
    expect(chainIsDown(sim)).toBe(false);
    run(sim, CHAIN.warn / 2);
    expect(of(sim.drainEvents(), 'stageEvent', 'chain').map((v) => v.v)).toEqual([CHAIN.down]);
    expect([chainIsDown(sim), chainLevel(sim)]).toEqual([true, 0]);
    const before = new Set(sim.enemies.map((o) => o.id));
    run(sim, CHAIN.row);
    const landed = fx(sim.drainEvents(), 'chainLanding');
    expect(landed.map((v) => [v.v, v.x, v.z])).toEqual([[4, 14, 7]]);
    const crew = sim.enemies.filter((o) => !before.has(o.id) && o.dist === stair.dist);
    expect(crew.map((o) => o.kind)).toEqual(['runner', 'runner', 'runner', 'runner']);
    // They step ashore one after another, half a second apart.
    expect(crew.map((o) => o.haltUntil - sim.tick)).toEqual([0, 30, 60, 90]);
    for (const o of crew) expect(o.dist).toBeGreaterThanOrEqual(stair.dist);
    // The chain comes up again at the end of its time down, and the rhythm starts over.
    run(sim, CHAIN.down - CHAIN.row - 0.1);
    expect(chainIsDown(sim)).toBe(true);
    run(sim, 0.1);
    expect(fx(sim.drainEvents(), 'chainUp')).toHaveLength(1);
    expect([chainIsDown(sim), chainLevel(sim), chainClock(sim)]).toEqual([false, 1, -1]);
    // Forty seconds on, the harbour is as it was when the wave began.
    expect([sim.phase, (sim.tick - sim.waveStartTick) / 60]).toEqual(['wave', PERIOD]);
  });

  test("who is in the boat grows with the waves: Sea Raiders from 5, a Ram Tortoise from 6, a Mantlet Bearer from 8", () => {
    expect(crewOf(1)).toEqual([]);
    expect(crewOf(2)).toEqual([['runner', 4]]);
    expect(crewOf(5)).toEqual([['runner', 4], ['soldier', 2]]);
    expect(crewOf(6)).toEqual([['runner', 4], ['soldier', 2], ['brute', 1]]);
    expect(crewOf(10)).toEqual([['runner', 4], ['soldier', 2], ['brute', 1], ['shieldbearer', 1]]);
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    launch(sim, 8);
    run(sim, CHAIN.up + CHAIN.warn + CHAIN.row);
    expect(fx(sim.drainEvents(), 'chainLanding').map((v) => v.v)).toEqual([8]);
    const brute = sim.enemies.find((o) => o.kind === 'brute' && o.dist >= seaStair(sim).dist);
    expect(brute).toBeDefined();
  });

  test('lowered out of turn it runs once through, is not lowered twice, and belongs to this harbour only', () => {
    const sim = stage();
    put(sim, 'soldier', 5);
    sim.waveIndex = 1;
    sim.waveStartTick = sim.tick;
    expect(chainClock(sim)).toBe(-1);
    harbourChain.trigger(sim);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'chain')).toHaveLength(1);
    const from = sim.g.chainFrom;
    harbourChain.trigger(sim);
    expect(sim.g.chainFrom).toBe(from);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'chain')).toHaveLength(0);
    run(sim, CHAIN.warn + 0.05);
    expect(chainIsDown(sim)).toBe(true);
    expect(of(sim.drainEvents(), 'stageEvent', 'chain')).toHaveLength(1);
    run(sim, CHAIN.row);
    expect(fx(sim.drainEvents(), 'chainLanding').map((v) => v.v)).toEqual([4]);
    run(sim, CHAIN.down - CHAIN.row);
    expect([chainIsDown(sim), chainLevel(sim)]).toEqual([false, 1]);
    // The Dev command reaches the same trigger.
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, CHAIN.warn / 2);
    expect(chainLevel(sim)).toBeCloseTo(0.5, 2);
    // Another shore has no chain to lower.
    const kanagawa = sandbox('kanagawa');
    harbourChain.trigger(kanagawa);
    harbourChain.tick!(kanagawa);
    expect(kanagawa.g.chainFrom).toBeUndefined();
    expect(chainClock(kanagawa)).toBe(-1);
  });
});

describe('saving', () => {
  /** Towers round the agora and along the quays, then the wave whose boss it is. */
  const script = (sim: Sim, wave: number): void => {
    for (const [id, x, z] of [['archer', 13, 4], ['archer', 16, 2], ['arcane', 15, 4], ['frost', 17, 4], ['storm', 12, 2], ['archer', 16, 8], ['storm', 21, 10]] as const) build(sim, id, x, z, 2);
    sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
    sim.lastSnapshot = sim.snapshot();
    sim.apply({ type: 'StartWave' });
  };
  const end = (sim: Sim, wave: number): string => {
    for (let i = 0; i < 60 * 600 && sim.waveIndex < wave && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
    return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
  };

  test.each([
    ['the Telchine has plated somebody', 5, (s: Sim) => s.enemies.some((e) => !e.boss && s.tick < e.wardUntil)],
    ['the chain is down under the Helepolis', 10, (s: Sim) => chainIsDown(s) && s.enemies.some((e) => e.kind === 'boss' && e.dist > 3)],
  ] as const)('a run left while %s resumes from the wave boundary and plays out the same', (_name, wave, during) => {
    const a = stage('easy', 9);
    script(a, wave);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!during(a) && guard++ < 60 * 120) a.step();
    expect(guard).toBeLessThan(60 * 120);
    // Quitting now leaves the boundary snapshot: nobody on the road, the chain up, the wave to play again.
    const b = Sim.restore(snap, { world: rhodes, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect([chainIsDown(b), chainLevel(b)]).toEqual([false, 1]);
    expect(b.towers.map((tower) => [tower.def, tower.x, tower.z, tower.tier])).toEqual(a.towers.map((tower) => [tower.def, tower.x, tower.z, tower.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b, wave)).toBe(end(a, wave));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('rhodes', 'easy', 4), autoStart: false }, { world: rhodes, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: rhodes, recordEvents: false });
          resumed = true;
        }
        if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
        sim.step();
      }
      return `${sim.phase}:${sim.lives}:${sim.stats.kills}:${sim.stats.bossKills}`;
    };
    const whole = play(null);
    expect(whole.startsWith('victory')).toBe(true);
    expect(play(null)).toBe(whole);
    expect(play(6).startsWith('victory')).toBe(true);
    expect(Number(whole.split(':')[3])).toBeGreaterThanOrEqual(1);
  }, 60_000);
});

describe('one full run', () => {
  test('a competent build wins it on Medium in about the length of a campaign stage, and the same seed plays the same', () => {
    const r = runStage(makeConfig('rhodes', 'medium', 2), competentBot(2));
    expect([r.won, r.timedOut]).toEqual([true, false]);
    expect(r.minutes).toBeGreaterThan(9);
    expect(r.minutes).toBeLessThan(14);
    expect(pinnedRun('rhodes', 5)).toBe(pinnedRun('rhodes', 5));
    expect(pinnedRun('rhodes', 5)).not.toBe(pinnedRun('rhodes', 6));
  }, 60_000);
});

describe('strings', () => {
  test('everything on the board has a name, in plain words, and what the words say is what the data says', () => {
    const keys = [
      'world.rhodes.name', 'world.rhodes.title', 'world.rhodes.blurb', 'world.rhodes.her', 'world.rhodes.path', 'world.rhodes.shrugsOff', 'world.rhodes.fears',
      'world.rhodes.event.name', 'world.rhodes.event.warn', 'world.rhodes.event.hit', 'world.rhodes.event.note', 'ui.stageEvent.chain',
      ...[rhodes.miniBoss.id, rhodes.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.codex`, `boss.${b}.ability`, `boss.${b}.counter`]),
      ...ROLES.flatMap((r) => [`enemy.rhodes.${r}`, `enemyCodex.rhodes.${r}`]), ...rhodes.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      ...[...rhodes.miniBoss.abilities, ...rhodes.boss.abilities].flatMap((a) => [`ability.${a.type}.name`, `card.boss.ability.${a.type}`]),
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    const words = en as { egg: { rhodes: Record<string, unknown> } };
    expect(Object.keys(words.egg.rhodes).sort()).toEqual(rhodes.eggs.map((g) => g.id.split('.')[1]).sort());
    // Plain words: no long dashes, and no letters of a real script.
    expect(JSON.stringify(rhodesStrings)).not.toMatch(/—|–|[Ͱ-Ͽ]/);

    const [temper] = rhodes.miniBoss.abilities, [shut, sally, strip] = rhodes.boss.abilities;
    const tempering = t(`boss.${rhodes.miniBoss.id}.ability`);
    for (const part of [`every ${temper!.every} s`, `within ${temper!.params.radius} tiles`, `For ${temper!.params.duration} s`, 'half the harm']) expect(tempering).toContain(part);
    expect(temper!.params.mul).toBe(0.5);
    for (const words of [t(`boss.${rhodes.boss.id}.ability`), t(`boss.${rhodes.boss.id}.codex`)]) {
      for (const part of [`${shut!.params.count} nearest towers within ${shut!.params.range} tiles`, `${Math.round(sally!.atHp![0]! * 100)}%`, `${sally!.params.count} Sea Raiders`, `${Math.round(strip!.atHp![0]! * 100)}%`, `${strip!.params.speedMul} times as fast`]) expect(words).toContain(part);
    }
    expect(t(`boss.${rhodes.boss.id}.ability`)).toContain(`every ${shut!.every} s`);
    expect(t(`boss.${rhodes.boss.id}.ability`)).toContain(`for ${shut!.params.seconds} s`);
    expect(t(`boss.${rhodes.boss.id}.codex`)).toContain(`Every ${shut!.every} seconds`);
    expect(t(`boss.${rhodes.boss.id}.codex`)).toContain(`for ${shut!.params.seconds} seconds`);
    expect(t(`boss.${rhodes.boss.id}.counter`)).toContain(`take ${shut!.telegraph} s to open`);
    expect(t(`enemy.rhodes.${ROLES[sally!.params.role!]}`)).toBe('Sea Raider');

    const note = t('world.rhodes.event.note');
    const crew = Object.fromEntries(CHAIN.crew.map((c) => [ROLES[c.role], c]));
    for (const part of [
      `From wave ${CHAIN.fromWave}`, `for ${CHAIN.down} s in every ${CHAIN.up + CHAIN.warn + CHAIN.down}`, `after ${CHAIN.warn} s of warning`, `${CHAIN.row} s after the chain went down`,
      `${crew.runner!.count} Sling Boys`, `${crew.soldier!.count} Sea Raiders from wave ${crew.soldier!.fromWave}`, `a Ram Tortoise from wave ${crew.brute!.fromWave}`, `a Mantlet Bearer from wave ${crew.shieldbearer!.fromWave}`,
    ])
      expect(note).toContain(part);
    expect([crew.runner!.fromWave, crew.brute!.count, crew.shieldbearer!.count]).toEqual([CHAIN.fromWave, 1, 1]);
    expect(t('world.rhodes.fears')).toContain('Storm');
    expect(t('world.rhodes.shrugsOff')).toContain('Sun');
  });
});
