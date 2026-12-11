// The Statue of Zeus at Olympia (DECISIONS 56): one of the ancient wonders, a bonus stage at tier 8 built to a
// campaign world's standard. The map, the race, the Runner in Armour, the Horse-Frightener, and a whole stage.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, WONDERS, isBonus, isWonder } from '../../src/data/bonus';
import { RACE } from '../../src/data/bonus/olympia';
import { ROLE_ORDER } from '../../src/data/enemies';
import { isPractice, stageWorld } from '../../src/data/practice';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, PRACTICE_IDS, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLDS, world } from '../../src/data/worlds';
import { en } from '../../src/i18n/en';
import { ABILITIES } from '../../src/sim/abilities';
import { shies } from '../../src/sim/abilities/olympia';
import { onTrack, raceLevel, raceOn, theRace } from '../../src/sim/events/olympia';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Enemy, StageConfig } from '../../src/sim/types';
import { abilityLine } from '../../src/ui/bossFacts';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run } from './helpers';
import { pinnedRun } from './pins';
import { BAR, roadShape } from './roads.test';

const olympia = BONUS_STAGES.olympia;
const map = new GameMap(olympia.map);
const route = map.groundRoutes[0]!;
const at = (i: number): string => `${route.points[i]!.x},${route.points[i]!.z}`;
const find = (type: string) => olympia.map.scenery.filter((s) => s.type === type);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = RACE.calm + RACE.warn + RACE.run;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'olympia', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('olympia'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

/** A boss that has finished arriving, standing at `dist` with every ability but `keep` held off for good. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number, keep = -1): Enemy {
  const e = put(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  sim.map.posAt(e.route, e.dist, e);
  e.abilities.forEach((a, i) => {
    a.next = i === keep ? sim.tick + 1 : 1e9;
  });
  return e;
}

/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};
const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);

describe('Olympia is a wonder: a bonus stage, beside the campaign and not in it', () => {
  test('one of the chapter, opening after Kanagawa, at tier 8 with a row of its own', () => {
    expect(BONUS_IDS).toContain('olympia');
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(WONDERS).toContain('olympia');
    expect(isWonder('olympia')).toBe(true);
    expect(isBonus('olympia')).toBe(true);
    expect(isPractice('olympia')).toBe(false);
    expect(Object.keys(WORLDS)).not.toContain('olympia');
    expect(() => world('olympia' as never)).toThrow();
    expect(stageWorld('olympia')).toBe(olympia);
    expect(BONUS_AFTER.olympia).toBe('kanagawa');
    for (const id of [...WORLD_IDS, ...PRACTICE_IDS]) expect(isWonder(id)).toBe(false);
    // Venice's tier: the fixed place decision 56 gives it, whatever the campaign grows to.
    expect(stageTier('olympia')).toBe(8);
    expect(WORLD_IDS[8]).toBe('venice');
    expect(stageBalance('olympia')).toBe(BONUS_BALANCE.olympia);
    expect(stage().worldIndex).toBe(8);
    expect(olympia.unlocks).toEqual([]);
  });

  test('ten waves, two bosses, three curiosities, every ability telegraphed, and the race as its stage event', () => {
    expect(olympia.waves).toHaveLength(10);
    expect(olympia.waves[4]!.groups.some((g) => g.unit === 'miniBoss')).toBe(true);
    expect(olympia.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(olympia.eggs).toHaveLength(3);
    for (const egg of olympia.eggs) expect(egg.spots.length).toBeGreaterThanOrEqual(2);
    for (const b of [olympia.miniBoss, olympia.boss])
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    expect([olympia.miniBoss.id, olympia.boss.id]).toEqual(['armouredRunner', 'horseFrightener']);
    // No other stage has a boss of either name.
    for (const w of [...Object.values(WORLDS), ...BONUS_LIST.filter((b) => b.id !== 'olympia')])
      for (const b of [w.miniBoss, w.boss]) expect(['armouredRunner', 'horseFrightener']).not.toContain(b.id);
    expect([olympia.shrugsOff, olympia.fears]).toEqual(['sun', 'storm']);
    expect(olympia.stageEvent).toBe('theRace');
    expect(Object.keys(olympia.palette.colors)).toHaveLength(6);
  });
});

describe('the map', () => {
  test('one road, one tile wide, one footbridge, three levels to build on, and Her on the highest ground anybody stands on', () => {
    const stats = mapStats(map);
    expect([map.width, map.depth]).toEqual([24, 15]);
    expect(map.groundRoutes).toHaveLength(1);
    expect(stats.routes.games).toBe(65);
    expect(route.length).toBe(route.points.length - 1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(1);
    expect(stats.relief).toBeLessThanOrEqual(3);
    expect(stats.build).toBeGreaterThanOrEqual(90);
    expect(stats.build).toBeLessThanOrEqual(105);
    expect(stats.high).toBeGreaterThanOrEqual(6);
    // The river meadow and the stadium, the grove and the north bank, the terrace of the treasuries.
    const levels = new Set(map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').map((t) => t.y));
    expect([...levels].sort()).toEqual([0.5, 1, 1.5]);
    expect([map.monument.x, map.monument.z, map.monument.y]).toEqual([3, 4, 2]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.filter((t) => t.type !== 'SCENERY').map((t) => t.y)));
    // Nothing on the road is steeper than a stair, and the last three tiles are the temple steps.
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
    }
    expect(route.points.slice(-4).map((p) => p.y)).toEqual([1, 1, 1.5, 2]);
  });

  test('the road is not a big S: thirteen turns, a full lap of the track across its own way in, and legs that run beside each other', () => {
    const corners = olympia.map.routes.games!;
    const shape = roadShape(corners);
    expect(shape.corners).toBe(13);
    expect(shape.corners).toBeGreaterThanOrEqual(BAR.corners);
    // It goes back and forth in lines on purpose (the two straights, the two sides of the grove), so the long bar applies.
    expect(shape.beside).toBeGreaterThanOrEqual(BAR.lines);
    expect(shape.straight).toBe(11);
    expect(shape.straight).toBeLessThanOrEqual(BAR.long);
    expect(shape.crossings).toBe(1);
    expect(shape.length).toBe(66);
    // The lap: in from the south at the crossing, up the west end, the north straight, round the turning post, the south straight, and over the crossing again.
    expect([at(15), at(17), at(19), at(28), at(30), at(39), at(40)]).toEqual(['13,12', '13,10', '13,8', '22,8', '22,10', '13,10', '12,10']);
    expect([RACE.from, RACE.to]).toEqual([17, 39]);
    expect(at(RACE.from)).toBe(at(RACE.to));
    // The two straights are two tiles apart with the infield between them, and both are nine tiles long.
    for (let x = 14; x <= 21; x++) {
      expect(map.tile(x, 8)!.type).toBe('PATH');
      expect(map.tile(x, 10)!.type).toBe('PATH');
      expect(map.tile(x, 9)!.type).not.toBe('PATH');
    }
    // Every other tile is walked once.
    expect(new Set(route.points.map((p) => `${p.x},${p.z}`)).size).toBe(route.points.length - 1);
  });

  test('it is the place: the temple at the back, the treasuries in a row, the round building, the workshop, the stadium with its arch, the river', () => {
    // Her temple stands on its own platform in the back corner, with nothing but its own rim behind it.
    for (let z = 0; z <= 4; z++) for (let x = 2; x <= 4; x++) expect(map.tile(x, z)!.y, `${x},${z}`).toBe(2);
    for (let z = 0; z <= 3; z++) for (let x = 2; x <= 4; x++) expect(map.tile(x, z)!.type).toBe('SCENERY');
    // Five treasuries along the back, east of the temple, and the round building at the end of the row.
    expect(find('treasury').map((t) => [t.x, t.z])).toEqual([[6, 0], [7, 0], [8, 0], [9, 0], [10, 0]]);
    expect(find('tholos')).toHaveLength(1);
    expect(find('tholos')[0]!.x).toBeGreaterThan(10);
    // The road passes in front of them on its way to the temple.
    for (let x = 6; x <= 9; x++) expect(map.tile(x, 2)!.type).toBe('PATH');
    // The workshop on the west side; the arch over the road at the stadium's west end; the gate over the way in.
    expect(find('workshop')[0]!.x).toBeLessThan(1);
    expect(find('arch').map((a) => [a.x, a.z])).toEqual([[12, 9]]);
    expect(map.tile(12, 10)!.type).toBe('PATH');
    expect([map.tile(12, 9)!.type, map.tile(12, 11)!.type]).toEqual(['SCENERY', 'SCENERY']);
    expect(find('gate').map((a) => [a.x, a.z])).toEqual([[0, 9]]);
    expect(map.tile(0, 10)!.type).toBe('ENTRANCE');
    // A turning post at each end of the infield and the judges' seat between them.
    expect(find('post').map((p) => [p.x, p.z])).toEqual([[14, 9], [21, 9]]);
    expect(find('judges').map((p) => [p.x, p.z])).toEqual([[17, 9]]);
    // The river along the whole south side, and the backwater the footbridge crosses, half a unit below the deck.
    for (let x = 0; x <= 23; x++) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
    expect(olympia.map.bridges).toEqual([{ from: [5, 12], to: [8, 12], style: 'slab' }]);
    const decks = route.points.filter((_, i) => route.deck[i]);
    expect(decks.map((p) => [p.x, p.z, map.tile(p.x, p.z)!.type, p.y - map.tile(p.x, p.z)!.y])).toEqual([[6, 12, 'WATER', 0.5], [7, 12, 'WATER', 0.5]]);
    // The stadium's north bank rises behind the track and nothing stands in front of it.
    for (let x = 14; x <= 21; x++) {
      expect(map.tile(x, 7)!.y).toBeGreaterThan(map.tile(x, 8)!.y);
      expect(map.tile(x, 11)!.y).toBe(map.tile(x, 10)!.y);
    }
  });

  test('the river takes water forms beside the bank road, but not under the footbridge or through a moored prop', () => {
    const afloat = map.tiles.filter((t) => map.floatable(t.x, t.z, 1));
    expect(afloat.length).toBeGreaterThan(20);
    expect(afloat.some((t) => t.z === 13 && t.x >= 8 && t.x <= 13)).toBe(true);
    for (const x of [6, 7]) {
      expect(map.bridgeOver(x, 12)).toBeTruthy();
      expect(map.floatable(x, 12, 1)).toBe(false);
      expect(map.buildable(x, 12, 1)).toBe(false);
    }
    for (const type of ['boat', 'stones']) for (const it of find(type)) expect(map.floatable(Math.round(it.x), Math.round(it.z), 1), type).toBe(false);
    // A walker on the deck is in reach of a tower on the bank: ranges are 2D.
    const sim = stage(), t = build(sim, 'archer', 5, 11), e = put(sim, 'soldier', 8.5);
    e.baseSpeed = 0.001;
    const hp = e.hp;
    expect(route.deck[8]).toBe(true);
    run(sim, 2);
    expect(Math.hypot(e.x - t.cx, e.z - t.cz)).toBeLessThan(sim.towerRange(t));
    expect(e.hp).toBeLessThan(hp);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of olympia.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeGreaterThan(under?.y ?? 0);
        for (const k of [1, 2]) {
          const x = Math.round(s.x) + k, z = Math.round(s.z) + k;
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
    // Each one is somewhere particular: a different spot for every seed's choice.
    for (const egg of olympia.eggs) expect(new Set(egg.spots.map((s) => `${Math.round(s.x)},${Math.round(s.z)}`)).size).toBe(egg.spots.length);
  });

  test('props keep off the road and off build ground, and a good few stand inside the island', () => {
    let interior = 0;
    const afloat = new Set(['reeds', 'boat', 'stones']);
    const [dressing, ...props] = olympia.map.scenery;
    // The one map-wide item is anchored on Her tile so that it claims no water.
    expect([dressing!.type, dressing!.x, dressing!.z]).toEqual(['dressing', map.monument.x, map.monument.z]);
    for (const it of props) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || (afloat.has(it.type) && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 11 && it.x >= 2 && it.x <= 21) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    // The arch and the gate stand on their own piers either side of the road they span.
    for (const [type, x] of [['arch', 12], ['gate', 0]] as const) {
      const it = find(type)[0]!;
      expect([map.tile(x, it.z)!.type, map.tile(x, it.z + 2)!.type]).toEqual(['SCENERY', 'SCENERY']);
    }
  });

  test('gadflies keep to ground that the road also crosses, so what guards the road guards the air', () => {
    const ai = map.routeIndex(undefined, true), air = map.routes[ai]!, pos = { x: 0, y: 0, z: 0 };
    for (let d = 0; d <= air.length; d += 0.5) {
      map.posAt(ai, d, pos);
      expect(Math.min(...route.points.map((p) => Math.hypot(p.x - pos.x, p.z - pos.z))), `air at ${d}`).toBeLessThanOrEqual(3);
    }
    // They take no part in the games: their way is less than half the walkers'.
    expect(air.length).toBeLessThan(route.length / 2);
  });

  test('words: nothing left unnamed, no em dash, and what the strings say the bosses do is what the data says', () => {
    const words = en as unknown as {
      world: { olympia: Record<string, unknown> };
      enemy: { olympia: Record<string, string> };
      enemyCodex: { olympia: Record<string, string> };
      egg: { olympia: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      ability: Record<string, { name: string; warn: string }>;
      boss: Record<string, { name: string; epithet: string; codex: string; counters: string; ability: string; counter: string }>;
      ui: { stageEvent: Record<string, string> };
    };
    const roles = ['brute', 'flyer', 'runner', 'shieldbearer', 'soldier'];
    expect(Object.keys(words.enemy.olympia).sort()).toEqual(roles);
    expect(Object.keys(words.enemyCodex.olympia).sort()).toEqual(roles);
    expect(Object.keys(words.egg.olympia).sort()).toEqual(olympia.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.olympia)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path', 'shrugsOff', 'fears']));
    expect(Object.keys(words.world.olympia.event as object).sort()).toEqual(['hit', 'name', 'note', 'warn']);
    expect(words.ui.stageEvent.theRace).toBeTruthy();
    expect([words.boss.armouredRunner!.name, words.boss.horseFrightener!.name]).toEqual(['The Runner in Armour', 'The Horse-Frightener']);
    for (const b of [olympia.miniBoss, olympia.boss]) {
      for (const k of ['name', 'epithet', 'codex', 'counters', 'ability', 'counter'] as const) expect(words.boss[b.id]![k], `${b.id}.${k}`).toBeTruthy();
      for (const a of b.abilities) {
        expect(words.ability[a.type]!.name, a.type).toBeTruthy();
        expect(words.ability[a.type]!.warn, a.type).toBeTruthy();
        // The Training Ground's card: one line, every number filled in from the ability itself.
        const line = abilityLine(a);
        expect(line, a.type).toMatch(/^[A-Z].*\.$/);
        expect(line, a.type).not.toMatch(/[{}]|undefined|NaN/);
        expect(line.length, a.type).toBeLessThan(150);
      }
    }
    const [start, second] = olympia.miniBoss.abilities, [haunt, colts] = olympia.boss.abilities;
    const runner = words.boss.armouredRunner!, ghost = words.boss.horseFrightener!;
    expect(runner.ability).toContain(`every ${start!.every} s`);
    expect(runner.ability).toContain(`sprints ${start!.params.tiles} tiles`);
    expect(runner.ability).toContain(`${second!.params.back} tiles back`);
    expect(abilityLine(start!)).toContain(`${start!.params.taken! * 100}% of harm`);
    expect(ghost.ability).toContain(`every ${haunt!.every} s, after ${haunt!.telegraph} s`);
    expect(ghost.ability).toContain(`${haunt!.params.ahead} tiles ahead for ${haunt!.params.duration} s`);
    expect(ghost.ability).toContain(`${Math.round(haunt!.params.speedMul! * 100)}% of their pace`);
    expect(ghost.codex).toContain(`until ${haunt!.params.bolt} seconds after`);
    expect(abilityLine(colts!)).toContain(`${colts!.params.count} Runners`);
    expect(String(words.world.olympia.event && (words.world.olympia.event as { note: string }).note)).toContain(`for ${RACE.run} s in every ${TURN}, after ${RACE.warn} s`);
    expect(JSON.stringify([words.world.olympia, words.enemy.olympia, words.enemyCodex.olympia, words.egg.olympia, runner, ghost, words.ui.stageEvent.theRace])).not.toContain('—');
  });
});

describe('The Race is Called (stage event)', () => {
  /** A quiet track: a walker on the north straight, one in the grove, a gadfly, and the Runner in Armour on the south straight, all barely moving. */
  const scene = () => {
    const sim = stage();
    const racer = put(sim, 'soldier', 24), stroller = put(sim, 'soldier', 50), gadfly = put(sim, 'flyer', 20), runner = put(sim, 'miniBoss', 34);
    pace(0.1, racer, stroller, gadfly, runner);
    for (const a of runner.abilities) a.next = 1e9;
    return { sim, racer, stroller, gadfly, runner };
  };

  test('called by hand: 4 s of trumpet at the crossing, then 8 s in which whoever is on foot on the track sprints, and nobody else', () => {
    const { sim, racer, stroller, gadfly, runner } = scene();
    expect([onTrack(sim, racer), onTrack(sim, stroller), onTrack(sim, gadfly), onTrack(sim, runner)]).toEqual([true, false, false, false]);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'theRace');
    expect(warn).toHaveLength(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([RACE.warn, 13, 10]);
    run(sim, RACE.warn - 0.1);
    expect(raceOn(sim)).toBe(false);
    expect(raceLevel(sim)).toBeGreaterThan(0.4);
    expect(sim.speedOf(racer)).toBeCloseTo(0.1);
    run(sim, 0.2);
    expect(raceOn(sim)).toBe(true);
    expect(raceLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'theRace')).toHaveLength(1);
    expect(sim.speedOf(racer)).toBeCloseTo(0.1 * RACE.sprint);
    expect(sim.speedOf(stroller)).toBeCloseTo(0.1);
    expect(sim.speedOf(gadfly)).toBeCloseTo(0.1);
    expect(sim.speedOf(runner)).toBeCloseTo(0.1);
    run(sim, RACE.run);
    expect(raceOn(sim)).toBe(false);
    expect(raceLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'raceOver')).toHaveLength(1);
    run(sim, 0.1);
    expect(sim.speedOf(racer)).toBeCloseTo(0.1);
  });

  test('no slow holds a sprinter back, a freeze still stops one, and a fright is not slowed down to a sprint', () => {
    const { sim, racer } = scene();
    const scared = put(sim, 'soldier', 22);
    pace(0.1, scared);
    scared.speedMul = 1.7;
    scared.speedUntil = sim.tick + 3600;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, RACE.warn + 0.5);
    sim.applySlow(racer, 'test', 0.4, 5);
    sim.applySlow(scared, 'test', 0.4, 5);
    expect(sim.speedOf(racer)).toBeCloseTo(0.1 * RACE.sprint);
    expect(sim.speedOf(scared)).toBeCloseTo(0.17);
    sim.freeze(racer, 1, undefined, true);
    expect(sim.speedOf(racer)).toBe(0);
  });

  test('the sprint ends at the end of the track: past the crossing a walker is walking again', () => {
    const sim = stage();
    const e = put(sim, 'soldier', RACE.to - 1);
    pace(0.001, e);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, RACE.warn + 0.2);
    pace(1, e);
    expect(onTrack(sim, e)).toBe(true);
    expect(sim.speedOf(e)).toBeCloseTo(RACE.sprint);
    run(sim, 1);
    expect(e.dist).toBeGreaterThan(RACE.to);
    expect(onTrack(sim, e)).toBe(false);
    expect(sim.speedOf(e)).toBeCloseTo(1);
    // And one who walks on to it while the race is run joins in.
    const late = put(sim, 'soldier', RACE.from - 0.5);
    pace(1, late);
    run(sim, 1);
    expect(sim.speedOf(late)).toBeCloseTo(RACE.sprint);
  });

  test('one that is being trumpeted is not called twice; one that is being run goes a whole race more', () => {
    const { sim, racer } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theRace')).toHaveLength(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, RACE.run - 0.5);
    expect(raceOn(sim)).toBe(true);
    expect(sim.speedOf(racer)).toBeCloseTo(0.1 * RACE.sprint);
    run(sim, 1);
    expect(raceOn(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 50);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return sim;
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'theRace').length, fx(sim, 'stageEvent', 'theRace').length];

  test('it keeps time with the wave: a quiet track for 22 s, 4 s of trumpet, a race for 8, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80))).toEqual([0, 0]);
    expect(count(wave(2, RACE.calm - 0.2))).toEqual([0, 0]);
    expect(count(wave(2, RACE.calm + 0.2))).toEqual([1, 0]);
    const on = wave(2, RACE.calm + RACE.warn + 0.5);
    expect(count(on)).toEqual([1, 1]);
    expect(raceOn(on)).toBe(true);
    expect(count(wave(4, TURN + RACE.calm + RACE.warn + 0.5))).toEqual([2, 2]);
    expect(TURN).toBe(34);
    expect(RACE.fromWave).toBe(2);
    // The race is the shorter part of every turn: the track is a road most of the time.
    expect(RACE.run / TURN).toBeLessThan(0.3);
  });

  test('between waves the track is quiet, the same seed gives the same races, and no other island has them', () => {
    const sim = stage();
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + RACE.calm + RACE.warn + 2);
    expect(raceOn(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(raceLevel(sim)).toBe(0);
    const play = (): string => {
      const s = stage('medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 15, 9);
      build(s, 'storm', 18, 9);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const ink = new Sim({ ...makeConfig('ink', 'medium', 1), autoStart: false }, { world: stageWorld('ink'), devEnabled: true });
    theRace.trigger(ink);
    expect(ink.events).toHaveLength(0);
    expect(ink.g.raceFrom).toBeUndefined();
  });
});

describe('The Runner in Armour', () => {
  const [start, second] = olympia.miniBoss.abilities as [(typeof olympia.miniBoss.abilities)[number], (typeof olympia.miniBoss.abilities)[number]];

  test('armoured, quicker than a mini-boss, past shoving, and both moves work in the Training Ground', () => {
    expect([olympia.miniBoss.defence, olympia.miniBoss.speedMul, olympia.miniBoss.immuneKnockback]).toEqual(['armour', 1.1, true]);
    expect(practiceBoss('armouredRunner')!.missing).toEqual([]);
    const sim = stage(), e = arrive(sim, 'miniBoss', 20);
    sim.knockback(e, 2);
    expect(e.dist).toBe(20);
  });

  test('off the mark every 10 s: a crouch of a second and a half, then four tiles at a sprint past every slow, taking half the harm', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 20, 0);
    e.hp = e.maxHp = 1e9;
    const own = e.baseSpeed;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'raceStart').map((v) => v.v)).toEqual([start.telegraph]);
    // In the crouch he stands still and is hurt like anyone.
    const before = e.hp;
    sim.damage(e, 1000, 'arcane', undefined, null);
    const full = before - e.hp;
    expect(full).toBeGreaterThan(0);
    run(sim, start.telegraph - 0.2);
    expect(e.dist).toBe(20);
    run(sim, 0.2);
    expect(fx(sim, 'fx', 'raceStart')).toHaveLength(1);
    sim.applySlow(e, 'test', 0.5, 10);
    expect(sim.speedOf(e)).toBeCloseTo(own * start.params.speedMul!);
    const mid = e.hp;
    sim.damage(e, 1000, 'arcane', undefined, null);
    expect(mid - e.hp).toBeCloseTo(full * start.params.taken!, 3);
    // The sprint is `tiles` long, and then he is walking again, slowed like anyone and hurt in full.
    const seconds = start.params.tiles! / (own * start.params.speedMul!);
    run(sim, seconds + 0.05);
    expect(e.dist - 20).toBeGreaterThan(start.params.tiles! - 0.15);
    expect(e.dist - 20).toBeLessThan(start.params.tiles! + 0.15);
    expect(sim.speedOf(e)).toBeCloseTo(own * 0.5);
    const after = e.hp;
    sim.damage(e, 1000, 'arcane', undefined, null);
    expect(after - e.hp).toBeCloseTo(full, 3);
    // And again when his turn comes round.
    run(sim, start.every!);
    expect(fx(sim, 'fx', 'raceStart')).toHaveLength(2);
  });

  test('frozen or stunned in the crouch, he never leaves the mark', () => {
    for (const stop of [(s: Sim, e: Enemy) => s.stun(e, 0.2, true), (s: Sim, e: Enemy) => s.freeze(e, 0.2, undefined, true)]) {
      const sim = stage(), e = arrive(sim, 'miniBoss', 20, 0);
      run(sim, 0.5);
      stop(sim, e);
      expect(fx(sim, 'bossAbility', 'cancel:raceStart')).toHaveLength(1);
      run(sim, start.telegraph + 1);
      expect(fx(sim, 'fx', 'raceStart')).toHaveLength(0);
      expect(e.wardUntil).toBeLessThanOrEqual(sim.tick);
    }
  });

  test('the second length at half his health: he runs four tiles back, drops the shield and his Armour, and comes again a third faster', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 30);
    const own = e.baseSpeed;
    e.hp = e.maxHp * 0.49;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'secondLength')).toHaveLength(1);
    run(sim, second.telegraph);
    expect(fx(sim, 'fx', 'secondLength')).toHaveLength(1);
    expect(e.defence).toBe('armour');
    // He is running back, not coming on.
    run(sim, 0.5);
    expect(e.dist).toBeLessThan(30);
    expect(e.dist).toBeGreaterThan(30 - second.params.back!);
    expect(sim.speedOf(e)).toBe(0);
    // A freeze holds him where he is until it ends.
    sim.freeze(e, 1, undefined, true);
    const held = e.dist;
    run(sim, 0.5);
    expect(e.dist).toBe(held);
    run(sim, 1 + second.params.back! / second.params.pace!);
    expect(e.dist).toBeGreaterThanOrEqual(30 - second.params.back!);
    expect(fx(sim, 'fx', 'shieldDown')).toHaveLength(1);
    expect(e.defence).toBe('none');
    expect(e.baseSpeed).toBeCloseTo(own * second.params.speedMul!);
    expect(sim.speedOf(e)).toBeCloseTo(own * second.params.speedMul!);
    // Once only.
    const dist = e.dist;
    e.hp = e.maxHp * 0.1;
    run(sim, 3);
    expect(fx(sim, 'bossTelegraph', 'secondLength')).toHaveLength(1);
    expect(e.dist).toBeGreaterThan(dist);
  });

  test('he never runs back past the gate', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 2);
    e.hp = e.maxHp * 0.4;
    run(sim, second.telegraph + 2);
    expect(e.defence).toBe('none');
    expect(e.dist).toBeGreaterThanOrEqual(0.5);
  });
});

