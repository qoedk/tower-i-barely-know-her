// The Lighthouse of Alexandria (decision 56): an ancient wonder, which is a bonus stage built to a campaign world's standard.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDER_ORDER, isBonus, isWonder } from '../../src/data/bonus';
import { LAMP } from '../../src/data/bonus/alexandria';
import { DAMAGE_TABLE } from '../../src/data/economy';
import { isPractice, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, ROLES, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS, world } from '../../src/data/worlds';
import { en, t } from '../../src/i18n/en';
import { alexandriaStrings } from '../../src/i18n/parts/alexandria';
import { ABILITIES } from '../../src/sim/abilities';
import { FORMS, steamed } from '../../src/sim/abilities/alexandria';
import { inBeam, lampAt, lampBearing, lampLevel, lampLit, theLamp } from '../../src/sim/events/alexandria';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import { STAGE_EVENTS } from '../../src/sim/stageEvents';
import type { Enemy, SimEvent, StageConfig } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox } from './helpers';
import { pinnedRun } from './pins';
import { BAR, roadShape } from './roads.test';

const alexandria = BONUS_STAGES.alexandria;
const map = new GameMap(alexandria.map);
const route = map.groundRoutes[0]!;
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const RAD = Math.PI / 180;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'alexandria', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((d) => d.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('alexandria'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

/** Somebody at `dist` who neither walks on nor dies: the first wave is fought by daylight, so no lamp is on them. */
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
function night(sim: Sim, n: number): void {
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

describe('an ancient wonder is a bonus stage, at a tier of its own choosing', () => {
  test('it stands beside the campaign, first in its chapter, and opens after Kanagawa', () => {
    expect(BONUS_IDS).toContain('alexandria');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(Object.keys(WORLDS)).not.toContain('alexandria');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    expect(isBonus('alexandria')).toBe(true);
    expect(isPractice('alexandria')).toBe(false);
    expect(isWonder('alexandria')).toBe(true);
    expect(WONDER_ORDER[0]).toBe('alexandria');
    expect(stageWorld('alexandria')).toBe(alexandria);
    expect(() => world('alexandria' as never)).toThrow();
    expect(BONUS_AFTER.alexandria).toBe('kanagawa');
  });

  test("it scales as Kanagawa does (tier 6), with a row of its own that is not Kanagawa's", () => {
    expect(stageTier('alexandria')).toBe(WORLD_IDS.indexOf('kanagawa'));
    expect(BONUS_BALANCE.alexandria.tier).toBe(6);
    expect(stageBalance('alexandria')).toBe(BONUS_BALANCE.alexandria);
    expect(stage().worldIndex).toBe(6);
    // The purse is Kanagawa's: only the health knobs were tuned.
    expect(BONUS_BALANCE.alexandria.startCoins).toBe(WORLD_BALANCE.kanagawa.startCoins);
    expect([BONUS_BALANCE.alexandria.bounty, BONUS_BALANCE.alexandria.waveBonus]).toEqual([1, 1]);
  });

  test('ten waves, two bosses of its own, three curiosities, a stage event, and every ability telegraphed', () => {
    expect(alexandria.waves).toHaveLength(10);
    expect(alexandria.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(alexandria.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(alexandria.eggs).toHaveLength(3);
    for (const egg of alexandria.eggs) expect(egg.spots.length).toBeGreaterThanOrEqual(2);
    expect([alexandria.miniBoss.id, alexandria.boss.id]).toEqual(['aeolipile', 'proteus']);
    const others = [...Object.values(WORLDS), ...BONUS_LIST.filter((w) => w.id !== 'alexandria')].flatMap((w) => [w!.miniBoss.id, w!.boss.id]);
    for (const b of [alexandria.miniBoss, alexandria.boss]) {
      expect(others).not.toContain(b.id);
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    }
    expect([alexandria.shrugsOff, alexandria.fears]).toEqual(['tide', 'sun']);
    expect(alexandria.stageEvent).toBe('theLamp');
    expect(STAGE_EVENTS.theLamp).toBe(theLamp);
    expect(alexandria.unlocks).toEqual([]);
    expect(Object.keys(alexandria.palette.colors).length).toBeLessThanOrEqual(6);
  });
});

describe('the map', () => {
  test('24 by 15: the city at the back, the island in front, one road a tile wide, two bridges, two units of relief', () => {
    const stats = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 15]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(2);
    expect(stats.relief).toBe(2);
    expect(stats.routes.causeway).toBe(57);
    expect(route.points).toHaveLength(58);
    expect(stats.build).toBeGreaterThanOrEqual(68);
    expect(stats.build).toBeLessThanOrEqual(80);
    expect(stats.high).toBe(8);
    // The entrance is the Gate of the Sun on the city's east edge; She stands on the island, in front and to the left.
    expect([map.entrances[0]!.x, map.entrances[0]!.z]).toEqual([23, 3]);
    expect([map.monument.x, map.monument.z]).toEqual([2, 7]);
    expect(map.monument.y).toBe(2.5);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((tile) => tile.y)));
    // Water where the water is: a harbour behind the causeway and one in front of it, right across the board.
    for (let x = 0; x <= 14; x++) expect(map.tile(x, 2)!.type, `${x},2`).toBe('WATER');
    for (let x = 9; x <= 16; x++) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
  });

  test('the road is not a big S: fourteen turns, no straight over seven tiles, and it crosses itself at the crossroads', () => {
    const shape = roadShape(alexandria.map.routes.causeway!);
    expect(shape.corners).toBe(14);
    expect(shape.corners).toBeGreaterThanOrEqual(BAR.corners);
    expect(shape.straight).toBeLessThanOrEqual(BAR.straight);
    expect(shape.crossings).toBe(1);
    expect(shape.length).toBe(58);
    // The crossroads is (20, 3): walked west along the long street, then south down the cross street a block later.
    const visits = route.points.map((p, i) => (p.x === 20 && p.z === 3 ? i : -1)).filter((i) => i >= 0);
    expect(visits).toEqual([3, 15]);
    expect(visits[1]! - visits[0]!).toBeGreaterThanOrEqual(BAR.apart);
    // A crossing in a plus: the two legs are at right angles.
    expect([route.points[4]!.x - route.points[2]!.x, route.points[16]!.z - route.points[14]!.z]).toEqual([-2, 2]);
    expect(new Set(route.points.map((p) => `${p.x},${p.z}`)).size).toBe(route.points.length - 1);
  });

  test('no step on the road is more than half a unit, and from the causeway on it only climbs', () => {
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
      if (i > 25) expect(b.y, `step ${i}`).toBeGreaterThanOrEqual(a.y);
    }
    expect(route.length).toBe(route.points.length - 1);
  });

  test('the causeway: two low bridges over open water with the mole between them, and nothing built or floated beneath', () => {
    expect(alexandria.map.bridges!.map((b) => [b.from, b.to, b.style])).toEqual([[[15, 7], [12, 7], 'arches'], [[10, 9], [7, 9], 'arches']]);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.map((p) => [p.x, p.z])).toEqual([[14, 7], [13, 7], [9, 9], [8, 9]]);
    for (const p of decks) {
      expect(map.tile(p.x, p.z)!.type).toBe('WATER');
      expect(map.bridgeOver(p.x, p.z)).toBeTruthy();
      expect(map.buildable(p.x, p.z, 1)).toBe(false);
      expect(map.floatable(p.x, p.z, 1)).toBe(false);
      expect(p.y).toBe(0.5);
    }
    // A walker on a deck is in reach of a tower on the mole: ranges are 2D.
    const sim = stage(), tower = build(sim, 'archer', 12, 8), e = put(sim, 'soldier', route.points.findIndex((p) => p.x === 13 && p.z === 7));
    e.hp = e.maxHp = 500;
    run(sim, 2);
    expect(Math.hypot(e.x - tower.cx, e.z - tower.cz)).toBeLessThan(sim.towerRange(tower));
    expect(e.hp).toBeLessThan(500);
  });

  test('props stand on scenery ground or in the water, a good few of them inside the board, and Her own rock is kept clear', () => {
    let inside = 0;
    for (const it of alexandria.map.scenery) {
      const under = map.tile(Math.round(it.x), Math.round(it.z));
      expect(!under || ['SCENERY', 'WATER'].includes(under.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (under?.type === 'SCENERY' && it.x >= 1 && it.x <= 22 && it.z >= 1 && it.z <= 13) inside++;
    }
    expect(inside).toBeGreaterThanOrEqual(10);
    // She is built out over the three tiles of bare rock behind her own (LAMP.at): nothing else stands on them.
    for (const [x, z] of [[1, 6], [2, 6], [1, 7]] as const) {
      expect(map.tile(x, z)!.type).toBe('SCENERY');
      expect(map.tile(x, z)!.y).toBe(map.monument.y);
      expect(alexandria.map.scenery.filter((it) => Math.round(it.x) === x && Math.round(it.z) === z)).toEqual([]);
    }
    expect([LAMP.at.x, LAMP.at.z].every((v) => v < 0 && v > -1)).toBe(true);
    // Every reef is open water, and nothing floats on one.
    for (const [x, z] of alexandria.map.reefs!) expect([map.tile(x, z)!.type, map.floatable(x, z, 1)]).toEqual(['WATER', false]);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of alexandria.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z))!;
        expect(under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        // Each lies on the ground it is over, or bobs just under the surface.
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo(under.type === 'WATER' ? -0.06 : under.y + 0.05);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('pelicans cut across the harbour, but never out of reach of what guards the road', () => {
    const air = map.routeIndex(undefined, true), at = { x: 0, y: 0, z: 0 };
    expect(map.routes[air]!.length).toBeLessThan(route.length / 2);
    for (let d = 0; d <= map.routes[air]!.length; d += 0.5) {
      map.posAt(air, d, at);
      expect(Math.min(...route.points.map((p) => Math.hypot(p.x - at.x, p.z - at.z))), `air at ${d}`).toBeLessThanOrEqual(2);
    }
  });
});

describe('The Aeolipile: letting off steam', () => {
  const a = alexandria.miniBoss.abilities[0]!;

  test('it squats, then wraps everything on the ground near it in steam: less harm for a bounded time, and flyers are above it', () => {
    const sim = stage(), { e } = arrive(sim, 'miniBoss', 24);
    const near = put(sim, 'soldier', 22.5), edge = put(sim, 'soldier', 24 + a.params.radius! - 0.1), far = put(sim, 'soldier', 24 + a.params.radius! + 0.1), bird = put(sim, 'flyer', 0);
    // The bird is put straight over the engine.
    bird.x = e.x;
    bird.z = e.z;
    const plain = hurt(sim, near), own = hurt(sim, e);
    expect(own).toBe(plain * DAMAGE_TABLE.physical.armour);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'steamVent').map((v) => v.v)).toEqual([a.telegraph]);
    expect(hurt(sim, near)).toBe(plain);
    run(sim, a.telegraph);
    const events = sim.drainEvents(), vent = fx(events, 'steamVent');
    expect(vent).toHaveLength(1);
    // The engine and the two soldiers inside the radius (one of them out on the bridge); the picture is told the radius.
    expect([vent[0]!.v, vent[0]!.x2]).toEqual([3, a.params.radius]);
    expect(fx(events, 'steamed').map((v) => v.id).sort()).toEqual([e.id, near.id, edge.id].sort());
    for (const o of [e, near, edge]) expect(steamed(o, sim.tick), `${o.kind}`).toBe(true);
    for (const o of [far, bird]) expect(steamed(o, sim.tick), `${o.kind}`).toBe(false);
    expect(hurt(sim, near)).toBeCloseTo(plain * a.params.wardMul!, 6);
    expect(hurt(sim, e)).toBeCloseTo(own * a.params.wardMul!, 6);
    expect(hurt(sim, far)).toBe(plain);
    // Whoever is wrapped carries it along, and it is gone on time.
    near.dist = 30;
    sim.map.posAt(near.route, near.dist, near);
    run(sim, a.params.duration! - 0.3);
    expect(hurt(sim, near)).toBeCloseTo(plain * a.params.wardMul!, 6);
    run(sim, 0.4);
    expect(hurt(sim, near)).toBe(plain);
    expect(steamed(near, sim.tick)).toBe(false);
    // In sight for more than half of every turn.
    expect(a.params.duration! / (a.every! + a.telegraph)).toBeLessThan(0.5);
  });

  test('a stun while it builds pressure lets nothing out, and the next vent waits its turn', () => {
    const sim = stage(), { e } = arrive(sim, 'miniBoss', 24), near = put(sim, 'soldier', 23);
    const plain = hurt(sim, near);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(of(sim.drainEvents(), 'bossAbility', 'cancel:steamVent')).toHaveLength(1);
    run(sim, a.telegraph + 1);
    expect(fx(sim.drainEvents(), 'steamVent')).toHaveLength(0);
    expect(hurt(sim, near)).toBe(plain);
    run(sim, a.every!);
    expect(fx(sim.drainEvents(), 'steamVent')).toHaveLength(1);
  });
});

describe('Proteus, the Old Man of the Sea', () => {
  const [shift, herd] = alexandria.boss.abilities as [(typeof alexandria.boss.abilities)[number], (typeof alexandria.boss.abilities)[number]];

  test('he arrives as the Old Man, and says so; no shove moves him', () => {
    const sim = stage(), { e } = arrive(sim, 'boss', 20);
    expect(fx(sim.drainEvents(), 'proteusForm').map((v) => [v.id, v.v])).toEqual([[e.id, 0]]);
    expect([e.c.form, e.defence, FORMS[0]]).toEqual([0, 'none', 'oldMan']);
    sim.knockback(e, 3);
    expect(e.dist).toBe(20);
    expect(alexandria.boss.immuneKnockback).toBe(true);
  });

  test('changing shape: a lion at two thirds, bare and quick, then a boar at one third, armoured and slow, and every hold is shed', () => {
    const sim = stage(), { e, pace } = arrive(sim, 'boss', 20);
    e.abilities[1]!.next = Infinity;
    const bare = hurt(sim, e);
    e.hp = e.maxHp * 0.65;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'shapeShift').map((v) => v.v)).toEqual([shift.telegraph]);
    // Still the Old Man while he changes, and whatever is put on him now is what he sheds.
    expect(e.c.form).toBe(0);
    sim.applySlow(e, 'test', 0.4, 20);
    sim.burn(e, 10, 20);
    sim.mark(e, 20);
    sim.bleed(e, 10, 20);
    expect(e.slows).toHaveLength(1);
    run(sim, shift.telegraph);
    expect(fx(sim.drainEvents(), 'proteusForm').map((v) => v.v)).toEqual([1]);
    expect([e.c.form, FORMS[1], e.defence]).toEqual([1, 'lion', 'none']);
    expect(e.baseSpeed).toBeCloseTo(pace * shift.params.lionSpeed!, 9);
    expect([e.slows.length, e.burnUntil, e.markedUntil, e.bleedUntil, e.frozenUntil, e.stunUntil]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(hurt(sim, e)).toBe(bare);
    // He walks on as a lion until the next third is gone.
    e.baseSpeed = 0;
    run(sim, 3);
    expect(e.c.form).toBe(1);
    e.hp = e.maxHp * 0.3;
    run(sim, shift.telegraph + 0.2);
    expect(fx(sim.drainEvents(), 'proteusForm').map((v) => v.v)).toEqual([2]);
    expect([e.c.form, FORMS[2], e.defence, sim.defenceOf(e)]).toEqual([2, 'boar', 'armour', 'armour']);
    expect(e.baseSpeed).toBeCloseTo(pace * shift.params.boarSpeed!, 9);
    expect(hurt(sim, e)).toBe(bare * DAMAGE_TABLE.physical.armour);
    // There is no fourth shape.
    e.baseSpeed = 0;
    e.hp = e.maxHp * 0.05;
    run(sim, 5);
    expect(e.c.form).toBe(2);
    expect(shift.atHp).toEqual([0.66, 0.33]);
    expect(shift.params.lionSpeed).toBeGreaterThan(1);
    expect(shift.params.boarSpeed).toBeLessThan(1);
  });

  test('the flock: he whistles, and three seals haul out behind him and follow', () => {
    const sim = stage(), { e } = arrive(sim, 'boss', 10);
    const seals = (): Enemy[] => sim.enemies.filter((o) => o.kind === 'runner' && !o.dead);
    e.abilities[1]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(of(sim.drainEvents(), 'bossTelegraph', 'sealHerd').map((v) => v.v)).toEqual([herd.telegraph]);
    expect(seals()).toHaveLength(0);
    run(sim, herd.telegraph);
    expect(fx(sim.drainEvents(), 'sealHerd').map((v) => v.v)).toEqual([herd.params.count]);
    expect(seals()).toHaveLength(herd.params.count!);
    for (const o of seals()) {
      expect(o.dist).toBeLessThan(e.dist);
      expect(o.dist).toBeGreaterThan(e.dist - 3);
    }
    expect(ROLES[herd.params.role!]).toBe('runner');
    // They shake themselves, then run on past him.
    run(sim, 3);
    expect(seals().every((o) => o.dist > 10)).toBe(true);
    run(sim, herd.every! - 3 + herd.telegraph + 0.1);
    expect(seals().length).toBe(herd.params.count! * 2);
  });

  test('both bosses can be sent to the Training Ground with everything they do: nothing of theirs needs the island', () => {
    for (const id of ['aeolipile', 'proteus']) expect(practiceBoss(id)?.missing, id).toEqual([]);
    expect(practiceBoss('proteus')!.def).toBe(alexandria.boss);
  });
});

