import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { APRON_AT, RUSH, copenhagen } from '../../src/data/worlds/copenhagen';
import { en } from '../../src/i18n/en';
import { lampsOut } from '../../src/sim/abilities/copenhagen';
import { crossingOf, rushHour, rushLevel, rushRides } from '../../src/sim/events/copenhagen';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = RUSH.calm + RUSH.warn + RUSH.ride;
/** The give-way lines: where a walker stops, in tiles along the road. */
const LINE = RUSH.crossings.map((c) => c - RUSH.line);
/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};

describe('Copenhagen map', () => {
  const map = new GameMap(copenhagen.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;

  test('the thirteenth world: tier 12, the first of the cities, straight after Atlantis, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('copenhagen')).toBe(12);
    expect(WORLD_IDS[11]).toBe('atlantis');
    expect(WORLD_BALANCE.copenhagen).not.toEqual(WORLD_BALANCE.atlantis);
    expect(WORLD_BALANCE.copenhagen.enemyHealth).toBeGreaterThan(WORLD_BALANCE.atlantis.enemyHealth);
    expect(copenhagen.unlocks).toEqual([]);
  });

  test("the owner's limit: one bridge, two levels and the stairs between them, one road, one tile wide", () => {
    const s = mapStats(map);
    expect(s.routes.nyhavn).toBe(61);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(1.5);
    expect(s.build).toBeGreaterThanOrEqual(85);
    expect(s.high).toBeGreaterThanOrEqual(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 16]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5]);
    // The only ground between the two levels is road: the ramp, the bridge's stair and the palace stair.
    expect(land.filter((t) => t.y === 0.5 || t.y === 1).map((t) => `${t.x},${t.z}`).sort()).toEqual(['13,7', '13,8', '16,9', '17,9', '18,7', '18,8']);
    expect(map.monument.y).toBe(1.5);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
  });

  test('the ground only ever falls towards the camera, so nothing stands in front of the road but the bridge and its stairs', () => {
    // Height never rises as x or z grows, except on the three flights of stairs, which are road themselves.
    const stairs = new Set(['15,9', '16,9', '17,9', '18,6', '18,7', '18,8']);
    for (const t of map.tiles) {
      if (t.type === 'VOID' || stairs.has(`${t.x},${t.z}`)) continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const n = map.tile(t.x + dx, t.z + dz);
        if (!n || n.type === 'VOID' || stairs.has(`${n.x},${n.z}`)) continue;
        expect(n.y, `${n.x},${n.z} stands above ${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
      }
    }
  });

  test('the road is not a big S: fifteen turns, no straight over seven tiles, a bridge over its own way in, and it runs beside itself', () => {
    // (tests/sim/roads.test.ts holds the road to the bar; these are its own figures.)
    const corners = copenhagen.map.routes.nyhavn!;
    expect(corners.length - 2).toBe(15);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(61);
    // The road visits one tile twice and no other: (13, 9), first at the foot of the ramp and then on the bridge above it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, where]) => where.length > 1)).toEqual([['13,9', [10, 46]]]);
    expect([r.deck[10], r.deck[46]]).toEqual([false, true]);
    expect(r.points[46]!.y - r.points[10]!.y).toBe(1.5);
    // The bridge: three deck tiles, over the corner of the wall, the ramp's foot, and the low town.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['SCENERY', 'PATH', 'SCENERY']);
  });

  test('it is the city: the quay at Nyhavn, the Lakes in the west, the Round Tower in the middle, the palace in the north-east', () => {
    const find = (type: string) => copenhagen.map.scenery.filter((s) => s.type === type);
    // In at the quay, along the canal in front of five gabled houses, with the water on the other side of the road.
    expect(at(0)).toBe('20,12');
    const houses = find('gable');
    expect(houses.length).toBe(5);
    for (const h of houses) {
      expect(map.tile(h.x, Math.round(h.z) + 1)!.type).toMatch(/PATH|ENTRANCE/);
      expect(map.tile(h.x, Math.round(h.z) + 2)!.type).toBe('WATER');
    }
    // Three lakes in a row down the west side, each two tiles wide, with a causeway between each pair.
    for (const rows of [[0, 1, 2], [4, 5, 6, 7], [9, 10, 11]]) for (const z of rows) for (const x of [3, 4]) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
    for (const z of [3, 8]) for (const x of [3, 4]) expect(map.tile(x, z)!.type).toBe('PATH');
    // The road goes out along one causeway, down the far bank and back by the next: three sides of the middle lake.
    expect([at(25), at(27), at(32), at(34)]).toEqual(['4,3', '2,3', '2,8', '4,8']);
    // The Round Tower stands inside the road's spiral: road north of it, east of it and at its door.
    const [tower] = find('roundTower');
    expect([tower!.x, tower!.z]).toEqual([10, 6]);
    expect(at(18)).toBe('10,4');
    expect(at(APRON_AT)).toBe('10,7');
    expect(r.points.some((p) => p.x === 13 && p.z === 6)).toBe(true);
    // Her is north of Nyhavn and east of the Round Tower; the rider is in the middle of her square, the church behind.
    expect([map.monument.x, map.monument.z]).toEqual([16, 1]);
    expect([find('rider')[0]!.x, find('rider')[0]!.z]).toEqual([18, 3]);
    expect(find('dome')[0]!.x).toBeLessThan(map.monument.x);
    // Nothing on the board is the statue this world leaves out.
    expect(copenhagen.map.scenery.map((s) => s.type).join(' ')).not.toMatch(/mermaid/i);
  });

  test('water for the four water forms: the Lakes, the canal, the harbour and the inner harbour', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const sites = map.tiles.filter((t) => t.type === 'WATER' && floats(t.x, t.z));
    expect(sites.length).toBeGreaterThanOrEqual(70);
    // Every lake keeps one corner for the swans; the rest is open.
    expect(sites.filter((t) => t.x <= 4).length).toBe(6 + 8 + 6 - 3);
    // The middle lake has the road on three sides of it.
    const reach = (x: number, z: number, d = 3.5): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= d).length;
    expect(reach(3, 6)).toBeGreaterThanOrEqual(12);
    // The canal is two tiles wide: the row beside the quay is clear, the wooden ships lie along the far side.
    for (let x = 15; x <= 21; x++) expect(floats(x, 13), `${x},13`).toBe(true);
    expect([floats(16, 14), floats(20, 14)]).toEqual([false, false]);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(24);
    }
    // Every hull sits level with whatever bank is on the camera's side of it, or below it: none is hidden.
    for (const t of sites) for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(map.tile(t.x + dx, t.z + dz)?.y ?? 0, `${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
    // The lakes and the canal each take the one water form that needs two tiles by two.
    expect([map.floatable(3, 5, 2), map.floatable(17, 13, 2)]).toEqual([true, true]);
  });

  test('strong ground and weak: several places see the road twice, and the corners see little', () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    // Two passes for one place: stretches of the road at least twelve tiles apart along it, both within reach.
    const passes = (x: number, z: number): number => {
      const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
      return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
    };
    // Between the ramp and the bridge head; inside the spiral by the Round Tower; under the bridge at Kongens Nytorv.
    for (const [x, z] of [[12, 7], [12, 8], [8, 5], [9, 6], [14, 10], [12, 5]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(passes(x, z), `${x},${z}`).toBeGreaterThanOrEqual(2);
    }
    const twice = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && passes(t.x, t.z) >= 2).length;
    expect(twice).toBeGreaterThanOrEqual(12);
    expect(reach(12, 8)).toBeGreaterThanOrEqual(reach(2, 1) + 8);
    expect(reach(21, 6)).toBeLessThanOrEqual(6);
    // Every high tile overlooks a good stretch of the road.
    expect(Math.min(...map.tiles.filter((t) => t.type === 'HIGH').map((t) => reach(t.x, t.z)))).toBeGreaterThanOrEqual(5);
  });

  test('the cycle lane: one column down the east bank of the Lakes, crossing the road at the two causeways, and nothing is built in it', () => {
    const { x, from, to } = RUSH.lane;
    const lane = [];
    for (let z = from; z <= to; z++) lane.push(map.tile(x, z)!);
    expect(lane.every((t) => t.type === 'SCENERY' || t.type === 'PATH')).toBe(true);
    expect(lane.every((t) => t.y === 1.5)).toBe(true);
    expect(lane.filter((t) => t.type === 'PATH').map((t) => `${t.x},${t.z}`)).toEqual(['5,3', '5,8']);
    expect(RUSH.crossings.map(at)).toEqual(['5,3', '5,8']);
    // No prop stands in the lane for a bicycle to ride through.
    for (const it of copenhagen.map.scenery.slice(4)) expect(Math.round(it.x) === x && it.z >= from && it.z <= to, `${it.type} at ${it.x},${it.z}`).toBe(false);
    // The crossings are far enough apart that nobody waits twice for the same rush.
    expect(RUSH.crossings[1]! - RUSH.crossings[0]!).toBeGreaterThanOrEqual(10);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of copenhagen.eggs)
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

  test('props keep off the road and off build ground, only ships lie in the water, and a good few stand inside the city', () => {
    let interior = 0;
    for (const it of copenhagen.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe(it.type === 'boat' || it.type === 'ship' ? 'WATER' : 'SCENERY');
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(25);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of copenhagen.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
  });

  test('world rules and words: Frost shrugged off, Sun feared, Rush Hour as the stage event, nothing left unnamed', () => {
    expect(copenhagen.shrugsOff).toBe('frost');
    expect(copenhagen.fears).toBe('sun');
    expect(copenhagen.stageEvent).toBe('rushHour');
    expect([copenhagen.miniBoss.id, copenhagen.boss.id]).toEqual(['nightWatchman', 'tinderboxDog']);
    const sim = sandbox('copenhagen');
    const e = spawn(sim, 'soldier');
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['nightWatchman', 'tinderboxDog', 'lightsOut', 'toss', 'fetch', 'apron', 'rushHour']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { copenhagen: Record<string, unknown> }; enemy: { copenhagen: Record<string, string> }; egg: { copenhagen: Record<string, unknown> }; card: { boss: { ability: Record<string, string> } }; track: Record<string, string> };
    expect(Object.keys(words.enemy.copenhagen).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.copenhagen).sort()).toEqual(copenhagen.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.copenhagen)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['copenhagen-calm']).toBe(words.world.copenhagen.title);
    for (const a of [...copenhagen.miniBoss.abilities, ...copenhagen.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers.
    const note = (words.world.copenhagen.event as { note: string }).note;
    for (const n of [RUSH.ride, TURN, RUSH.warn, Math.round(RUSH.hurry * 100), RUSH.dash]) expect(note, String(n)).toContain(String(n));
    // And the statue this world leaves out is not named anywhere in it.
    expect(JSON.stringify([words.world.copenhagen, words.egg.copenhagen, words.enemy.copenhagen])).not.toMatch(/mermaid/i);
  });
});

describe('Rush Hour (stage event)', () => {
  /**
   * A sandbox with the lane quiet: one walker a little short of the first give-way line, one already on the lane,
   * one far down the road, a swan overhead and the mini-boss walking with the first.
   */
  const scene = () => {
    const sim = sandbox('copenhagen');
    const comes = spawn(sim, 'soldier', LINE[0]! - 0.5), onLane = spawn(sim, 'soldier', RUSH.crossings[0]! + 0.2), far = spawn(sim, 'runner', 10);
    const swan = spawn(sim, 'flyer', 5), watchman = spawn(sim, 'miniBoss', LINE[0]! - 0.5);
    pace(0.1, comes, onLane, far, swan, watchman);
    return { sim, comes, onLane, far, swan, watchman };
  };

  test('called by hand: 4 s of bells, then whoever reaches a crossing on foot waits at the line for 8 s, and nobody else does', () => {
    const { sim, comes, onLane, far, swan, watchman } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'rushHour');
    expect(warn.length).toBe(1);
    expect(warn[0]!.v).toBe(RUSH.warn);
    // The warning is given at the first crossing.
    expect([warn[0]!.x, warn[0]!.z]).toEqual([5, 3]);
    run(sim, RUSH.warn - 0.1);
    // The bells are ringing but the lane is still open: everybody walks.
    expect(rushRides(sim)).toBe(false);
    expect(rushLevel(sim)).toBeGreaterThan(0.9);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1);
    expect(fx(sim, 'stageEvent', 'rushHour').length).toBe(0);
    run(sim, 1.5);
    expect(rushRides(sim)).toBe(true);
    expect(fx(sim, 'stageEvent', 'rushHour').length).toBe(1);
    // He has come up to the line and stands there; the one already on the lane walks off it.
    expect(crossingOf(comes)).toBe(0);
    expect(sim.speedOf(comes)).toBe(0);
    expect(comes.dist).toBeLessThanOrEqual(LINE[0]! + 0.06);
    expect(comes.dist).toBeGreaterThan(LINE[0]! - 0.2);
    expect([crossingOf(onLane), crossingOf(far), crossingOf(swan), crossingOf(watchman)]).toEqual([-1, -1, -1, -1]);
    for (const e of [onLane, far, swan, watchman]) expect(sim.speedOf(e), e.kind).toBeCloseTo(0.1);
    const held = comes.dist;
    run(sim, RUSH.ride - 1.6);
    expect(comes.dist).toBe(held);
    // The bicycles go round anything with a title: the Watchman has long since crossed.
    expect(watchman.dist).toBeGreaterThan(RUSH.crossings[0]!);
    expect(onLane.dist).toBeGreaterThan(RUSH.crossings[0]! + 1);
    // Whoever waits is no safer for waiting.
    expect(sim.damage(comes, 10, 'arcane', undefined, null)).toBeGreaterThan(0);
  });

  test('when the lane clears, those who waited set off together, 40% faster for 4 s', () => {
    const { sim, comes, far } = scene();
    const second = spawn(sim, 'runner', LINE[0]! - 0.75);
    pace(0.1, second);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, RUSH.warn + RUSH.ride - 0.1);
    // Both are at the line: a crowd, standing on one spot.
    expect(Math.abs(comes.dist - second.dist)).toBeLessThan(0.3);
    expect([sim.speedOf(comes), sim.speedOf(second)]).toEqual([0, 0]);
    expect(fx(sim, 'fx', 'laneClear').length).toBe(0);
    run(sim, 0.2);
    expect(rushRides(sim)).toBe(false);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1 * (1 + RUSH.hurry));
    expect(sim.speedOf(second)).toBeCloseTo(0.1 * (1 + RUSH.hurry));
    expect(sim.speedOf(far)).toBeCloseTo(0.1);
    // Said once, at the crossing they left, with how many they were.
    const clear = fx(sim, 'fx', 'laneClear');
    expect(clear.length).toBe(1);
    expect([clear[0]!.v, clear[0]!.x, clear[0]!.z]).toEqual([2, 5, 3]);
    run(sim, RUSH.dash - 0.3);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1 * (1 + RUSH.hurry));
    run(sim, 0.4);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1);
    expect(rushLevel(sim)).toBe(0);
  });

  test('the second crossing is held the same way, a shove back from the line is only a shove, and a boss does not wait', () => {
    const sim = sandbox('copenhagen');
    const comes = spawn(sim, 'brute', LINE[1]! - 0.45), dog = spawn(sim, 'boss', LINE[1]! - 0.45);
    pace(0.1, comes, dog);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, RUSH.warn + 2);
    expect(crossingOf(comes)).toBe(1);
    expect(sim.speedOf(comes)).toBe(0);
    expect(crossingOf(dog)).toBe(-1);
    expect(sim.speedOf(dog)).toBeCloseTo(0.1);
    expect(dog.dist).toBeGreaterThan(LINE[1]! + 0.1);
    // Thrown back down the road, he walks up to the line again like anybody else.
    sim.knockback(comes, 1, false, true);
    expect(crossingOf(comes)).toBe(-1);
    run(sim, 0.1);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1);
  });

  test('one that is on its way is not called twice; one that is riding is held for a whole turn more', () => {
    const { sim, comes } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'rushHour').length).toBe(1);
    run(sim, 2 + 5);
    expect(rushRides(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'rushHour').length).toBe(1);
    // Five seconds in with three to go, and now eight more from here.
    run(sim, RUSH.ride - 0.5);
    expect(rushRides(sim)).toBe(true);
    expect(sim.speedOf(comes)).toBe(0);
    run(sim, 1);
    expect(rushRides(sim)).toBe(false);
    expect(sim.speedOf(comes)).toBeCloseTo(0.1 * (1 + RUSH.hurry));
  });

  /** A real wave with one walker short of the line who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('copenhagen');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, LINE[0]! - 0.1);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'rushHour').length, fx(sim, 'stageEvent', 'rushHour').length];

  test('it keeps time with the wave: quiet for 17 s, bells for 4, bicycles for 8, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, RUSH.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, RUSH.calm + 0.2).sim)).toEqual([1, 0]);
    const riding = wave(2, RUSH.calm + RUSH.warn + 0.5);
    expect(count(riding.sim)).toEqual([1, 1]);
    expect(riding.sim.speedOf(riding.walker)).toBe(0);
    // And again a turn later.
    const again = wave(4, TURN + RUSH.calm + RUSH.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(again.sim.speedOf(again.walker)).toBe(0);
    expect(TURN).toBe(29);
    expect(RUSH.fromWave).toBe(2);
  });

  test('between waves the lane is quiet, the same seed gives the same traffic, and nowhere else has a lane to fill', () => {
    const sim = sandbox('copenhagen');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + RUSH.calm + RUSH.warn + 2);
    expect(rushRides(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(rushLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('copenhagen', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 6, 5);
      build(s, 'storm', 12, 7);
      build(s, 'tide', 3, 5);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    rushHour.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.rushFrom).toBeUndefined();
  });
});

describe('The Night Watchman', () => {
  const scene = () => {
    const sim = sandbox('copenhagen');
    // One tower beside him and one at the far end of the island: the dark is everywhere.
    const near = build(sim, 'archer', 14, 10), far = build(sim, 'archer', 2, 1);
    const boss = spawn(sim, 'miniBoss', 8);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, near, far, boss };
  };
  const out = copenhagen.miniBoss.abilities[0]!;

  test('Lights Out every 11 s: after 2 s of warning every tower on the island sees 45% less far for 3 s', () => {
    const { sim, near, far } = scene();
    expect([out.every, out.telegraph, out.params.duration, out.params.rangeMul]).toEqual([11, 2, 3, 0.55]);
    const full = [sim.towerRange(near), sim.towerRange(far)];
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'lightsOut').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'lightsOut').length).toBe(1);
    expect(lampsOut(sim)).toBe(false);
    expect(sim.towerRange(near)).toBeCloseTo(full[0]!);
    run(sim, 2);
    expect(lampsOut(sim)).toBe(true);
    expect(sim.towerRange(near)).toBeCloseTo(full[0]! * 0.55);
    expect(sim.towerRange(far)).toBeCloseTo(full[1]! * 0.55);
    const call = fx(sim, 'fx', 'lightsOut');
    expect(call.length).toBe(1);
    expect([call[0]!.v, call[0]!.x2]).toEqual([3, 1]);
    run(sim, 2.7);
    expect(sim.towerRange(far)).toBeCloseTo(full[1]! * 0.55);
    run(sim, 0.4);
    expect(lampsOut(sim)).toBe(false);
    expect(sim.towerRange(near)).toBeCloseTo(full[0]!);
    expect(sim.towerRange(far)).toBeCloseTo(full[1]!);
  });

  test('each call the dark lasts a second longer, and never more than seven', () => {
    const { sim } = scene();
    // Eleven seconds from one dark to the next warning, and two of warning: thirteen from call to call.
    run(sim, 13 * 7 + 0.5);
    expect(fx(sim, 'fx', 'lightsOut').map((e) => e.v)).toEqual([3, 4, 5, 6, 7, 7, 7]);
    expect(out.params.most).toBe(7);
    // Even at its longest the lamps are lit again before he calls the next hour.
    expect(out.params.most!).toBeLessThan(out.every!);
  });

  test('a tower built in the dark is in the dark, and the dark ends the moment he falls', () => {
    const { sim, near, boss } = scene();
    const full = sim.towerRange(near);
    run(sim, 13.5);
    expect(lampsOut(sim)).toBe(true);
    const late = build(sim, 'archer', 9, 9);
    run(sim, 0.1);
    expect(sim.towerRange(late) / sim.towerRange(near)).toBeCloseTo(1);
    expect(sim.towerRange(near)).toBeCloseTo(full * 0.55);
    sim.kill(boss, null);
    expect(lampsOut(sim)).toBe(false);
    run(sim, 0.1);
    expect(sim.towerRange(near)).toBeCloseTo(full);
    expect(sim.towerRange(late)).toBeCloseTo(full);
  });
});

describe('The Dog with Eyes like the Round Tower', () => {
  const scene = (dist = 18) => {
    const sim = sandbox('copenhagen');
    const boss = spawn(sim, 'boss', dist);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, boss };
  };
  const ability = (type: string) => copenhagen.boss.abilities.find((a) => a.type === type)!;

  test('armoured, and no shove moves him; he can still be frozen where he stands', () => {
    const { sim, boss } = scene();
    expect([copenhagen.boss.defence, copenhagen.boss.immuneKnockback]).toEqual(['armour', true]);
    expect(sim.damage(boss, 10, 'physical', undefined, null)).toBeCloseTo(5);
    boss.baseSpeed = 1;
    run(sim, 2);
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
    sim.freeze(boss, 4);
    expect(sim.speedOf(boss)).toBe(0);
  });

  test('Toss every 13 s: after 2 s of warning the two towers nearest him within 4.5 tiles are out of the fight for 4 s', () => {
    const { sim, boss } = scene();
    const toss = ability('toss');
    expect([toss.every, toss.telegraph, toss.params.count, toss.params.range, toss.params.stun]).toEqual([13, 2, 2, 4.5, 4]);
    expect([boss.x, boss.z]).toEqual([10, 4]);
    // Beside him, a step along, a step along the other way, further off, and out of his reach altogether.
    const a = build(sim, 'archer', 10, 3), b = build(sim, 'archer', 9, 3), c = build(sim, 'archer', 11, 3), d = build(sim, 'archer', 6, 5), e = build(sim, 'archer', 2, 1);
    const down = (): boolean[] => [a, b, c, d, e].map((t) => sim.tick < t.disabledUntil);
    run(sim, 13.1);
    expect(fx(sim, 'bossTelegraph', 'toss').length).toBe(1);
    expect(down()).toEqual([false, false, false, false, false]);
    run(sim, 2);
    // Nearest first; of two equally near, the one built first.
    expect(down()).toEqual([true, true, false, false, false]);
    expect(fx(sim, 'fx', 'dogToss').map((x) => x.id)).toEqual([a.id, b.id]);
    expect(fx(sim, 'fx', 'toss')[0]!.v).toBe(2);
    expect(a.disabledKind).toBe('stun');
    run(sim, 3.8);
    expect(down()[0]).toBe(true);
    run(sim, 0.3);
    expect(down()).toEqual([false, false, false, false, false]);
    // A tower already out of the fight is not thrown again: the next two nearest go instead.
    run(sim, 13 - 4.1 + 1.5);
    sim.disableTower(a, 6, 'stun');
    run(sim, 0.6);
    expect(down()).toEqual([true, true, true, false, false]);
  });

  test('Fetch at 66% and 33% health: a bound of five tiles past every slow, and twice only', () => {
    const { sim, boss } = scene(2);
    const go = ability('fetch');
    expect([go.atHp, go.telegraph, go.params.tiles, go.params.speedMul]).toEqual([[0.66, 0.33], 1.5, 5, 2.4]);
    boss.baseSpeed = 0.5;
    run(sim, 1);
    expect(fx(sim, 'bossTelegraph', 'fetch').length).toBe(0);
    boss.hp = boss.maxHp * 0.65;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'fetch').length).toBe(1);
    // He gathers himself: still, for the length of the warning.
    expect(sim.speedOf(boss)).toBe(0);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'fetch').length).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5 * 2.4);
    sim.applySlow(boss, 'test', 0.5, 10);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5 * 2.4);
    const from = boss.dist;
    run(sim, 5 / (0.5 * 2.4) + 0.1);
    expect(boss.dist - from).toBeGreaterThan(4.9);
    expect(boss.dist - from).toBeLessThan(5.3);
    expect(sim.speedOf(boss)).toBeLessThan(0.5);
    boss.hp = boss.maxHp * 0.3;
    run(sim, 1.7);
    expect(fx(sim, 'fx', 'fetch').length).toBe(2);
    boss.hp = boss.maxHp * 0.05;
    run(sim, 8);
    expect(fx(sim, 'bossTelegraph', 'fetch').length).toBe(2);
  });

  test('a stun while he gathers himself calls the fetch off', () => {
    const { sim, boss } = scene(2);
    boss.baseSpeed = 0.5;
    boss.hp = boss.maxHp * 0.6;
    run(sim, 0.5);
    expect(fx(sim, 'bossTelegraph', 'fetch').length).toBe(1);
    sim.stun(boss, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:fetch').length).toBe(1);
    run(sim, 3);
    expect(fx(sim, 'fx', 'fetch').length).toBe(0);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5);
  });

  test("the witch's apron: at the Round Tower's door he sits for 5 s and takes half as much harm again, once", () => {
    const { sim, boss } = scene(APRON_AT - 1);
    const sit = ability('apron');
    expect([sit.params.at, sit.params.sit, sit.params.vuln]).toEqual([APRON_AT, 5, 1.5]);
    boss.baseSpeed = 1;
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(15);
    run(sim, 0.9);
    expect(fx(sim, 'fx', 'apron').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'fx', 'apron').length).toBe(1);
    expect(sim.speedOf(boss)).toBe(0);
    expect(boss.dist).toBeGreaterThanOrEqual(APRON_AT);
    expect(boss.dist).toBeLessThan(APRON_AT + 0.1);
    expect([Math.round(boss.x), Math.round(boss.z)]).toEqual([10, 7]);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(22.5);
    run(sim, 4.7);
    expect(sim.speedOf(boss)).toBe(0);
    run(sim, 0.4);
    expect(sim.speedOf(boss)).toBeCloseTo(1);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(15);
    // Carried back over it by a rewind, he walks straight across: he has seen it.
    run(sim, 1);
    sim.rewindTo(boss, 5);
    expect(boss.dist).toBeLessThan(APRON_AT + 0.2);
    run(sim, 2);
    expect(fx(sim, 'fx', 'apron').length).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(1);
  });

  test('a fetch that reaches the apron ends there, one set down beyond it never sits, and the apron stays in Copenhagen', () => {
    const { sim, boss } = scene(APRON_AT - 3);
    boss.baseSpeed = 0.5;
    boss.hp = boss.maxHp * 0.6;
    run(sim, 1.7);
    expect(sim.speedOf(boss)).toBeCloseTo(1.2);
    run(sim, 3);
    expect(fx(sim, 'fx', 'apron').length).toBe(1);
    expect(sim.speedOf(boss)).toBe(0);
    expect(boss.dist).toBeLessThan(APRON_AT + 0.1);
    run(sim, 5.1);
    // The bound is over: he gets up and walks.
    expect(sim.speedOf(boss)).toBeCloseTo(0.5);
    const past = scene(APRON_AT + 4);
    past.boss.baseSpeed = 1;
    run(past.sim, 3);
    expect(fx(past.sim, 'fx', 'apron').length).toBe(0);
    const visiting = practiceBoss('tinderboxDog')!;
    expect(visiting.missing).toEqual(['apron']);
    expect(visiting.def.abilities.map((a) => a.type)).toEqual(['toss', 'fetch']);
    expect(practiceBoss('nightWatchman')!.missing).toEqual([]);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('copenhagen', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('copenhagen', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
