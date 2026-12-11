// The Hanging Gardens of Babylon (decision 56): an ancient wonder, a bonus stage built to a campaign world's standard.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDERS, isBonus, isWonder } from '../../src/data/bonus';
import { WATERING } from '../../src/data/bonus/babylon';
import { ROLE_ORDER } from '../../src/data/enemies';
import { isPractice, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, ROLES, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';
import { en } from '../../src/i18n/en';
import { babylonStrings } from '../../src/i18n/parts/babylon';
import { ABILITIES } from '../../src/sim/abilities';
import { isFord, theWatering, waterLevel, waterRunning } from '../../src/sim/events/babylon';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Enemy, StageConfig } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox } from './helpers';
import { pinnedRun } from './pins';

const babylon = BONUS_STAGES.babylon;
const map = new GameMap(babylon.map);
const route = map.groundRoutes[0]!;
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = WATERING.quiet + WATERING.warn + WATERING.run;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'babylon', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('babylon'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

/** Somebody who stands where they are put (or all but) and does not die. */
const still = (...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = 0.001;
    e.hp = e.maxHp = 1e9;
  }
};
/** Hold every ability but the one at `keep` (an index into the boss's list) off for good. */
const only = (e: Enemy, keep: number): void => {
  e.abilities.forEach((a, i) => {
    if (i !== keep) a.next = 1e9;
  });
};
const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
const at = (i: number): string => `${route.points[i]!.x},${route.points[i]!.z}`;