describe('the Lamp', () => {
  test('the first wave is fought by daylight; from the second the wick is trimmed for four seconds and then the beam is out', () => {
    const day = stage();
    night(day, 1);
    expect(of(day.drainEvents(), 'stageEventWarn', 'lamp')).toHaveLength(0);
    run(day, LAMP.warn + 3);
    expect([lampLit(day), lampLevel(day)]).toEqual([false, 0]);

    const sim = stage();
    night(sim, LAMP.fromWave);
    const warn = of(sim.drainEvents(), 'stageEventWarn', 'lamp');
    expect(warn.map((v) => v.v)).toEqual([LAMP.warn]);
    expect([warn[0]!.x, warn[0]!.z]).toEqual([map.monument.x, map.monument.z]);
    run(sim, LAMP.warn / 2);
    // Half-way through the warning: not lit, the view told how far along, the beam resting on the city end of its arc.
    expect([lampLit(sim), lampLevel(sim)]).toEqual([false, 0.5]);
    expect(lampBearing(sim)).toBeCloseTo(LAMP.from * RAD, 9);
    expect(of(sim.drainEvents(), 'stageEvent', 'lamp')).toHaveLength(0);
    run(sim, LAMP.warn / 2);
    expect(of(sim.drainEvents(), 'stageEvent', 'lamp')).toHaveLength(1);
    expect([lampLit(sim), lampLevel(sim)]).toEqual([true, 1]);
    expect(lampBearing(sim)).toBeCloseTo(LAMP.from * RAD, 9);
  });

  test('the beam swings to the island end of its arc and back, slowest at the two ends, and never leaves the arc', () => {
    const sim = stage();
    // Nobody is stopped in this one: whoever reaches Her must not end the night early.
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    night(sim, 2);
    run(sim, LAMP.warn);
    const step = (seconds: number): number => {
      const from = lampBearing(sim);
      run(sim, seconds);
      return Math.abs(lampBearing(sim) - from);
    };
    const first = step(1);
    run(sim, LAMP.sweep / 2 - 1.5);
    const middle = step(1);
    expect(middle).toBeGreaterThan(first * 4);
    run(sim, LAMP.sweep / 2 - 0.5);
    expect(lampBearing(sim)).toBeCloseTo(LAMP.to * RAD, 9);
    run(sim, LAMP.sweep / 2);
    expect(lampBearing(sim)).toBeCloseTo(((LAMP.from + LAMP.to) / 2) * RAD, 9);
    run(sim, LAMP.sweep / 2);
    expect(lampBearing(sim)).toBeCloseTo(LAMP.from * RAD, 9);
    // The arc covers the board: the far corner of the city at one end, the island's own front shore at the other.
    const o = lampAt(sim);
    const bearingTo = (x: number, z: number): number => Math.atan2(z - o.z, x - o.x) / RAD;
    for (const p of route.points.slice(0, 54)) {
      expect(bearingTo(p.x, p.z), `${p.x},${p.z}`).toBeGreaterThan(LAMP.from - 8);
      expect(bearingTo(p.x, p.z), `${p.x},${p.z}`).toBeLessThan(LAMP.to + 8);
    }
    expect(sim.phase).toBe('wave');
  });

  test('a bar of light three tiles wide from the lamp: in it or out of it by the perpendicular, and never at her own foot', () => {
    const sim = stage();
    night(sim, 2);
    run(sim, LAMP.warn + 6);
    const b = lampBearing(sim), o = lampAt(sim);
    const at = (along: number, across: number): boolean => inBeam(sim, o.x + Math.cos(b) * along - Math.sin(b) * across, o.z + Math.sin(b) * along + Math.cos(b) * across);
    expect([at(10, 0), at(10, LAMP.half - 0.05), at(10, -LAMP.half + 0.05), at(22, 0)]).toEqual([true, true, true, true]);
    expect([at(10, LAMP.half + 0.05), at(10, -LAMP.half - 0.05), at(-10, 0), at(LAMP.near - 0.1, 0)]).toEqual([false, false, false, false]);
    expect([o.x, o.z]).toEqual([map.monument.x + LAMP.at.x, map.monument.z + LAMP.at.z]);
    expect(LAMP.half * 2).toBe(3);
  });

  test('whoever it falls on takes 30% more harm while it is on them and a moment after: walkers and flyers, but nothing wrapped in steam', () => {
    const sim = stage();
    night(sim, 2);
    run(sim, LAMP.warn + 1);
    for (const e of sim.enemies) e.hp = 0;
    // Find road in the light and road out of it at this moment, and stand somebody on each.
    const lit = route.points.findIndex((p) => inBeam(sim, p.x, p.z)), dark = route.points.findIndex((p, i) => i > 30 && !inBeam(sim, p.x, p.z));
    expect(lit).toBeGreaterThanOrEqual(0);
    expect(dark).toBeGreaterThanOrEqual(0);
    const inLight = put(sim, 'soldier', lit), inDark = put(sim, 'soldier', dark), wrapped = put(sim, 'soldier', lit), bird = put(sim, 'flyer', 0);
    bird.x = inLight.x;
    bird.z = inLight.z;
    wrapped.c.steamed = sim.tick + 600;
    const plain = hurt(sim, inDark);
    sim.step();
    expect(inBeam(sim, inLight.x, inLight.z)).toBe(true);
    expect(hurt(sim, inLight)).toBeCloseTo(plain * LAMP.shown, 6);
    // A Pelican is warded: Physical does half as much again to it, and the light is on top of that.
    expect(hurt(sim, bird)).toBeCloseTo(plain * DAMAGE_TABLE.physical.ward * LAMP.shown, 6);
    expect(hurt(sim, inDark)).toBe(plain);
    expect(hurt(sim, wrapped)).toBe(plain);
    expect(LAMP.shown).toBe(1.3);
    // Out of the light, it clings for less than a second.
    inLight.dist = dark;
    sim.map.posAt(inLight.route, dark, inLight);
    run(sim, LAMP.cling - 0.1);
    expect(hurt(sim, inLight)).toBeCloseTo(plain * LAMP.shown, 6);
    run(sim, 0.2);
    expect(hurt(sim, inLight)).toBe(plain);
  });

  test('between waves the lamp is dark, and the next wave starts it from the same end', () => {
    const sim = stage();
    night(sim, 2);
    run(sim, LAMP.warn + 9);
    const bearing = lampBearing(sim);
    expect(lampLit(sim)).toBe(true);
    for (const e of sim.enemies) e.hp = 0;
    sim.apply({ type: 'Dev', action: 'killAll' });
    for (let i = 0; i < 60 * 60 && sim.phase === 'wave'; i++) sim.step();
    expect(sim.phase).not.toBe('wave');
    expect([lampLit(sim), lampLevel(sim)]).toEqual([false, 0]);
    // The same wave, started again from a boundary save, sees the same beam at the same second.
    const again = stage();
    night(again, 2);
    run(again, LAMP.warn + 9);
    expect(lampBearing(again)).toBe(bearing);
  });

  test('lit out of turn it burns for one swing out and back, is not lit twice, and belongs to this island only', () => {
    const sim = stage();
    put(sim, 'soldier', 5);
    sim.waveIndex = 0;
    expect(lampLit(sim)).toBe(false);
    theLamp.trigger(sim);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'lamp')).toHaveLength(1);
    const from = sim.g.lampFrom;
    theLamp.trigger(sim);
    expect(sim.g.lampFrom).toBe(from);
    expect(of(sim.drainEvents(), 'stageEventWarn', 'lamp')).toHaveLength(0);
    run(sim, LAMP.warn + 0.1);
    expect(lampLit(sim)).toBe(true);
    expect(of(sim.drainEvents(), 'stageEvent', 'lamp')).toHaveLength(1);
    run(sim, LAMP.sweep);
    expect(lampBearing(sim)).toBeCloseTo(LAMP.to * RAD, 3);
    run(sim, LAMP.sweep);
    expect([lampLit(sim), lampLevel(sim)]).toEqual([false, 0]);
    // The Dev command reaches the same trigger.
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, LAMP.warn / 2);
    expect(lampLevel(sim)).toBeCloseTo(0.5, 2);
    // On another shore there is no lighthouse to light.
    const kanagawa = sandbox('kanagawa');
    theLamp.trigger(kanagawa);
    theLamp.tick!(kanagawa);
    expect(kanagawa.g.lampFrom).toBeUndefined();
    expect(inBeam(kanagawa, 10, 6)).toBe(false);
  });
});

