// The Mausoleum at Halicarnassus (DECISIONS 56): an ancient wonder, a bonus stage at a fixed tier with a hillside
// road, three masons' hoists, a lion that bounds from street to street and a chariot team with nobody driving.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDER_ORDER, WONDERS, isBonus, isWonder } from '../../src/data/bonus';
import { HOISTS } from '../../src/data/bonus/halicarnassus';
import { isPractice, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, ROLES, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';
import { t } from '../../src/i18n/en';
import { halicarnassusStrings } from '../../src/i18n/parts/halicarnassus';
import { ABILITIES } from '../../src/sim/abilities';
import { blockDown, hoistAtWork, landingDist, theHoists } from '../../src/sim/events/halicarnassus';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import { STAGE_EVENTS } from '../../src/sim/stageEvents';
import type { Enemy, SimEvent, StageConfig } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox } from './helpers';
import { pinnedRun } from './pins';
// The owner's bar for a road and its measure. Importing them brings that file's own tests along; they are quick.
import { BAR, roadShape } from './roads.test';

const world = BONUS_STAGES.halicarnassus;
const map = new GameMap(world.map);
const route = map.groundRoutes[0]!;
const at = (i: number): [number, number] => [route.points[i]!.x, route.points[i]!.z];
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = HOISTS.calm + HOISTS.warn + HOISTS.down;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'halicarnassus', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((tw) => tw.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('halicarnassus'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

/** A boss that has finished arriving, standing still at `dist` with every ability held off until it is asked for. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): Enemy {
  const e = put(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  e.baseSpeed = 0;
  e.hp = e.maxHp = 1e7;
  for (const a of e.abilities) a.next = 1e9;
  sim.map.posAt(e.route, e.dist, e);
  sim.drainEvents();
  return e;
}

/** Somebody who walks at a set pace and does not die. */
function walker(sim: Sim, kind: UnitKind, dist: number, speed: number): Enemy {
  const e = put(sim, kind, dist);
  e.baseSpeed = speed;
  e.hp = e.maxHp = 1e9;
  return e;
}

const named = (events: SimEvent[], type: string, s: string): SimEvent[] => events.filter((e) => e.type === type && e.s === s);

describe('the Mausoleum is a wonder: a bonus stage at a fixed tier, outside the campaign', () => {
  test('it is registered as a bonus stage, named in the chapter, and opens after Kanagawa', () => {
    expect(BONUS_IDS).toContain('halicarnassus');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(isBonus('halicarnassus')).toBe(true);
    expect(isPractice('halicarnassus')).toBe(false);
    expect(Object.keys(WORLDS)).not.toContain('halicarnassus');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    expect(WONDER_ORDER).toContain('halicarnassus');
    expect(WONDERS).toContain('halicarnassus');
    expect(isWonder('halicarnassus')).toBe(true);
    expect(BONUS_AFTER.halicarnassus).toBe('kanagawa');
    expect(stageWorld('halicarnassus')).toBe(world);
  });

  test("it scales as the seventh tier does (Mont-Saint-Michel's), with a row of its own", () => {
    expect(stageTier('halicarnassus')).toBe(7);
    expect(WORLD_IDS[7]).toBe('saintmichel');
    expect(stageBalance('halicarnassus')).toBe(BONUS_BALANCE.halicarnassus);
    expect(BONUS_BALANCE.halicarnassus.tier).toBe(7);
    expect(stage().worldIndex).toBe(7);
  });

  test('ten waves, two bosses, three curiosities, a stage event, and every ability telegraphed', () => {
    expect(world.waves).toHaveLength(10);
    expect(world.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(world.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(world.eggs).toHaveLength(3);
    for (const egg of world.eggs) expect(egg.spots.length).toBeGreaterThanOrEqual(2);
    for (const b of [world.miniBoss, world.boss])
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    expect([world.miniBoss.id, world.boss.id]).toEqual(['eavesLion', 'looseTeam']);
    expect([world.shrugsOff, world.fears]).toEqual(['sun', 'storm']);
    expect(world.stageEvent).toBe('theHoists');
    expect(STAGE_EVENTS.theHoists).toBe(theHoists);
    expect(world.unlocks).toEqual([]);
    expect(Object.keys(world.palette.colors)).toHaveLength(6);
  });

  test('everything on the hill has a name, in plain words, and the words say what the data does', () => {
    const keys = [
      'world.halicarnassus.name', 'world.halicarnassus.title', 'world.halicarnassus.blurb', 'world.halicarnassus.her', 'world.halicarnassus.path',
      'world.halicarnassus.shrugsOff', 'world.halicarnassus.fears', 'world.halicarnassus.event.name', 'world.halicarnassus.event.note', 'ui.stageEvent.theHoists',
      ...[world.miniBoss.id, world.boss.id].flatMap((b) => [`boss.${b}.name`, `boss.${b}.epithet`, `boss.${b}.ability`, `boss.${b}.counter`]),
      ...ROLES.flatMap((r) => [`enemy.halicarnassus.${r}`, `enemyCodex.halicarnassus.${r}`]),
      ...world.eggs.flatMap((e) => [`egg.${e.id}.name`, `egg.${e.id}.note`]),
      ...[...world.miniBoss.abilities, ...world.boss.abilities].flatMap((a) => [`ability.${a.type}.name`, `card.boss.ability.${a.type}`]),
    ];
    for (const k of keys) expect(t(k), k).not.toBe(k);
    expect(JSON.stringify(halicarnassusStrings)).not.toMatch(/—|–/);
    const [bound] = world.miniBoss.abilities, [bolt, dust] = world.boss.abilities;
    expect(t('boss.eavesLion.ability')).toContain(`every ${bound!.every} s`);
    expect(t('boss.eavesLion.ability')).toContain(`${bound!.params.most} tiles`);
    expect(t('boss.looseTeam.ability')).toContain(`every ${bolt!.every} s`);
    expect(t('boss.looseTeam.ability')).toContain(`${bolt!.params.duration} s`);
    expect(t('boss.looseTeam.ability')).toContain('70%');
    expect(t('boss.looseTeam.ability')).toContain('40%');
    expect(t('boss.looseTeam.ability')).toContain(`${dust!.params.rangeMul! * 100}%`);
    expect(t('world.halicarnassus.event.note')).toContain(`every ${TURN} s`);
    expect(t('world.halicarnassus.event.note')).toContain(`For ${HOISTS.down} s`);
    // Both walk the Training Ground with everything they do at home.
    expect(practiceBoss('eavesLion')!.missing).toEqual([]);
    expect(practiceBoss('looseTeam')!.missing).toEqual([]);
  });
});

describe('the map', () => {
  test('one road, one tile wide, one bridge, three units of relief, the size of a late stage', () => {
    const stats = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 15]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(1);
    expect(stats.relief).toBe(3);
    // 58 tiles of road (57 steps), and about a hundred tiles to build on.
    expect(route.points).toHaveLength(58);
    expect(route.length).toBe(57);
    expect(stats.build).toBeGreaterThanOrEqual(95);
    expect(stats.build).toBeLessThanOrEqual(112);
    expect(stats.high).toBeGreaterThanOrEqual(6);
    // Four levels to build on, a unit apart, and Her on the highest ground anybody stands on.
    const levels = new Set(map.tiles.filter((tl) => tl.type === 'BUILD' || tl.type === 'HIGH').map((tl) => tl.y));
    expect([...levels].sort()).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((tl) => tl.y)));
    expect([map.monument.x, map.monument.z]).toEqual([5, 2]);
    expect(at(0)).toEqual([22, 12]);
  });

  test('the road is not a big S: fourteen corners, no straight over seven tiles, and it runs back beside itself', () => {
    const shape = roadShape(world.map.routes.quay!);
    expect(shape.corners).toBe(14);
    expect(shape.corners).toBeGreaterThanOrEqual(BAR.corners);
    expect(shape.straight).toBeLessThanOrEqual(BAR.straight);
    expect(shape.length).toBe(58);
    // The quay and the lower town's street run side by side, a level apart: a hillside switchback.
    expect(shape.crossings).toBe(0);
    expect(shape.beside).toBeGreaterThanOrEqual(BAR.run);
  });

  test('it climbs the hill: quay, lower town, upper terrace, great terrace, by three stairs of half a unit a step', () => {
    const heights: number[] = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
      // Never down: every step is level or up.
      expect(b.y).toBeGreaterThanOrEqual(a.y);
      if (!heights.includes(b.y)) heights.push(b.y);
    }
    expect([route.points[0]!.y, ...heights.filter((h) => h !== route.points[0]!.y)]).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    // The three stairs: the harbour stair, the theatre stair and the propylon stair.
    for (const [x, z, y] of [[8, 10, 1], [20, 6, 2], [9, 4, 3]] as const) expect(map.tile(x, z)).toMatchObject({ type: 'PATH', y });
  });

  test('the ground only ever falls towards the camera: nothing in front of the road stands more than half a unit above it', () => {
    for (const [i, p] of route.points.entries()) {
      if (route.deck[i]) continue;
      for (const [dx, dz] of [[1, 0], [0, 1], [1, 1]] as const) {
        const front = map.tile(p.x + dx, p.z + dz);
        if (front && front.type !== 'VOID' && front.type !== 'MONUMENT') expect(front.y - p.y, `${p.x},${p.z} behind ${front.x},${front.z}`).toBeLessThanOrEqual(0.5);
      }
    }
    // And no terrace stands in front of build ground either.
    for (const tl of map.tiles.filter((b) => map.buildable(b.x, b.z, 1)))
      for (const [dx, dz] of [[1, 0], [0, 1], [1, 1]] as const) {
        const front = map.tile(tl.x + dx, tl.z + dz);
        if (front && front.type !== 'VOID') expect(front.y - tl.y, `${tl.x},${tl.z}`).toBeLessThanOrEqual(0.5);
      }
  });

  test('the harbour bridge: two deck tiles over the mouth of the inner harbour, and a walker on it is in reach', () => {
    expect(world.map.bridges).toEqual([{ from: [21, 12], to: [18, 12], style: 'harbour' }]);
    for (const [x, z] of [[20, 12], [19, 12]] as const) {
      expect(map.tile(x, z)!.type).toBe('WATER');
      expect(map.bridgeOver(x, z)).toBeTruthy();
      expect(map.buildable(x, z, 1)).toBe(false);
      expect(map.floatable(x, z, 1)).toBe(false);
    }
    const sim = stage(), tower = build(sim, 'archer', 18, 11), e = put(sim, 'soldier', 2);
    e.baseSpeed = 0;
    const hp = e.hp;
    run(sim, 2);
    expect(Math.hypot(e.x - tower.cx, e.z - tower.cz)).toBeLessThan(sim.towerRange(tower));
    expect(e.hp).toBeLessThan(hp);
  });

  test('it is the place: the bay in front, the palace on its point, the theatre in the slope, the wall on the ridge, the tomb above them all', () => {
    const find = (type: string) => world.map.scenery.filter((s) => s.type === type);
    // The bay along the front, with the quay road at its edge.
    for (let x = 5; x <= 20; x++) expect(map.tile(x, 13)!.type, `${x}`).toBe('WATER');
    expect(find('palace')).toHaveLength(1);
    expect(find('palace')[0]!.x).toBeLessThan(5);
    expect(find('palace')[0]!.z).toBeGreaterThan(10);
    // The theatre's pit lies between the street in front of it and the street behind, a level apart.
    expect(find('theatre')).toHaveLength(1);
    for (let x = 15; x <= 19; x++) for (let z = 5; z <= 7; z++) expect(map.tile(x, z), `${x},${z}`).toMatchObject({ type: 'SCENERY', y: 1.5 });
    expect([map.tile(17, 8)!.type, map.tile(17, 8)!.y, map.tile(17, 4)!.type, map.tile(17, 4)!.y]).toEqual(['PATH', 1.5, 'PATH', 2.5]);
    // The wall keeps to the back rim, where it hides nothing, and nothing stands as high as the great terrace.
    expect(find('wall')[0]!.z).toBe(0);
    for (const tw of find('wallTower')) expect(tw.z).toBeLessThan(1);
    expect(map.tiles.filter((tl) => tl.y === 3.5).every((tl) => tl.x <= 9 && tl.z <= 3)).toBe(true);
    // A hoist stands on scenery behind each landing, and each landing is a tile of the road.
    expect(find('hoist').map((h) => [h.x, h.z])).toEqual(expect.arrayContaining(HOISTS.stands.map((s) => [...s])));
    for (const [i, [x, z]] of HOISTS.landings.entries()) {
      const [sx, sz] = HOISTS.stands[i]!;
      expect(map.tile(x, z)!.type).toBe('PATH');
      expect(map.tile(sx, sz)!.type).toBe('SCENERY');
      expect([x - sx, z - sz]).toEqual([0, 1]);
    }
  });

  test('props stand on scenery or water, and a good few stand inside the town', () => {
    for (const it of world.map.scenery) {
      const under = map.tile(Math.round(it.x), Math.round(it.z));
      expect(!under || ['SCENERY', 'WATER', 'VOID'].includes(under.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
    }
    const inside = world.map.scenery.filter((it) => it.x >= 3 && it.x <= 20 && it.z >= 3 && it.z <= 11);
    expect(inside.length).toBeGreaterThanOrEqual(10);
    // The galley keeps her three tiles of water to herself.
    for (const x of [13, 14, 15]) expect(map.floatable(x, 13, 1), `${x}`).toBe(false);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    // The camera looks down the diagonal, so a tower `k` tiles in front (at +k, +k) covers whatever stands between
    // `k` below its foot and its own height less `k` above it. Taller than any tower gets.
    const TOWER = 2.6;
    for (const egg of world.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(under && (under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1))), `${egg.id} above ${s.x},${s.z}`).toBeTruthy();
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeGreaterThan(under!.y);
        for (const k of [1, 2, 3]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k), front = map.tile(x, z);
          if (!front || !(map.buildable(x, z, 1) || map.floatable(x, z, 1))) continue;
          expect(s.y, `${egg.id} behind a tower on ${x},${z}`).toBeGreaterThan(front.y + TOWER - k);
        }
      }
  });

  test('flyers keep to ground that the road also crosses, so what guards the road guards the air', () => {
    const air = map.routeIndex(undefined, true), p = { x: 0, y: 0, z: 0 };
    for (let d = 0; d <= map.routes[air]!.length; d += 0.5) {
      map.posAt(air, d, p);
      expect(Math.min(...route.points.map((q) => Math.hypot(q.x - p.x, q.z - p.z))), `air at ${d}`).toBeLessThanOrEqual(3);
    }
  });
});