describe('The Horse-Frightener', () => {
  const [haunt, colts] = olympia.boss.abilities as [(typeof olympia.boss.abilities)[number], (typeof olympia.boss.abilities)[number]];

  test('warded, slower than a boss, past all shoving, and both moves work in the Training Ground', () => {
    expect([olympia.boss.defence, olympia.boss.speedMul, olympia.boss.immuneKnockback]).toEqual(['ward', 0.85, true]);
    expect(practiceBoss('horseFrightener')!.missing).toEqual([]);
    const sim = stage(), e = arrive(sim, 'boss', 20);
    sim.knockback(e, 3);
    expect(e.dist).toBe(20);
  });

  test('the haunted turn every 13 s: after 2 s a patch three tiles ahead is haunted for 7 s, and whoever walks through on foot bolts past every slow', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20, 0);
    e.baseSpeed = 0;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'hauntedTurn').map((v) => v.v)).toEqual([haunt.telegraph]);
    expect(sim.zones).toHaveLength(0);
    run(sim, haunt.telegraph);
    const spot = { x: 0, y: 0, z: 0 };
    map.posAt(e.route, 20 + haunt.params.ahead!, spot);
    const ev = fx(sim, 'fx', 'hauntedTurn');
    expect(ev).toHaveLength(1);
    expect([ev[0]!.x2, ev[0]!.z2, ev[0]!.v]).toEqual([spot.x, spot.z, haunt.params.duration]);
    const patch = sim.zones.filter((z) => z.kind === 'haunt');
    expect(patch.map((z) => [z.x, z.z, z.r])).toEqual([[spot.x, spot.z, haunt.params.radius]]);
    // Somebody in the patch, somebody outside it, and a gadfly over it.
    const inside = put(sim, 'soldier', 23), outside = put(sim, 'soldier', 30), gadfly = put(sim, 'flyer', 0);
    pace(0.01, inside, outside, gadfly);
    gadfly.x = spot.x;
    gadfly.z = spot.z;
    expect([shies(inside), shies(gadfly), shies(e)]).toEqual([true, false, false]);
    sim.applySlow(inside, 'test', 0.5, 30);
    run(sim, 1);
    expect(sim.speedOf(inside)).toBeCloseTo(0.01 * haunt.params.speedMul!);
    expect(sim.speedOf(outside)).toBeCloseTo(0.01);
    expect(gadfly.speedUntil).toBeLessThanOrEqual(sim.tick);
    // It is said once as each one takes fright, not on every tick.
    expect(fx(sim, 'fx', 'fright')).toHaveLength(1);
    // A freeze still stops a bolter.
    sim.freeze(inside, 0.5, undefined, true);
    expect(sim.speedOf(inside)).toBe(0);
    // The patch lifts on time; the fright wears off `bolt` seconds later, and the slow bites again.
    run(sim, haunt.params.duration! - 1 + 0.1);
    expect(sim.zones.filter((z) => z.kind === 'haunt' && z.until > sim.tick)).toHaveLength(0);
    expect(sim.speedOf(inside)).toBeCloseTo(0.01 * haunt.params.speedMul!);
    run(sim, haunt.params.bolt!);
    expect(sim.speedOf(inside)).toBeCloseTo(0.005);
    // The road is haunted for the smaller part of every turn.
    expect(haunt.params.duration! / haunt.every!).toBeLessThan(0.6);
  });

  test('frozen or stunned while it gathers itself, the turn stays an ordinary turn; and it never haunts Her doorstep', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20, 0);
    run(sim, 0.5);
    sim.stun(e, 0.2, true);
    expect(fx(sim, 'bossAbility', 'cancel:hauntedTurn')).toHaveLength(1);
    run(sim, haunt.telegraph + 1);
    expect(sim.zones).toHaveLength(0);
    const near = stage(), b = arrive(near, 'boss', route.length - 2.5, 0);
    b.baseSpeed = 0;
    run(near, haunt.telegraph + 0.2);
    const spot = { x: 0, y: 0, z: 0 };
    map.posAt(b.route, route.length - 2, spot);
    expect(near.zones.map((z) => [z.x, z.z])).toEqual([[spot.x, spot.z]]);
  });

  test('when it falls, the haunting is over', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20, 0);
    e.baseSpeed = 0;
    run(sim, haunt.telegraph + 0.2);
    const walker = put(sim, 'soldier', 23);
    pace(0.01, walker);
    sim.kill(e, null);
    run(sim, 0.5);
    expect(sim.speedOf(walker)).toBeCloseTo(0.01);
  });

  test('loose colts at two thirds of its health and again at one third: five behind it, at a gallop past every slow for 5 s', () => {
    const sim = stage(), e = arrive(sim, 'boss', 30);
    e.baseSpeed = 0;
    const kind = ROLE_ORDER[colts.params.role!]!;
    expect(kind).toBe('runner');
    const loose = (): Enemy[] => sim.enemies.filter((o) => o.kind === kind && !o.dead);
    e.hp = e.maxHp * 0.65;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'bolted')).toHaveLength(1);
    expect(loose()).toHaveLength(0);
    run(sim, colts.telegraph);
    expect(fx(sim, 'fx', 'bolted').map((v) => v.v)).toEqual([colts.params.count]);
    expect(loose()).toHaveLength(colts.params.count!);
    for (const o of loose()) {
      expect(o.dist).toBeLessThan(30);
      expect(o.dist).toBeGreaterThan(30 - 0.8 * colts.params.count! - 0.5);
      sim.applySlow(o, 'test', 0.5, 30);
      expect(sim.speedOf(o)).toBeCloseTo(o.baseSpeed * colts.params.speedMul!);
    }
    const first = loose()[0]!;
    first.hp = first.maxHp = 1e9;
    run(sim, colts.params.duration! + 0.1);
    expect(sim.speedOf(first)).toBeCloseTo(first.baseSpeed * 0.5);
    e.hp = e.maxHp * 0.3;
    run(sim, colts.telegraph + 0.2);
    expect(fx(sim, 'fx', 'bolted')).toHaveLength(2);
  });
});