describe('saving', () => {
  /** Towers along the long street, then the wave whose boss it is. */
  const script = (sim: Sim, wave: number): void => {
    for (const [id, x, z] of [['archer', 17, 2], ['archer', 19, 4], ['arcane', 16, 6], ['frost', 18, 4], ['storm', 21, 4]] as const) build(sim, id, x, z, 2);
    sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
    sim.lastSnapshot = sim.snapshot();
    sim.apply({ type: 'StartWave' });
  };
  const end = (sim: Sim, wave: number): string => {
    for (let i = 0; i < 60 * 600 && sim.waveIndex < wave && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
    return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
  };

  test.each([
    ['the steam is out', 5, (s: Sim) => s.enemies.some((e) => steamed(e, s.tick))],
    ['the Old Man is on the road under the lamp', 10, (s: Sim) => lampLit(s) && s.enemies.some((e) => e.kind === 'boss' && e.c.form === 0 && e.dist > 3)],
  ] as const)('a run left while %s resumes from the wave boundary and plays out the same', (_name, wave, during) => {
    const a = stage('easy', 9);
    script(a, wave);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!during(a) && guard++ < 60 * 120) a.step();
    expect(guard).toBeLessThan(60 * 120);
    // Quitting now leaves the boundary snapshot: nobody on the road, no steam, no lamp, the wave to play again.
    const b = Sim.restore(snap, { world: alexandria, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect([lampLit(b), lampLevel(b)]).toEqual([false, 0]);
    expect(b.towers.map((tower) => [tower.def, tower.x, tower.z, tower.tier])).toEqual(a.towers.map((tower) => [tower.def, tower.x, tower.z, tower.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b, wave)).toBe(end(a, wave));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('alexandria', 'easy', 4), autoStart: false }, { world: alexandria, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: alexandria, recordEvents: false });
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
    expect(play(5).startsWith('victory')).toBe(true);
    expect(Number(whole.split(':')[3])).toBeGreaterThanOrEqual(1);
  }, 60_000);
});

describe('one full run', () => {
  test('a competent build wins it on Medium in about the length of a campaign stage, and the same seed plays the same', () => {
    const r = runStage(makeConfig('alexandria', 'medium', 2), competentBot(2));
    expect([r.won, r.timedOut]).toEqual([true, false]);
    expect(r.minutes).toBeGreaterThan(9);
    expect(r.minutes).toBeLessThan(14);
    expect(pinnedRun('alexandria', 5)).toBe(pinnedRun('alexandria', 5));
    expect(pinnedRun('alexandria', 5)).not.toBe(pinnedRun('alexandria', 6));
  }, 60_000);
});

describe('strings', () => {
  test('everything on the board has a name, in plain words, and what the words say is what the data says', () => {
    const keys = [
      'world.alexandria.name', 'world.alexandria.title', 'world.alexandria.blurb', 'world.alexandria.her', 'world.alexandria.path', 'world.alexandria.shrugsOff', 'world.alexandria.fears',
      'world.alexandria.event.name', 'world.alexandria.event.warn', 'world.alexandria.event.hit', 'world.alexandria.event.note', 'ui.stageEvent.lamp',
      ...[alexandria.miniBoss.id, alexandria.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.counter`]),
      ...ROLES.flatMap((r) => [`enemy.alexandria.${r}`, `enemyCodex.alexandria.${r}`]), ...alexandria.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      ...[...alexandria.miniBoss.abilities, ...alexandria.boss.abilities].flatMap((a) => [`ability.${a.type}.name`, `card.boss.ability.${a.type}`]),
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    const words = en as { egg: { alexandria: Record<string, unknown> } };
    expect(Object.keys(words.egg.alexandria).sort()).toEqual(alexandria.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(JSON.stringify(alexandriaStrings)).not.toMatch(/—|–/);
    const [vent] = alexandria.miniBoss.abilities, [shift, herd] = alexandria.boss.abilities;
    const steam = t(`boss.${alexandria.miniBoss.id}.ability`);
    for (const part of [`every ${vent!.every} s`, `within ${vent!.params.radius} tiles`, `for ${vent!.params.duration} s`, `${Math.round((1 - vent!.params.wardMul!) * 100)}% less harm`]) expect(steam).toContain(part);
    const old = t(`boss.${alexandria.boss.id}.ability`);
    for (const part of [`${shift!.atHp!.map((v) => `${Math.round(v * 100)}%`).join(' and ')}`, `${Math.round((shift!.params.lionSpeed! - 1) * 100)}% quicker`, `every ${herd!.every} s`]) expect(old).toContain(part);
    expect(herd!.params.count).toBe(3);
    const note = t('world.alexandria.event.note');
    for (const part of [`wave ${LAMP.fromWave}`, `${LAMP.warn} s into`, `${LAMP.sweep} s each way`, `${Math.round((LAMP.shown - 1) * 100)}% more harm`]) expect(note).toContain(part);
    expect(t('world.alexandria.blurb')).toContain(`${Math.round((LAMP.shown - 1) * 100)}% more harm`);
    expect(t('world.alexandria.fears')).toContain('Sun');
    expect(t('world.alexandria.shrugsOff')).toContain('Tide');
  });
});