describe('the Hanging Gardens are a wonder, not a campaign world', () => {
  test('a bonus stage in the chapter of the ancient wonders, opened by Kanagawa, at tier 8 with knobs of its own', () => {
    expect(BONUS_IDS).toContain('babylon');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect([isBonus('babylon'), isWonder('babylon'), isPractice('babylon')]).toEqual([true, true, false]);
    expect(WONDERS).toContain('babylon');
    expect(Object.keys(WORLDS)).not.toContain('babylon');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    expect(stageWorld('babylon')).toBe(babylon);
    expect(BONUS_AFTER.babylon).toBe('kanagawa');
    expect(stageTier('babylon')).toBe(8);
    expect(stageBalance('babylon')).toBe(BONUS_BALANCE.babylon);
    expect(stage().worldIndex).toBe(8);
    expect(babylon.unlocks).toEqual([]);
  });

  test('ten waves, two bosses, three curiosities, a stage event, and every ability telegraphed', () => {
    expect(babylon.waves).toHaveLength(10);
    expect(babylon.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(babylon.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(babylon.eggs).toHaveLength(3);
    for (const egg of babylon.eggs) expect(egg.spots.length).toBeGreaterThanOrEqual(2);
    expect([babylon.miniBoss.id, babylon.boss.id]).toEqual(['gateBull', 'gateDragon']);
    for (const b of [babylon.miniBoss, babylon.boss])
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    expect([babylon.shrugsOff, babylon.fears, babylon.stageEvent]).toEqual(['sun', 'tide', 'theWatering']);
    expect(Object.keys(babylon.palette.colors)).toHaveLength(6);
  });
});

describe('the map', () => {
  test('24 by 15, one road one tile wide, two bridges, three levels to build on and Her on the highest', () => {
    const stats = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 15]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(stats.routes.procession).toBe(59);
    expect(route.length).toBe(route.points.length - 1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(2);
    expect(stats.relief).toBe(2);
    expect(stats.build).toBeGreaterThanOrEqual(100);
    expect(stats.build).toBeLessThanOrEqual(120);
    expect(stats.high).toBeGreaterThanOrEqual(12);
    expect(stats.high).toBeLessThanOrEqual(18);
    // The river banks, the lower terrace and the upper one; every high tile is on the garden's mound.
    const ground = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH');
    expect([...new Set(ground.map((t) => t.y))].sort()).toEqual([0.5, 1.5, 2.5]);
    for (const t of map.tiles.filter((o) => o.type === 'HIGH')) expect(t.y, `${t.x},${t.z}`).toBeGreaterThanOrEqual(1.5);
    expect([map.monument.x, map.monument.z, map.monument.y]).toEqual([5, 2, 2.5]);
    expect(Math.max(...map.tiles.map((t) => t.y))).toBe(map.monument.y);
    // A few plots a two-by-two tower can stand on, at one level.
    expect(map.tiles.filter((t) => map.buildable(t.x, t.z, 2)).length).toBeGreaterThanOrEqual(8);
  });

  test('nothing on the road is steeper than a stair, and both decks cross water half a unit up', () => {
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y), `${at(i)}`).toBeLessThanOrEqual(0.5);
    }
    expect(babylon.map.bridges!.map((b) => [b.from, b.to, b.style])).toEqual([[[16, 5], [12, 5], 'piers'], [[12, 9], [12, 11], 'plank']]);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.map((p) => [p.x, p.z, p.y, map.tile(p.x, p.z)!.type])).toEqual([[15, 5, 0.5, 'WATER'], [14, 5, 0.5, 'WATER'], [13, 5, 0.5, 'WATER'], [12, 10, 0.5, 'WATER']]);
    for (const p of decks) expect(map.buildable(p.x, p.z, 1) || map.floatable(p.x, p.z, 1)).toBe(false);
    // A walker on the river bridge is in reach of a tower on either bank: ranges are 2D.
    const sim = stage(), t = build(sim, 'archer', 16, 6), e = put(sim, 'soldier', 14);
    still(e);
    const hp = e.hp;
    run(sim, 2);
    expect(Math.hypot(e.x - t.cx, e.z - t.cz)).toBeLessThan(sim.towerRange(t));
    expect(e.hp).toBeLessThan(hp);
  });

  // The measure of tests/sim/roads.test.ts (decision 50), which holds campaign worlds only: restated here so that a
  // wonder is held to the same bar.
  test('the road is not a big S: fourteen corners, no straight over seven tiles, and it runs beside itself along the canal', () => {
    const corners = babylon.map.routes.procession!;
    expect(corners.length - 2).toBe(14);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBeLessThanOrEqual(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(59);
    // Every tile is walked once: the road never crosses itself on the level.
    const tiles = route.points.map((p) => [p.x, p.z] as const);
    expect(new Set(tiles.map(([x, z]) => `${x},${z}`)).size).toBe(tiles.length);
    // The longest run of tiles with a later stretch of the same road, twelve or more tiles on, within two tiles.
    const beside = tiles.map(([x, z], i) => tiles.some(([ox, oz], j) => j >= i + 12 && Math.max(Math.abs(x - ox), Math.abs(z - oz)) <= 2));
    let longest = 0, now = 0;
    for (const near of beside) longest = Math.max(longest, (now = near ? now + 1 : 0));
    expect(longest).toBeGreaterThanOrEqual(3);
    // That is the canal: the south bank's road, with the north bank's two tiles away and eighteen further on.
    expect([at(25), at(28), at(40), at(43)]).toEqual(['10,11', '7,11', '5,9', '8,9']);
    expect(beside.map((near, i) => (near ? i : -1)).filter((i) => i >= 0)).toEqual([25, 26, 27, 28]);
    // The two terraces' roads also lie two tiles apart, one above the other, though too close along the road to count.
    expect([at(49), at(52), at(55), at(58)]).toEqual(['6,5', '3,5', '2,3', '5,3']);
    for (const i of [55, 56, 57, 58]) expect(tiles.some(([x, z], j) => j >= 47 && j <= 53 && Math.max(Math.abs(x - tiles[i]![0]), Math.abs(z - tiles[i]![1])) <= 2), at(i)).toBe(true);
  });

  test('it is the place: the gate at the front, the way straight north from it, the river down the board, the canal, the terraces', () => {
    const find = (type: string) => babylon.map.scenery.filter((s) => s.type === type);
    // In at the gate, between its two towers, and six tiles straight up the processional way.
    expect(map.entrances.map((t) => [t.x, t.z])).toEqual([[20, 14]]);
    expect(find('gate').map((g) => [g.x, g.z])).toEqual([[19, 14]]);
    expect([at(0), at(6)]).toEqual(['20,14', '20,8']);
    expect(find('lionWall')).toHaveLength(1);
    // The river from the back rim to the front, three tiles wide, and the canal from its head to the river.
    for (let z = 0; z < map.depth; z++) for (const x of [13, 14, 15]) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
    for (let x = 4; x <= 12; x++) expect(map.tile(x, 10)!.type, `${x},10`).toBe('WATER');
    // The road walks both banks of the canal and round the palm grove at its head.
    expect(find('palmGrove').map((g) => [g.x, g.z])).toEqual([[5, 12]]);
    // The mound: the lower terrace an L round the upper one, each a whole unit above the last, in the back corner.
    expect([map.tile(8, 8)!.y, map.tile(8, 7)!.y, map.tile(8, 6)!.y, map.tile(2, 5)!.y, map.tile(2, 4)!.y, map.tile(2, 3)!.y]).toEqual([0.5, 1, 1.5, 1.5, 2, 2.5]);
    // The palace stands beside Her, a level down.
    const [palace] = find('palace');
    expect(map.tile(Math.round(palace!.x), Math.round(palace!.z))!.y).toBe(1.5);
    expect(palace!.x).toBeGreaterThan(map.monument.x);
  });

  test('the fords are road tiles on three levels, in the order the road meets them', () => {
    expect(WATERING.fords.map(([x, z]) => route.points.findIndex((p) => p.x === x && p.z === z))).toEqual([18, 39, 51, 57]);
    expect(WATERING.fords.map(([x, z]) => map.tile(x, z)!.y)).toEqual([0.5, 0.5, 1.5, 2.5]);
    for (const [x, z] of WATERING.fords) {
      expect(map.tile(x, z)!.type).toBe('PATH');
      expect(isFord(x, z)).toBe(true);
      expect(map.bridgeOver(x, z)).toBeUndefined();
    }
    expect(isFord(4.4, 8.6)).toBe(true);
    expect(isFord(5, 9)).toBe(false);
  });

  test('no tower, on land or afloat, can stand on a curiosity or between it and the camera', () => {
    for (const egg of babylon.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(under?.type, `${egg.id} above ${s.x},${s.z}`).toBe('SCENERY');
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo(under!.y + 0.02);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road and off build ground, only the boats are afloat, and a good few stand inside the board', () => {
    let interior = 0;
    for (const it of babylon.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || (it.type === 'boat' && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 1 && it.z <= 13 && it.x >= 2 && it.x <= 22) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(30);
    // The map-wide dressing is anchored on Her tile, so none of it claims water.
    for (const it of babylon.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    // A moored boat keeps its tile; the reeds in the shallows do not.
    const boats = babylon.map.scenery.filter((s) => s.type === 'boat');
    expect(boats).toHaveLength(3);
    for (const b of boats) expect(map.floatable(Math.round(b.x), Math.round(b.z), 1)).toBe(false);
    expect(map.floatable(14, 6, 1)).toBe(true);
  });

  test('flyers keep to ground that the road also crosses, so what guards the road guards the air', () => {
    const air = map.routeIndex(undefined, true), pos = { x: 0, y: 0, z: 0 };
    for (let d = 0; d <= map.routes[air]!.length; d += 0.5) {
      map.posAt(air, d, pos);
      expect(Math.min(...route.points.map((p) => Math.hypot(p.x - pos.x, p.z - pos.z))), `air at ${d}`).toBeLessThanOrEqual(3);
    }
  });
});

describe('The Watering (stage event)', () => {
  /** A walker standing on the canal's ford, one a tile short of it, a pigeon overhead and the bull on the terrace's ford. */
  const scene = () => {
    const sim = stage();
    const wader = put(sim, 'soldier', 39), dry = put(sim, 'soldier', 37.4), bull = put(sim, 'miniBoss', 51);
    // A pigeon hanging where the flyers' way crosses the lower terrace's ford.
    const air = sim.map.routeIndex(undefined, true), pos = { x: 0, y: 0, z: 0 };
    let over = 0;
    while (over < sim.map.routes[air]!.length && !isFord(sim.map.posAt(air, over, pos).x, pos.z)) over += 0.05;
    const pigeon = put(sim, 'flyer', over);
    still(wader, dry, bull, pigeon);
    for (const a of bull.abilities) a.next = 1e9;
    return { sim, wader, dry, bull, pigeon };
  };
  const soaked = (sim: Sim, e: Enemy): boolean => sim.tick < e.soakedUntil;

  test('called by hand: 4 s while the boards lift, then 12 s of water over the fords; whoever stands in one wades and is Soaked', () => {
    const { sim, wader, dry, bull } = scene();
    expect([at(39), at(51)]).toEqual(['4,9', '4,5']);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'theWatering');
    expect(warn).toHaveLength(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([WATERING.warn, 5, 2]);
    run(sim, WATERING.warn - 0.1);
    expect(waterRunning(sim)).toBe(false);
    expect(waterLevel(sim)).toBeGreaterThan(0.9);
    expect(soaked(sim, wader)).toBe(false);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
    run(sim, 0.2);
    expect(waterRunning(sim)).toBe(true);
    expect(waterLevel(sim)).toBe(1);
    const hit = fx(sim, 'stageEvent', 'theWatering');
    expect(hit).toHaveLength(1);
    expect(hit[0]!.v).toBe(WATERING.run);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001 * (1 - WATERING.wade));
    expect(soaked(sim, wader)).toBe(true);
    // A mini-boss wades like anybody else; a walker short of the ford is dry and unhindered.
    expect(sim.speedOf(bull)).toBeCloseTo(0.001 * (1 - WATERING.wade));
    expect(soaked(sim, bull)).toBe(true);
    expect([soaked(sim, dry), sim.speedOf(dry)]).toEqual([false, 0.001]);
    // One splash each, as they step in.
    expect(fx(sim, 'fx', 'fordSplash').map((e) => e.id).sort()).toEqual([wader.id, bull.id].sort());
    run(sim, WATERING.run);
    expect(waterRunning(sim)).toBe(false);
    expect(waterLevel(sim)).toBe(0);
    expect(sim.speedOf(wader)).toBeCloseTo(0.001);
  });

  test('Soaked lasts 5.6 s here, because the stage fears Tide, and lightning does half as much again while it does', () => {
    const { sim, wader, dry } = scene();
    const bolt = (e: Enemy): number => {
      const before = e.hp, dealt = sim.damage(e, 100, 'elemental', 'storm', null);
      e.hp = before;
      return dealt;
    };
    const plain = bolt(dry);
    expect(bolt(wader)).toBeCloseTo(plain);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WATERING.warn + 0.5);
    expect(bolt(wader)).toBeCloseTo(plain * 1.5);
    expect(bolt(dry)).toBeCloseTo(plain);
    // Carried off the ford, the walker stays wet for the rest of the soak and no longer.
    wader.dist = 41;
    sim.map.posAt(wader.route, wader.dist, wader);
    const left = (wader.soakedUntil - sim.tick) / 60;
    expect(left).toBeCloseTo(WATERING.soak * 1.4, 1);
    run(sim, left - 0.2);
    expect(bolt(wader)).toBeCloseTo(plain * 1.5);
    run(sim, 0.4);
    expect(bolt(wader)).toBeCloseTo(plain);
  });

  test('flyers stay dry, and so does anybody crossing a bridge', () => {
    const { sim, pigeon } = scene();
    const onDeck = put(sim, 'soldier', 15);
    still(onDeck);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WATERING.warn + 1);
    expect([pigeon.flying, isFord(pigeon.x, pigeon.z)]).toEqual([true, true]);
    expect(soaked(sim, pigeon)).toBe(false);
    expect(sim.speedOf(pigeon)).toBeCloseTo(0.001);
    expect(soaked(sim, onDeck)).toBe(false);
  });

  test('boards that are lifting are not lifted twice; water that is running runs a whole watering more', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theWatering')).toHaveLength(1);
    run(sim, 2 + 6);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, WATERING.run - 0.5);
    expect(waterRunning(sim)).toBe(true);
    run(sim, 1);
    expect(waterRunning(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    still(sim.spawnEnemy('soldier', 0, 30));
    run(sim, seconds - 0.1);
    return sim;
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'theWatering').length, fx(sim, 'stageEvent', 'theWatering').length];

  test('it keeps time with the wave: dry for 18 s, 4 s of warning, running for 12, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80))).toEqual([0, 0]);
    expect(count(wave(2, WATERING.quiet - 0.2))).toEqual([0, 0]);
    expect(count(wave(2, WATERING.quiet + 0.2))).toEqual([1, 0]);
    const open = wave(2, WATERING.quiet + WATERING.warn + 0.5);
    expect(count(open)).toEqual([1, 1]);
    expect(waterRunning(open)).toBe(true);
    expect(count(wave(4, TURN + WATERING.quiet + WATERING.warn + 0.5))).toEqual([2, 2]);
    expect(TURN).toBe(34);
    expect(WATERING.fromWave).toBe(2);
  });

  test('between waves the channels are dry, the same seed gives the same water, and no other island has any', () => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + WATERING.quiet + WATERING.warn + 2);
    expect(waterRunning(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(waterLevel(sim)).toBe(0);
    const play = (): string => {
      const s = stage('medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 5, 8);
      build(s, 'storm', 5, 4);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    theWatering.trigger(greece);
    expect(greece.events).toHaveLength(0);
    expect(greece.g.wateringFrom).toBeUndefined();
  });

  test('a run left while the water is running resumes from the wave boundary and plays out the same', () => {
    const script = (sim: Sim): void => {
      for (const [id, x, z] of [['archer', 5, 8], ['storm', 5, 4], ['arcane', 11, 7], ['frost', 9, 10], ['archer', 18, 7]] as const) build(sim, id, x, z, 2);
      sim.apply({ type: 'Dev', action: 'jumpWave', n: 3 });
      sim.lastSnapshot = sim.snapshot();
      sim.apply({ type: 'StartWave' });
    };
    const end = (sim: Sim): string => {
      for (let i = 0; i < 60 * 600 && sim.waveIndex < 3 && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
      return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
    };
    const a = stage('easy', 9);
    script(a);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!waterRunning(a) && guard++ < 60 * 60) a.step();
    expect(waterRunning(a)).toBe(true);
    const b = Sim.restore(snap, { world: babylon, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(waterLevel(b)).toBe(0);
    b.apply({ type: 'StartWave' });
    expect(end(b)).toBe(end(a));
  });
});

describe('The Gate Bull', () => {
  /** The bull on the canal's south bank at (10, 11), with Archers at 1.4, 3 and 4 tiles. */
  const scene = () => {
    const sim = stage();
    const bull = put(sim, 'miniBoss', 25);
    bull.baseSpeed = 0;
    bull.hp = bull.maxHp = 1e7;
    const towers = [build(sim, 'archer', 11, 12), build(sim, 'archer', 10, 8), build(sim, 'archer', 10, 7)];
    return { sim, bull, towers };
  };
  const toss = babylon.miniBoss.abilities[0]!;
  const stopped = (sim: Sim, t: { disabledUntil: number }): boolean => sim.tick < t.disabledUntil;

  test('glazed brick is Armour, he is slower than a soldier and past shoving, and everything he does works in the Training Ground', () => {
    expect([babylon.miniBoss.defence, babylon.miniBoss.speedMul, babylon.miniBoss.immuneKnockback]).toEqual(['armour', 0.9, true]);
    expect(practiceBoss('gateBull')!.missing).toEqual([]);
    expect(practiceBoss('gateDragon')!.missing).toEqual([]);
  });

  test('Toss every 11 s: after 1.5 s the nearest tower within 3 tiles stops for 4 s, and nothing else does', () => {
    expect([toss.type, toss.every, toss.telegraph, toss.params.range, toss.params.stun, toss.params.cancelable]).toEqual(['hornToss', 11, 1.5, 3, 4, 1]);
    const { sim, bull, towers } = scene();
    expect([bull.x, bull.z]).toEqual([10, 11]);
    run(sim, 11.1);
    expect(fx(sim, 'bossTelegraph', 'hornToss')).toHaveLength(1);
    expect(towers.map((t) => stopped(sim, t))).toEqual([false, false, false]);
    run(sim, 1.5);
    const hit = fx(sim, 'fx', 'hornToss');
    expect(hit).toHaveLength(1);
    expect([hit[0]!.id, hit[0]!.v, hit[0]!.x, hit[0]!.z, hit[0]!.x2, hit[0]!.z2]).toEqual([towers[0]!.id, 4, 10, 11, 11, 12]);
    expect(towers.map((t) => stopped(sim, t))).toEqual([true, false, false]);
    expect(towers[0]!.disabledKind).toBe('stun');
    run(sim, 3.8);
    expect(stopped(sim, towers[0]!)).toBe(true);
    run(sim, 0.4);
    expect(stopped(sim, towers[0]!)).toBe(false);
  });

  test('with nothing within three tiles he tosses the air', () => {
    const { sim, bull, towers } = scene();
    sim.apply({ type: 'Sell', id: towers[0]!.id });
    sim.apply({ type: 'Sell', id: towers[1]!.id });
    bull.abilities[0]!.next = sim.tick + 1;
    run(sim, toss.telegraph + 0.2);
    expect(fx(sim, 'fx', 'hornToss')).toHaveLength(0);
    expect(fx(sim, 'fx', 'hornMiss')).toHaveLength(1);
    expect(towers[2]!.disabledUntil).toBe(0);
    // Three tiles exactly is within reach.
    const edge = build(sim, 'archer', 10, 8);
    bull.abilities[0]!.next = sim.tick + 1;
    run(sim, toss.telegraph + 0.2);
    expect(fx(sim, 'fx', 'hornToss').map((e) => e.id)).toEqual([edge.id]);
  });

  test('frozen or stunned while his head is going down, he tosses nothing, and the next toss waits its turn', () => {
    const { sim, bull, towers } = scene();
    run(sim, 11.5);
    sim.stun(bull, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:hornToss')).toHaveLength(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'hornToss')).toHaveLength(0);
    expect(towers.every((t) => !stopped(sim, t))).toBe(true);
    run(sim, toss.every!);
    expect(fx(sim, 'fx', 'hornToss')).toHaveLength(1);
  });
});

describe('The Dragon of the Gate', () => {
  /** The dragon at (10, 11), with Archers at 1.4, 3 and 4 tiles and one, at 6.1, out of its reach. */
  const scene = () => {
    const sim = stage();
    const dragon = put(sim, 'boss', 25);
    dragon.baseSpeed = 0;
    dragon.hp = dragon.maxHp = 1e8;
    const towers = [build(sim, 'archer', 11, 12), build(sim, 'archer', 10, 8), build(sim, 'archer', 10, 7), build(sim, 'archer', 11, 5)];
    return { sim, dragon, towers };
  };
  const ability = (type: string) => babylon.boss.abilities.find((a) => a.type === type)!;
  const neck = ability('longNeck');

  test('scales are Armour, it walks at four fifths of a boss\'s pace, and no shove moves it', () => {
    expect([babylon.boss.defence, babylon.boss.speedMul, babylon.boss.immuneFrost, babylon.boss.immuneKnockback]).toEqual(['armour', 0.8, false, true]);
    const { sim, dragon } = scene();
    sim.knockback(dragon, 2);
    expect(dragon.dist).toBe(25);
  });

  test('the long neck every 13 s: the furthest tower within 5 tiles is marked as the neck draws back, then works at half speed for 6 s', () => {
    expect([neck.every, neck.telegraph, neck.params.range, neck.params.rate, neck.params.duration]).toEqual([13, 1.8, 5, 0.5, 6]);
    const { sim, dragon, towers } = scene();
    only(dragon, 0);
    const rate = towers.map((t) => sim.towerRate(t));
    run(sim, 13.1);
    expect(fx(sim, 'bossTelegraph', 'longNeck')).toHaveLength(1);
    // The mark is given at once, on the tower four tiles off: not the nearest, and not the one out of reach.
    const aim = fx(sim, 'fx', 'neckAim');
    expect(aim).toHaveLength(1);
    expect([aim[0]!.id, aim[0]!.v, aim[0]!.x2, aim[0]!.z2]).toEqual([towers[2]!.id, 1.8, 10, 7]);
    expect(towers.map((t, i) => sim.towerRate(t) / rate[i]!)).toEqual([1, 1, 1, 1]);
    run(sim, 1.8);
    const bite = fx(sim, 'fx', 'neckBite');
    expect(bite).toHaveLength(1);
    expect([bite[0]!.id, bite[0]!.v]).toEqual([towers[2]!.id, 6]);
    expect(towers.map((t, i) => sim.towerRate(t) / rate[i]!)).toEqual([1, 1, 0.5, 1]);
    run(sim, 5.8);
    expect(sim.towerRate(towers[2]!) / rate[2]!).toBe(0.5);
    run(sim, 0.4);
    expect(sim.towerRate(towers[2]!) / rate[2]!).toBe(1);
  });

  test('a tower sold in the meantime is missed, and so is one a rewind has put out of reach', () => {
    const { sim, dragon, towers } = scene();
    only(dragon, 0);
    dragon.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.apply({ type: 'Sell', id: towers[2]!.id });
    run(sim, neck.telegraph);
    expect(fx(sim, 'fx', 'neckBite')).toHaveLength(0);
    expect(fx(sim, 'fx', 'neckMiss')).toHaveLength(1);
    // The next one picks a tower in the palm grove, a little over four tiles off; rewound two tiles back up the
    // road, the dragon is six from it and bites the air.
    const grove = build(sim, 'archer', 6, 12);
    dragon.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    expect(fx(sim, 'fx', 'neckAim').map((e) => e.id)).toEqual([towers[2]!.id, grove.id]);
    sim.knockback(dragon, 2, true, true);
    expect([dragon.x, dragon.z]).toEqual([12, 11]);
    expect(Math.hypot(grove.cx - dragon.x, grove.cz - dragon.z)).toBeGreaterThan(neck.params.range!);
    run(sim, neck.telegraph);
    expect(fx(sim, 'fx', 'neckBite')).toHaveLength(0);
    expect(fx(sim, 'fx', 'neckMiss')).toHaveLength(2);
    expect(sim.towers.every((t) => !(sim.tick < (t.dreadUntil ?? 0)))).toBe(true);
  });

  test('the row steps down: at two thirds and at one third three Reed-shield Guards climb off the wall behind it, a step apart', () => {
    const s = ability('stepDown');
    expect([s.atHp, s.params.count, ROLE_ORDER[s.params.role!]]).toEqual([[0.66, 0.33], 3, 'shieldbearer']);
    const { sim, dragon } = scene();
    only(dragon, 1);
    const guards = (): Enemy[] => sim.enemies.filter((e) => !e.dead && e.kind === 'shieldbearer');
    dragon.hp = dragon.maxHp * 0.65;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'stepDown')).toHaveLength(1);
    expect(guards()).toHaveLength(0);
    run(sim, s.telegraph);
    expect(guards()).toHaveLength(3);
    const [first, second] = guards();
    expect(first!.dist).toBeLessThan(dragon.dist);
    expect(Math.round((first!.dist - second!.dist) * 10) / 10).toBe(0.8);
    expect(fx(sim, 'fx', 'steppedDown')).toHaveLength(3);
    dragon.hp = dragon.maxHp * 0.3;
    run(sim, s.telegraph + 0.2);
    expect(guards()).toHaveLength(6);
  });
});

describe('words', () => {
  test('everything on the board has a name, the cards have their lines, and nothing is said with an em dash', () => {
    const words = en as unknown as {
      world: { babylon: Record<string, unknown> };
      enemy: { babylon: Record<string, string> };
      egg: { babylon: Record<string, { name: string; note: string }> };
      boss: Record<string, Record<string, string>>;
      ability: Record<string, { name: string; warn: string }>;
      card: { boss: { ability: Record<string, string> } };
      ui: { stageEvent: Record<string, string> };
    };
    expect(Object.keys(words.world.babylon)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path', 'shrugsOff', 'fears']));
    expect(Object.keys(words.enemy.babylon).sort()).toEqual([...ROLES].sort());
    expect(Object.keys(words.egg.babylon).sort()).toEqual(babylon.eggs.map((g) => g.id.split('.')[1]).sort());
    for (const g of Object.values(words.egg.babylon)) expect(g.name && g.note).toBeTruthy();
    for (const b of [babylon.miniBoss, babylon.boss]) {
      expect(Object.keys(words.boss[b.id]!)).toEqual(expect.arrayContaining(['name', 'epithet', 'ability', 'counter']));
      for (const a of b.abilities) {
        expect(words.ability[a.type]!.name, a.type).toBeTruthy();
        expect(words.ability[a.type]!.warn, a.type).toBeTruthy();
        expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
      }
    }
    expect(words.ui.stageEvent.theWatering).toContain('fords');
    // What the strings say is what the data says.
    const note = (words.world.babylon.event as { note: string }).note;
    for (const n of [`${WATERING.run} s in every ${TURN}`, `${WATERING.warn} s of warning`, `${(1 - WATERING.wade) * 100}%`, `${WATERING.soak * 1.4} s`, 'four fords']) expect(note, n).toContain(n);
    expect(words.boss.gateBull!.ability).toContain('every 11 s');
    expect(words.boss.gateDragon!.ability).toContain('every 13 s');
    expect(JSON.stringify(babylonStrings)).not.toContain('—');
  });
});

describe('a whole stage', () => {
  test('the gardens are deterministic', () => {
    expect(pinnedRun('babylon', 5)).toBe(pinnedRun('babylon', 5));
    expect(pinnedRun('babylon', 5)).not.toBe(pinnedRun('babylon', 6));
  }, 60_000);

  test('a competent build wins on Easy and can win on Medium, both bosses fall, and nothing stalls', () => {
    const easy = runStage(makeConfig('babylon', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('babylon', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
    const won = medium.find((m) => m.won)!;
    expect(won.minutes).toBeGreaterThan(8);
    expect(won.minutes).toBeLessThan(15);
  }, 240_000);
});