describe('saving', () => {
  /** Towers round the track, then the wave in question. */
  const script = (sim: Sim, wave: number): void => {
    for (const [id, x, z] of [['archer', 15, 9], ['archer', 18, 9], ['arcane', 16, 9], ['frost', 19, 9], ['storm', 20, 9], ['archer', 10, 3], ['arcane', 14, 11], ['archer', 15, 11]] as const) build(sim, id, x, z, 4);
    sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
    sim.lastSnapshot = sim.snapshot();
    sim.apply({ type: 'StartWave' });
  };
  const end = (sim: Sim, wave: number): string => {
    for (let i = 0; i < 60 * 600 && sim.waveIndex < wave && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
    return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
  };

  test.each([
    ['a race is being run', 3, (s: Sim) => raceOn(s)],
    ['the Runner in Armour is off the mark', 5, (s: Sim) => s.enemies.some((e) => e.kind === 'miniBoss' && e.wardUntil > s.tick && e.speedUntil > s.tick)],
    ['a turn of the road is haunted', 10, (s: Sim) => s.zones.some((z) => z.kind === 'haunt')],
  ] as const)('a run left while %s resumes from the wave boundary and plays out the same', (_name, wave, during) => {
    const a = stage('easy', 9);
    script(a, wave);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!during(a) && guard++ < 60 * 240) a.step();
    expect(guard).toBeLessThan(60 * 240);
    // Quitting now leaves the boundary snapshot: nobody on the road, no haunting, no race, the wave to play again.
    const b = Sim.restore(snap, { world: olympia, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(b.zones).toHaveLength(0);
    expect(raceLevel(b)).toBe(0);
    expect(b.towers.map((t) => [t.def, t.x, t.z, t.tier])).toEqual(a.towers.map((t) => [t.def, t.x, t.z, t.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b, wave)).toBe(end(a, wave));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('olympia', 'easy', 4), autoStart: false }, { world: olympia, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: olympia, recordEvents: false });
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
  }, 120_000);
});

describe('a whole stage, and nothing else has moved', () => {
  test('a competent build wins on Easy and can win on Medium, and nothing stalls', () => {
    const easy = runStage(makeConfig('olympia', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    expect(easy.minutes).toBeGreaterThan(7);
    expect(easy.minutes).toBeLessThan(16);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('olympia', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);

  // The same fingerprints the two earlier bonus stages gave on the commit this stage was built from (753ff1e), by
  // tests/sim/pins.ts, so that a wonder is seen not to disturb either. The campaign's are pinned in paradox.test.ts.
  test('the Impossible Stair and the Ink Mountains play exactly as they did, and Olympia is deterministic', () => {
    expect(pinnedRun('paradox', 5)).toBe('45629e4c:8802b249:30000');
    expect(pinnedRun('ink', 5)).toBe('e692415e:f2c97c4f:30000');
    expect(pinnedRun('olympia', 5)).toBe(pinnedRun('olympia', 5));
    expect(pinnedRun('olympia', 5)).not.toBe(pinnedRun('olympia', 6));
  }, 120_000);
});