describe('The Lion of the Eaves: the bound', () => {
  const a = world.miniBoss.abilities[0]!;
  const bound = (sim: Sim, e: Enemy): void => {
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, a.telegraph + 0.1);
  };

  test('what the data says: unarmoured, unshovable, every 10 s after a second and a half, half a second in the air', () => {
    expect([world.miniBoss.defence, world.miniBoss.immuneKnockback]).toEqual(['none', true]);
    expect([a.type, a.every, a.telegraph, a.params.air, a.params.hop, a.params.most, a.params.reach, a.params.keep]).toEqual(['terraceBound', 10, 1.5, 0.5, 2, 20, 2.4, 6]);
    expect([a.params.halt, a.params.cancelable]).toEqual([1, 1]);
  });

  test('on a plain stretch it clears two tiles: telegraphed, in the air along an arc, hittable all the way', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 30);
    expect(at(30)).toEqual([18, 8]);
    // The street here has the theatre behind it and nothing above within reach but its own next corner.
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(named(sim.drainEvents(), 'bossTelegraph', 'terraceBound').map((v) => v.v)).toEqual([a.telegraph]);
    expect(e.dist).toBe(30);
    run(sim, a.telegraph);
    const up = named(sim.drainEvents(), 'fx', 'boundUp');
    expect(up).toHaveLength(1);
    // It goes for the furthest road within reach: the foot of the theatre stair, three tiles on, round the corner.
    expect([up[0]!.x, up[0]!.z, up[0]!.x2, up[0]!.z2, up[0]!.v]).toEqual([18, 8, 20, 7, a.params.air]);
    expect(e.dist).toBe(33);
    // In the air: off the ground, between the two, and no safer than on it.
    run(sim, a.params.air! / 2 - 0.1);
    expect(e.y).toBeGreaterThan(route.points[30]!.y + 0.5);
    expect(e.x).toBeGreaterThan(18);
    expect(e.x).toBeLessThan(20);
    const hp = e.hp;
    sim.damage(e, 500, 'physical', undefined, null);
    expect(hp - e.hp).toBe(500);
    // A shove in mid-air moves nothing.
    sim.knockback(e, 3, false, true);
    run(sim, a.params.air! / 2 + 0.15);
    expect(named(sim.drainEvents(), 'fx', 'boundDown')).toHaveLength(1);
    expect([e.dist, e.x, e.y, e.z]).toEqual([33, 20, route.points[33]!.y, 7]);
  });

  test('with no road in reach but the one it is on, it hops two tiles and no more', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 37);
    expect(at(37)).toEqual([19, 4]);
    bound(sim, e);
    expect(e.dist).toBe(37 + a.params.hop!);
  });

  test('where the road doubles back above it, it goes up the wall: from the quay to the lower town, and from there to the terrace', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 11);
    expect([at(11), route.points[11]!.y]).toEqual([[12, 11], 0.5]);
    bound(sim, e);
    expect([e.dist, at(24), route.points[24]!.y]).toEqual([24, [13, 9], 1.5]);
    run(sim, 1);
    expect([e.x, e.z, e.y]).toEqual([13, 9, 1.5]);
    // And again from the street in front of the theatre: twenty tiles of road in one bound, the most it may take.
    e.dist = 25;
    sim.map.posAt(e.route, 25, e);
    expect(at(25)).toEqual([13, 8]);
    bound(sim, e);
    expect([e.dist, at(45), route.points[45]!.y]).toEqual([45, [13, 6], 2.5]);
    expect(45 - 25).toBe(a.params.most);
  });

  test('wherever it stands, it never bounds downhill, never more than twenty tiles of road, and never lands near Her', () => {
    for (let d = 0; d < route.length; d++) {
      const sim = stage(), e = arrive(sim, 'miniBoss', d);
      bound(sim, e);
      run(sim, a.params.air! + 0.1);
      expect(e.dist, `from ${d}`).toBeGreaterThanOrEqual(d);
      expect(e.dist - d, `from ${d}`).toBeLessThanOrEqual(a.params.most!);
      expect(e.dist, `from ${d}`).toBeLessThanOrEqual(Math.max(d, route.length - a.params.keep!));
      expect(route.points[e.dist]!.y, `from ${d}`).toBeGreaterThanOrEqual(route.points[d]!.y);
      expect(sim.lives).toBe(sim.maxLives);
    }
  }, 30_000);

  test('a stun while it crouches keeps it on the ground, and the next bound waits its turn', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 11);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(named(sim.drainEvents(), 'bossAbility', 'cancel:terraceBound')).toHaveLength(1);
    run(sim, a.telegraph + 1);
    expect(named(sim.drainEvents(), 'fx', 'boundUp')).toHaveLength(0);
    expect(e.dist).toBe(11);
    run(sim, a.every!);
    expect(named(sim.drainEvents(), 'fx', 'boundUp')).toHaveLength(1);
    expect(e.dist).toBe(24);
  });

  test('nothing shoves it back down the hill, though a rewind still takes it back where it was', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 11);
    sim.knockback(e, 3);
    expect(e.dist).toBe(11);
    e.baseSpeed = 1;
    run(sim, 2);
    const ahead = e.dist;
    expect(ahead).toBeGreaterThan(11);
    sim.rewindTo(e, 2);
    expect(e.dist).toBeLessThan(ahead);
  });
});

describe('The Loose Team', () => {
  const [bolt, dust] = world.boss.abilities as [(typeof world.boss.abilities)[number], (typeof world.boss.abilities)[number]];

  test('armoured and past all shoving', () => {
    expect([world.boss.defence, world.boss.immuneKnockback, world.boss.speedMul]).toEqual(['armour', true, 0.8]);
    const sim = stage(), e = arrive(sim, 'boss', 20);
    sim.knockback(e, 3);
    expect(e.dist).toBe(20);
    const hp = e.hp;
    sim.damage(e, 1000, 'physical', undefined, null);
    expect(hp - e.hp).toBe(500);
  });

  test('Bolt every 14 s: they rear for a second and a half, then run for 2.5 s at 2.4 times their pace, past every slow', () => {
    expect([bolt.type, bolt.every, bolt.telegraph, bolt.params.duration, bolt.params.speedMul, bolt.params.cancelable]).toEqual(['teamBolt', 14, 1.5, 2.5, 2.4, 1]);
    const sim = stage(), e = arrive(sim, 'boss', 20);
    e.baseSpeed = 0.5;
    sim.applySlow(e, 'test', 0.4, 60);
    expect(sim.speedOf(e)).toBeCloseTo(0.3);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(named(sim.drainEvents(), 'bossTelegraph', 'teamBolt')).toHaveLength(1);
    // They stand while they rear.
    const here = e.dist;
    run(sim, bolt.telegraph - 0.2);
    expect(e.dist).toBe(here);
    run(sim, 0.3);
    expect(named(sim.drainEvents(), 'fx', 'teamBolt').map((v) => v.v)).toEqual([bolt.params.duration]);
    expect(sim.speedOf(e)).toBeCloseTo(0.5 * bolt.params.speedMul!);
    const from = e.dist;
    run(sim, bolt.params.duration! - 0.2);
    expect(e.dist - from).toBeGreaterThan(0.5 * bolt.params.speedMul! * (bolt.params.duration! - 0.4));
    // And then they are a slowed team again.
    run(sim, 0.4);
    expect(sim.speedOf(e)).toBeCloseTo(0.3);
  });

  test('frozen or stunned while they rear, they settle', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20);
    e.baseSpeed = 0.5;
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.6);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(named(sim.drainEvents(), 'bossAbility', 'cancel:teamBolt')).toHaveLength(1);
    run(sim, bolt.telegraph + 0.5);
    expect(named(sim.drainEvents(), 'fx', 'teamBolt')).toHaveLength(0);
    expect(sim.speedOf(e)).toBeCloseTo(0.5);
  });

  test('Marble dust at 70% and at 40%: towers within 3 tiles see 60% as far for 5 s, and the rest are left alone', () => {
    expect([dust.type, dust.atHp, dust.telegraph, dust.params.radius, dust.params.duration, dust.params.rangeMul]).toEqual(['marbleDust', [0.7, 0.4], 1.2, 3, 5, 0.6]);
    const sim = stage(), e = arrive(sim, 'boss', 22);
    expect(at(22)).toEqual([11, 9]);
    const near = build(sim, 'archer', 10, 10), edge = build(sim, 'archer', 9, 7), far = build(sim, 'archer', 16, 9);
    expect(Math.hypot(edge.cx - 11, edge.cz - 9)).toBeLessThanOrEqual(dust.params.radius!);
    const full = [near, edge, far].map((tw) => sim.towerRange(tw));
    e.hp = e.maxHp * 0.69;
    run(sim, 0.1);
    expect(named(sim.drainEvents(), 'bossTelegraph', 'marbleDust')).toHaveLength(1);
    expect(sim.towerRange(near)).toBe(full[0]);
    run(sim, dust.telegraph);
    const events = sim.drainEvents();
    expect(named(events, 'fx', 'marbleDust').map((v) => [v.v, v.x, v.z, v.x2])).toEqual([[2, 11, 9, dust.params.radius]]);
    expect(named(events, 'fx', 'dusted').map((v) => v.id).sort()).toEqual([near.id, edge.id].sort());
    expect([near, edge, far].map((tw, i) => Math.round((sim.towerRange(tw) / full[i]!) * 100) / 100)).toEqual([0.6, 0.6, 1]);
    expect(sim.zones.filter((z) => z.kind === 'marbleDust')).toHaveLength(1);
    // It settles.
    run(sim, dust.params.duration! + 0.2);
    expect([near, edge, far].map((tw) => sim.towerRange(tw))).toEqual(full);
    expect(sim.zones.filter((z) => z.kind === 'marbleDust')).toHaveLength(0);
    // Once more at 40%, and not again after that.
    e.hp = e.maxHp * 0.39;
    run(sim, dust.telegraph + 0.2);
    expect(named(sim.drainEvents(), 'fx', 'marbleDust')).toHaveLength(1);
    e.hp = e.maxHp * 0.1;
    run(sim, dust.telegraph + dust.params.duration! + 1);
    expect(named(sim.drainEvents(), 'fx', 'marbleDust')).toHaveLength(0);
  });
});

describe("The Masons' Hoists (stage event)", () => {
  test('three landings on the road, in the order the marble climbs: the quay, the yard, the great terrace', () => {
    const sim = stage();
    expect([0, 1, 2].map((i) => landingDist(sim, i))).toEqual([9, 22, 55]);
    expect([at(9), at(22), at(55)]).toEqual(HOISTS.landings.map((l) => [...l]));
    expect([HOISTS.fromWave, HOISTS.calm, HOISTS.warn, HOISTS.down]).toEqual([2, 18, 4, 4]);
    expect(hoistAtWork(sim)).toBeNull();
    expect(blockDown(sim)).toBe(-1);
  });

  test('called by hand: 4 s of warning at the landing, then 4 s on the road, when nobody on foot gets past', () => {
    const sim = stage();
    sim.phase = 'wave';
    theHoists.trigger(sim);
    expect(named(sim.drainEvents(), 'stageEventWarn', 'theHoists').map((e) => [e.id, e.v, e.x, e.z])).toEqual([[0, HOISTS.warn, 14, 11]]);
    // While it comes down the road is still open.
    const early = walker(sim, 'soldier', 8, 0.25);
    run(sim, HOISTS.warn - 0.5);
    expect(blockDown(sim)).toBe(-1);
    expect(hoistAtWork(sim)!.hoist).toBe(0);
    expect(hoistAtWork(sim)!.level).toBeGreaterThan(0.8);
    expect(early.dist).toBeCloseTo(8 + 0.25 * (HOISTS.warn - 0.5), 1);
    run(sim, 0.6);
    expect(named(sim.drainEvents(), 'stageEvent', 'theHoists').map((e) => [e.id, e.v, e.x, e.z])).toEqual([[0, HOISTS.down, 14, 11]]);
    expect(blockDown(sim)).toBe(0);
    expect(hoistAtWork(sim)).toEqual({ hoist: 0, level: 1 });
    // The one who was nearly there is past it and walks on. Those who come up behind it wait, bunched; a flyer
    // goes over the top; a boss shoulders past at half its pace.
    const behind = walker(sim, 'soldier', 7, 0.5), close = walker(sim, 'runner', 8.2, 0.5), flyer = walker(sim, 'flyer', 2, 0.5);
    const boss = put(sim, 'miniBoss', 8);
    run(sim, 1.6);
    boss.baseSpeed = 0.4;
    for (const a of boss.abilities) a.next = 1e9;
    const passed = early.dist;
    expect(passed).toBeGreaterThan(9 - HOISTS.clear);
    run(sim, 2);
    expect(early.dist).toBeCloseTo(passed + 0.5, 1);
    expect(behind.dist).toBeGreaterThanOrEqual(9 - HOISTS.wait);
    expect(behind.dist).toBeLessThan(9 - HOISTS.wait + 0.05);
    expect(close.dist).toBeCloseTo(8.2, 1);
    expect(sim.speedOf(behind)).toBe(0);
    expect(sim.speedOf(close)).toBe(0);
    expect(flyer.dist).toBeCloseTo(2 + 0.5 * 3.6, 1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.4 * (1 - HOISTS.shoulder));
    // It lifts, and they all come on together.
    run(sim, HOISTS.down - 3.6 + 0.2);
    expect(blockDown(sim)).toBe(-1);
    expect(named(sim.drainEvents(), 'fx', 'hoistUp').map((e) => [e.x, e.z])).toEqual([[14, 11]]);
    expect(sim.speedOf(behind)).toBe(0.5);
    expect(sim.speedOf(close)).toBe(0.5);
    run(sim, 2);
    expect(close.dist).toBeGreaterThan(9);
    expect(hoistAtWork(sim)).toBeNull();
  });

  test('one that is at work is not called twice, and one called out of turn goes to work ahead of the march', () => {
    const sim = stage();
    // Somebody standing at the landing keeps the wave going, and with it the field the call is written on.
    walker(sim, 'soldier', 0.5, 0);
    theHoists.trigger(sim);
    run(sim, 1);
    theHoists.trigger(sim);
    run(sim, HOISTS.warn);
    theHoists.trigger(sim);
    expect(named(sim.drainEvents(), 'stageEventWarn', 'theHoists')).toHaveLength(1);
    run(sim, HOISTS.down + 2);
    expect(hoistAtWork(sim)).toBeNull();
    // With the march past the quay, it is the yard's hoist that answers; past the yard, the great terrace's.
    walker(sim, 'soldier', 12, 0);
    theHoists.trigger(sim);
    expect(named(sim.drainEvents(), 'stageEventWarn', 'theHoists').map((e) => [e.id, e.x, e.z])).toEqual([[1, 11, 9]]);
    run(sim, HOISTS.warn + HOISTS.down + 2);
    walker(sim, 'soldier', 30, 0);
    theHoists.trigger(sim);
    expect(named(sim.drainEvents(), 'stageEventWarn', 'theHoists').map((e) => [e.id, e.x, e.z])).toEqual([[2, 7, 2]]);
  });

  test('it keeps time with the wave: still for 18 s, 4 s coming down, 4 s on the road, each hoist in turn, and never in wave 1', () => {
    const first = stage();
    first.apply({ type: 'StartWave' });
    run(first, COUNTDOWN + 60);
    expect(first.events.filter((e) => e.type === 'stageEventWarn' || e.type === 'stageEvent')).toHaveLength(0);
    const sim = stage();
    sim.invulnerable = true;
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 1);
    // Somebody who never arrives, so that the wave lasts as long as the test needs.
    walker(sim, 'soldier', 0.5, 0);
    run(sim, HOISTS.calm - 1.5);
    expect(named(sim.events, 'stageEventWarn', 'theHoists')).toHaveLength(0);
    run(sim, 1);
    expect(named(sim.events, 'stageEventWarn', 'theHoists')).toHaveLength(1);
    expect(named(sim.events, 'stageEvent', 'theHoists')).toHaveLength(0);
    run(sim, HOISTS.warn);
    expect(named(sim.events, 'stageEvent', 'theHoists')).toHaveLength(1);
    expect(blockDown(sim)).toBeGreaterThanOrEqual(0);
    run(sim, HOISTS.down);
    expect(blockDown(sim)).toBe(-1);
    // Three turns in all: every hoist once, a different one each time.
    run(sim, 2 * TURN);
    expect(named(sim.events, 'stageEvent', 'theHoists').map((e) => e.id).sort()).toEqual([0, 1, 2]);
    const order = named(sim.events, 'stageEventWarn', 'theHoists').map((e) => e.id);
    expect(order.slice(0, 3)).toEqual([order[0]!, (order[0]! + 1) % 3, (order[0]! + 2) % 3]);
  });

  test('between waves every block hangs still, the same seed gives the same hoists, and no other island has them', () => {
    const play = (): string => {
      const sim = stage('medium', 5);
      sim.apply({ type: 'Dev', action: 'jumpWave', n: 3 });
      build(sim, 'archer', 12, 10);
      build(sim, 'storm', 14, 9);
      sim.apply({ type: 'StartWave' });
      run(sim, 80);
      return sim.hash();
    };
    expect(play()).toBe(play());
    const idle = stage();
    run(idle, 30);
    expect(hoistAtWork(idle)).toBeNull();
    const greece = sandbox('greece');
    greece.phase = 'wave';
    theHoists.trigger(greece);
    expect(greece.events).toHaveLength(0);
    expect(greece.g.hoistFrom).toBeUndefined();
    expect(hoistAtWork(greece)).toBeNull();
  });
});

describe('saving', () => {
  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('halicarnassus', 'easy', 4), autoStart: false }, { world, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world, recordEvents: false });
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
  }, 120_000);

  test('a run left with a block on the road and the lion in the air resumes from the wave boundary and plays out the same', () => {
    const script = (sim: Sim): void => {
      for (const [id, x, z] of [['archer', 12, 10], ['archer', 9, 10], ['arcane', 14, 9], ['frost', 10, 10], ['storm', 16, 9]] as const) build(sim, id, x, z, 2);
      sim.apply({ type: 'Dev', action: 'jumpWave', n: 5 });
      sim.lastSnapshot = sim.snapshot();
      sim.apply({ type: 'StartWave' });
    };
    const end = (sim: Sim): string => {
      for (let i = 0; i < 60 * 600 && sim.waveIndex < 5 && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
      return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
    };
    const a = stage('easy', 9);
    script(a);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (blockDown(a) < 0 && guard++ < 60 * 120) a.step();
    expect(guard).toBeLessThan(60 * 120);
    const b = Sim.restore(snap, { world, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(hoistAtWork(b)).toBeNull();
    expect(b.towers.map((tw) => [tw.def, tw.x, tw.z, tw.tier])).toEqual(a.towers.map((tw) => [tw.def, tw.x, tw.z, tw.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b)).toBe(end(a));
  }, 60_000);
});

describe('a whole stage', () => {
  test('it is deterministic, a competent build wins on Easy and can win on Medium, and nothing stalls', () => {
    expect(pinnedRun('halicarnassus', 5)).toBe(pinnedRun('halicarnassus', 5));
    expect(pinnedRun('halicarnassus', 5)).not.toBe(pinnedRun('halicarnassus', 6));
    const easy = runStage(makeConfig('halicarnassus', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    expect(easy.minutes).toBeGreaterThan(8);
    expect(easy.minutes).toBeLessThan(16);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('halicarnassus', 'medium', seed), competentBot(seed)));
    expect(medium.filter((m) => m.won).length).toBeGreaterThanOrEqual(3);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
