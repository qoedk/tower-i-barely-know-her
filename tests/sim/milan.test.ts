import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { CROSS, FASHION, TRAM_LINE, milan } from '../../src/data/worlds/milan';
import { en } from '../../src/i18n/en';
import { aboard, tasting } from '../../src/sim/abilities/milan';
import { fashionWeek, runwayLevel, runwayLit, struts } from '../../src/sim/events/milan';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = FASHION.calm + FASHION.warn + FASHION.lights;
/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};

describe('Milan map', () => {
  const map = new GameMap(milan.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => milan.map.scenery.filter((s) => s.type === type);

  test('the eighteenth world: tier 17, the last of the cities, straight after Budapest, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('milan')).toBe(17);
    expect(WORLD_IDS[16]).toBe('budapest');
    expect(WORLD_BALANCE.milan).not.toEqual(WORLD_BALANCE.atlantis);
    expect(milan.unlocks).toEqual([]);
  });

  test("the owner's limit: two bridges, two levels and the stairs between them, one road, one tile wide", () => {
    const s = mapStats(map);
    expect(s.routes.navigli).toBe(63);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(1.5);
    expect(s.build).toBeGreaterThanOrEqual(90);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5]);
    // Between the two levels there is only the ramp and the stair (and the kiosk's shelf beside the ramp), the two
    // broad flights of the cathedral's steps, and the footbridge's two heads.
    const between = land.filter((t) => t.y === 0.5 || t.y === 1).map((t) => `${t.x},${t.z}`);
    const steps = [5, 6].flatMap((z) => [18, 19, 20].map((x) => `${x},${z}`));
    expect(between.sort()).toEqual(['2,9', '3,9', '4,9', '9,8', '9,9', '17,11', '17,14', ...steps].sort());
    // She stands on the highest ground there is, level with the stadium's podium.
    expect(map.monument.y).toBe(1.5);
    expect([18, 19, 20].map((x) => [map.tile(x, 6)!.y, map.tile(x, 5)!.y, map.tile(x, 4)!.y])).toEqual([[0.5, 1, 1.5], [0.5, 1, 1.5], [0.5, 1, 1.5]]);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
  });

  test('the ground only ever falls towards the camera, except where the road climbs and where She stands', () => {
    // What stands above the ground behind it: Her platform and her steps, the stair's three flights, the ramp's first
    // flight (over the tower's own foot) and the two heads of the footbridge. Everything else falls, or is level.
    const raised = new Set(['18,1', '19,1', '20,1', '18,2', '18,3', '18,4', '18,5', '18,6', '9,7', '9,8', '9,9', '4,9', '17,11', '17,14']);
    for (const t of map.tiles) {
      if (t.type === 'VOID') continue;
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        const n = map.tile(t.x + dx, t.z + dz);
        if (!n || n.type === 'VOID' || raised.has(`${n.x},${n.z}`)) continue;
        expect(n.y, `${n.x},${n.z} stands above ${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
      }
    }
  });

  test('the road is not a big S: fifteen turns, no straight over seven tiles, and it meets itself twice', () => {
    // (tests/sim/roads.test.ts holds the road to the bar; these are its own figures.)
    const corners = milan.map.routes.navigli!;
    expect(corners.length - 2).toBe(15);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(63);
    // Two tiles are visited twice and no other: the arcade's cross, on the level, and (7, 7), under the high walk and then on it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, where]) => where.length > 1)).toEqual([['15,6', [13, 57]], ['7,7', [30, 42]]]);
    expect([CROSS.first, CROSS.second]).toEqual([13, 57]);
    // At the cross both visits are on the ground, and each goes straight through: north the first time, east the second.
    expect([r.deck[13], r.deck[57], r.points[13]!.y, r.points[57]!.y]).toEqual([false, false, 0, 0]);
    expect([at(12), at(14), at(56), at(58)]).toEqual(['15,7', '15,5', '14,6', '16,6']);
    // At the stadium the second visit is a deck, a unit and a half over the first.
    expect([r.deck[30], r.deck[42]]).toEqual([false, true]);
    expect(r.points[42]!.y - r.points[30]!.y).toBe(1.5);
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'SCENERY', 'PATH', 'SCENERY']);
  });

  test('it is the city: canals in the south, the arcade beside the cathedral square, the castle to the north-west, the stadium in the west', () => {
    // In by the canal: the landing is on the south bank, with the water north of it and the footbridge three tiles along.
    expect(at(0)).toBe('20,14');
    for (let x = 5; x <= 21; x++) for (const z of [12, 13]) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
    expect([at(3), at(6)]).toEqual(['17,14', '17,11']);
    expect(milan.map.bridges!.map((b) => b.style)).toEqual(['walk', 'iron']);
    // The arcade: four corner blocks round the cross, and nothing built on any of them.
    const corners = find('arcade');
    expect(corners.map((c) => [c.x, c.z])).toEqual([[14, 5], [16, 5], [14, 7], [16, 7]]);
    for (const c of corners) expect(map.tile(c.x, c.z)!.type).toBe('SCENERY');
    // Her is east of the arcade with the square between them, and the road comes to her front door from the square.
    expect([map.monument.x, map.monument.z]).toEqual([19, 4]);
    expect([at(61), at(62), at(63)]).toEqual(['19,6', '19,5', '19,4']);
    // Her nave lies behind her, where nothing is built and nothing walks.
    for (let z = 1; z <= 3; z++) for (let x = 18; x <= 20; x++) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('SCENERY');
    // The castle is north-west of the arcade; the road runs down its east wall and along its front, past the gate.
    const [castle] = find('castle');
    expect(castle!.x).toBeLessThan(15);
    expect(castle!.z).toBeLessThan(6);
    expect([at(19), at(21), at(27)]).toEqual(['13,2', '13,4', '7,4']);
    // The stadium is on the western edge, on its podium; the road goes round three sides of its ramp tower and climbs as it goes.
    const [stadium] = find('stadium'), [tower] = find('rampTower');
    expect(stadium!.x).toBeLessThan(castle!.x - 5);
    expect(map.tile(3, 4)!.y).toBe(1.5);
    expect([tower!.x, tower!.z]).toEqual([4, 8]);
    expect([at(34), at(36), at(38), at(40)]).toEqual(['5,9', '3,9', '3,7', '5,7']);
    expect([34, 35, 36, 37].map((i) => r.points[i]!.y)).toEqual([0, 0.5, 1, 1.5]);
    // The tram's rails are scenery ground from end to end, and the tower block stands on the northern edge.
    for (let z = TRAM_LINE.from; z <= TRAM_LINE.to; z++) expect(map.tile(TRAM_LINE.x, z)!.type, `${z}`).toBe('SCENERY');
    expect(find('bosco').every((b) => b.z === 0)).toBe(true);
  });

  test('water for the four water forms: the canal, its basin and the dock by the ramp', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const sites = map.tiles.filter((t) => t.type === 'WATER' && floats(t.x, t.z));
    expect(sites.length).toBeGreaterThanOrEqual(38);
    // Nothing floats under the footbridge or where a barge is moored.
    expect([floats(17, 12), floats(17, 13), floats(18, 13), floats(10, 12)]).toEqual([false, false, false, false]);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(20);
    }
    // Every hull sits level with whatever bank is on the camera's side of it, or below it, but for the footbridge's south head.
    for (const t of sites)
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        if (t.x + dx === 17 && t.z + dz === 14) continue;
        expect(map.tile(t.x + dx, t.z + dz)?.y ?? 0, `${t.x},${t.z}`).toBeLessThanOrEqual(t.y);
      }
    // The canal and the dock each take the one water form that needs two tiles by two.
    expect([map.floatable(13, 12, 2), map.floatable(7, 10, 2)]).toEqual([true, true]);
    // The dock has the road on three sides of it.
    const reach = (x: number, z: number, d = 2.5): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= d).length;
    expect(reach(8, 10)).toBeGreaterThanOrEqual(7);
  });

  test('strong ground and weak: a good many places see the road twice, and the corners see little', () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    // Two passes for one place: stretches of the road at least twelve tiles apart along it, both within reach.
    const passes = (x: number, z: number): number => {
      const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
      return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
    };
    // Round the arcade's cross; between the castle road and the high walk's stair; beside the square.
    for (const [x, z] of [[14, 4], [16, 4], [14, 8], [16, 8], [8, 5], [10, 6], [17, 7], [14, 10]] as const) {
      expect(map.buildable(x, z, 1), `${x},${z}`).toBe(true);
      expect(passes(x, z), `${x},${z}`).toBeGreaterThanOrEqual(2);
    }
    const twice = map.tiles.filter((t) => map.buildable(t.x, t.z, 1) && passes(t.x, t.z) >= 2).length;
    expect(twice).toBeGreaterThanOrEqual(18);
    expect(reach(6, 8)).toBeGreaterThanOrEqual(reach(22, 3) + 12);
    expect(reach(12, 14)).toBeLessThanOrEqual(2);
    // Every high tile is raised ground, on the stadium's podium or on the cathedral's steps, and overlooks the road.
    const high = map.tiles.filter((t) => t.type === 'HIGH');
    expect(high.map((t) => `${t.x},${t.z}`)).toEqual(['5,4', '5,5', '18,5', '20,5', '5,6', '20,6']);
    expect(high.every((t) => t.y >= 0.5)).toBe(true);
    expect(Math.min(...high.map((t) => reach(t.x, t.z)))).toBeGreaterThanOrEqual(5);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of milan.eggs)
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

  test('props keep off the road, off build ground and out of the water, and a good few stand inside the city', () => {
    let interior = 0;
    for (const it of milan.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe('SCENERY');
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(20);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of milan.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    // The barges are the map's reefs: each lies in the canal.
    for (const [x, z] of milan.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
  });

  test('world rules and words: Storm shrugged off, Frost feared, Fashion Week as the stage event, nothing left unnamed', () => {
    expect(milan.shrugsOff).toBe('storm');
    expect(milan.fears).toBe('frost');
    expect(milan.stageEvent).toBe('fashionWeek');
    expect([milan.miniBoss.id, milan.boss.id]).toEqual(['runawayTram', 'oldSerpent']);
    const sim = sandbox('milan');
    const e = spawn(sim, 'soldier');
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'frost', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'storm', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['runawayTram', 'oldSerpent', 'allAboard', 'swallow', 'crossroads', 'fashionWeek']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { milan: Record<string, unknown> }; enemy: { milan: Record<string, string> }; egg: { milan: Record<string, { name: string; note: string }> }; card: { boss: { ability: Record<string, string> } }; track: Record<string, string> };
    expect(Object.keys(words.enemy.milan).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.milan).sort()).toEqual(milan.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.milan)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['milan-calm']).toBe(words.world.milan.title);
    for (const a of [...milan.miniBoss.abilities, ...milan.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers.
    const note = (words.world.milan.event as { note: string }).note;
    for (const n of [FASHION.lights, TURN, FASHION.warn, Math.round(FASHION.strut * 100)]) expect(note, String(n)).toContain(String(n));
  });

  test('the curiosity at the stadium: a bracelet of thirteen beads, kept to the stadium, and its words are these and no more', () => {
    // All three of its hiding places are on the stadium's podium or the shelf beside the ramp.
    const [bracelet] = milan.eggs;
    expect(bracelet.id).toBe('milan.bracelet');
    for (const s of bracelet.spots) {
      expect(s.x).toBeLessThan(5);
      expect(map.tile(Math.round(s.x), Math.round(s.z))!.y).toBeGreaterThanOrEqual(1);
    }
    const words = (en as { egg: { milan: Record<string, { name: string; note: string }> } }).egg.milan.bracelet!;
    expect(words.name).toBe('The Friendship Bracelet');
    expect(words.note).toBe('Thirteen beads on a bit of elastic, the kind that gets traded at the stadium gate. Two nights in July, and the place has not been as loud since.');
  });
});

describe('Fashion Week (stage event)', () => {
  /** A sandbox with the lights off: two walkers on the road, one of them slowed and one hurried, a pigeon overhead and the tram. */
  const scene = () => {
    const sim = sandbox('milan');
    const slowed = spawn(sim, 'soldier', 20), hurried = spawn(sim, 'runner', 30), plain = spawn(sim, 'brute', 40);
    const pigeon = spawn(sim, 'flyer', 5), tram = spawn(sim, 'miniBoss', 10);
    pace(0.1, slowed, hurried, plain, pigeon, tram);
    // The tram is not here to pick anybody up.
    tram.abilities[0]!.next = 1e9;
    const slow = (): void => {
      for (const e of [slowed, pigeon, tram]) sim.applySlow(e, 'test', 0.5, 60);
    };
    slow();
    hurried.speedMul = 2;
    hurried.speedUntil = sim.tick + 60 * 60;
    return { sim, slowed, hurried, plain, pigeon, tram };
  };

  test('called by hand: 4 s of warning, then everybody on foot struts at 85% of their own pace for 9 s, slowed or hurried or neither', () => {
    const { sim, slowed, hurried, plain, pigeon, tram } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'fashionWeek');
    expect(warn.length).toBe(1);
    expect(warn[0]!.v).toBe(FASHION.warn);
    // The warning is given at the arcade's cross.
    expect([warn[0]!.x, warn[0]!.z]).toEqual([15, 6]);
    run(sim, FASHION.warn - 0.1);
    // The lights are warming but they are not on: a slow still bites and a hurry still hurries.
    expect(runwayLit(sim)).toBe(false);
    expect(runwayLevel(sim)).toBeGreaterThan(0.4);
    expect(sim.speedOf(slowed)).toBeCloseTo(0.05);
    expect(sim.speedOf(hurried)).toBeCloseTo(0.2);
    expect(fx(sim, 'stageEvent', 'fashionWeek').length).toBe(0);
    run(sim, 0.2);
    expect(runwayLit(sim)).toBe(true);
    expect(runwayLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'fashionWeek').length).toBe(1);
    for (const e of [slowed, hurried, plain]) expect(sim.speedOf(e), e.kind).toBeCloseTo(0.1 * FASHION.strut);
    // A pigeon does not do catwalks, and nobody tells the tram how to walk: both are still slowed.
    expect([struts(pigeon), struts(tram)]).toEqual([false, false]);
    expect(sim.speedOf(pigeon)).toBeCloseTo(0.05);
    expect(sim.speedOf(tram)).toBeCloseTo(0.1 * (1 - 0.5 * (1 - tram.resist)) || 0.05, 1);
    // A new slow laid on in the middle of the show does not bite either.
    sim.applySlow(plain, 'again', 0.6, 5);
    run(sim, 1);
    expect(sim.speedOf(plain)).toBeCloseTo(0.1 * FASHION.strut);
    // They can still be stopped dead, and they are no safer for strutting.
    sim.freeze(slowed, 2);
    expect(sim.speedOf(slowed)).toBe(0);
    sim.stun(plain, 1, true);
    expect(sim.speedOf(plain)).toBe(0);
    const here = hurried.dist;
    sim.knockback(hurried, 1, false, true);
    expect(hurried.dist).toBeCloseTo(here - 1);
    expect(sim.damage(hurried, 10, 'arcane', undefined, null)).toBeGreaterThan(0);
  });

  test('when the lights go down a slow that is still on bites again, and a hurry has been forgotten', () => {
    const { sim, slowed, hurried } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, FASHION.warn + FASHION.lights - 0.1);
    expect(runwayLit(sim)).toBe(true);
    expect(sim.speedOf(slowed)).toBeCloseTo(0.1 * FASHION.strut);
    expect(fx(sim, 'fx', 'lightsDown').length).toBe(0);
    run(sim, 0.2);
    expect(runwayLit(sim)).toBe(false);
    expect(runwayLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'lightsDown').length).toBe(1);
    expect(sim.speedOf(slowed)).toBeCloseTo(0.05);
    expect(sim.speedOf(hurried)).toBeCloseTo(0.1);
  });

  test('one that is warming up is not called twice; one that is on runs a whole turn more', () => {
    const { sim, plain } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'fashionWeek').length).toBe(1);
    run(sim, 2 + 5);
    expect(runwayLit(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'fashionWeek').length).toBe(1);
    // Five seconds in with four to go, and now nine more from here.
    run(sim, FASHION.lights - 0.5);
    expect(runwayLit(sim)).toBe(true);
    expect(sim.speedOf(plain)).toBeCloseTo(0.1 * FASHION.strut);
    run(sim, 1);
    expect(runwayLit(sim)).toBe(false);
    expect(sim.speedOf(plain)).toBeCloseTo(0.1);
  });

  /** A real wave with one slowed walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('milan');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    sim.applySlow(walker, 'test', 0.5, 600);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'fashionWeek').length, fx(sim, 'stageEvent', 'fashionWeek').length];

  test('it keeps time with the wave: a plain road for 20 s, 4 s of warning, lights for 9, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, FASHION.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, FASHION.calm + 0.2).sim)).toEqual([1, 0]);
    const lit = wave(2, FASHION.calm + FASHION.warn + 0.5);
    expect(count(lit.sim)).toEqual([1, 1]);
    expect(lit.sim.speedOf(lit.walker)).toBeCloseTo(0.001 * FASHION.strut);
    // And again a turn later.
    const again = wave(4, TURN + FASHION.calm + FASHION.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(again.sim.speedOf(again.walker)).toBeCloseTo(0.001 * FASHION.strut);
    expect(TURN).toBe(33);
    expect(FASHION.fromWave).toBe(2);
  });

  test('between waves the lights are off, the same seed gives the same show, and nowhere else has a runway to light', () => {
    const sim = sandbox('milan');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + FASHION.calm + FASHION.warn + 2);
    expect(runwayLit(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(runwayLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('milan', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 14, 4);
      build(s, 'frost', 16, 8);
      build(s, 'tide', 7, 10);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    fashionWeek.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.showFrom).toBeUndefined();
  });
});

describe('The Runaway Tram', () => {
  /** The tram standing on the castle road with walkers round it: four close, one a little further, one far off, and a pigeon. */
  const scene = () => {
    const sim = sandbox('milan');
    const tram = spawn(sim, 'miniBoss', 24);
    tram.baseSpeed = 0;
    tram.hp = tram.maxHp = 1e7;
    const near = [23.6, 24.4, 23.2, 24.8].map((d) => spawn(sim, 'soldier', d));
    const fifth = spawn(sim, 'brute', 22.2), far = spawn(sim, 'runner', 12), pigeon = spawn(sim, 'flyer', 24);
    pace(0, ...near, fifth, far);
    pigeon.baseSpeed = 0;
    return { sim, tram, near, fifth, far, pigeon };
  };
  const bell = milan.miniBoss.abilities[0]!;

  test('armoured, and no shove moves it; it can still be frozen where it stands', () => {
    const { sim, tram } = scene();
    expect([milan.miniBoss.defence, milan.miniBoss.immuneKnockback]).toEqual(['armour', true]);
    expect(sim.damage(tram, 10, 'physical', undefined, null)).toBeCloseTo(5);
    const here = tram.dist;
    sim.knockback(tram, 2);
    expect(tram.dist).toBe(here);
    tram.baseSpeed = 1;
    sim.freeze(tram, 4);
    expect(sim.speedOf(tram)).toBe(0);
  });

  test('All Aboard every 9 s: after 2 s of bell the four walkers nearest it get on, and nothing can reach them', () => {
    const { sim, tram, near, fifth, far, pigeon } = scene();
    expect([bell.every, bell.telegraph, bell.params.count, bell.params.seats, bell.params.range]).toEqual([9, 2, 4, 12, 2.2]);
    const coins = sim.coins, kills = sim.stats.kills;
    run(sim, 9.1);
    expect(fx(sim, 'bossTelegraph', 'allAboard').length).toBe(1);
    expect(aboard(tram)).toBe(0);
    run(sim, 2);
    expect(aboard(tram)).toBe(4);
    // Nearest first: the four soldiers, and not the Brute a step further off.
    expect(near.map((e) => e.dead)).toEqual([true, true, true, true]);
    expect([fifth.dead, far.dead, pigeon.dead]).toEqual([false, false, false]);
    expect(fx(sim, 'fx', 'boarded').map((e) => e.id).sort()).toEqual(near.map((e) => e.id).sort());
    const stop = fx(sim, 'fx', 'allAboard');
    expect([stop[0]!.v, stop[0]!.x2]).toEqual([4, 4]);
    // Nobody was killed and nobody was paid; nobody reached Her.
    expect([sim.coins, sim.stats.kills, sim.stats.leaks]).toEqual([coins, kills, 0]);
    expect(sim.enemies.filter((e) => !e.dead).length).toBe(4);
    // At the next stop the Brute is the only one left in reach.
    run(sim, 11);
    expect(aboard(tram)).toBe(5);
    expect(fifth.dead).toBe(true);
  });

  test('it seats twelve and no more', () => {
    const { sim, tram } = scene();
    for (let i = 0; i < 12; i++) pace(0, spawn(sim, 'runner', 23.5 + (i % 5) * 0.2));
    run(sim, 11.1 + 11 + 11);
    expect(aboard(tram)).toBe(12);
    run(sim, 11);
    expect(aboard(tram)).toBe(12);
    expect(fx(sim, 'fx', 'allAboard').map((e) => e.v)).toEqual([4, 4, 4, 0]);
  });

  test('wrecked, it sets them down where it stood, a step apart, with the health they got on with', () => {
    const { sim, tram, near } = scene();
    near[0]!.hp = near[0]!.maxHp = 500;
    near[0]!.hp = 123;
    run(sim, 11.1);
    expect(aboard(tram)).toBe(4);
    const kills = sim.stats.kills;
    sim.kill(tram, null);
    expect(tram.dead).toBe(true);
    const off = sim.enemies.filter((e) => !e.dead && e.kind === 'soldier');
    expect(off.length).toBe(4);
    expect(off.map((e) => Math.round((24 - e.dist) * 10) / 10)).toEqual([0.4, 0.8, 1.2, 1.6]);
    expect(off.filter((e) => e.hp === 123).length).toBe(1);
    expect(off.every((e) => e.bounty > 0 && e.lifeCost > 0)).toBe(true);
    expect(fx(sim, 'fx', 'setDown')[0]!.v).toBe(4);
    // One kill: the tram. Its passengers are back on the road and still to be dealt with.
    expect(sim.stats.kills).toBe(kills + 1);
    run(sim, 0.4);
    expect(sim.speedOf(off[0]!)).toBe(0);
  });

  test('if it gets there, they get off two tiles short of Her; and a stun while the bell rings keeps the doors shut', () => {
    const { sim, tram } = scene();
    run(sim, 11.1);
    expect(aboard(tram)).toBe(4);
    // Carried to the end of the line.
    const len = sim.map.routes[tram.route]!.length;
    tram.dist = len - bell.params.terminus! - 0.5;
    tram.baseSpeed = 1;
    tram.abilities[0]!.next = 1e9;
    run(sim, 0.4);
    expect(aboard(tram)).toBe(4);
    run(sim, 0.2);
    expect(aboard(tram)).toBe(0);
    expect(fx(sim, 'fx', 'setDown').length).toBe(1);
    expect(sim.enemies.filter((e) => !e.dead && e.kind === 'soldier').length).toBe(4);
    expect(bell.params.terminus).toBe(2);

    const again = scene();
    run(again.sim, 9.5);
    expect(fx(again.sim, 'bossTelegraph', 'allAboard').length).toBe(1);
    // While the bell rings it stands still.
    again.tram.baseSpeed = 1;
    expect(again.sim.speedOf(again.tram)).toBe(0);
    again.sim.stun(again.tram, 0.5, true);
    expect(fx(again.sim, 'bossAbility', 'cancel:allAboard').length).toBe(1);
    run(again.sim, 3);
    expect(aboard(again.tram)).toBe(0);
    expect(again.near.every((e) => !e.dead)).toBe(true);
    expect(practiceBoss('runawayTram')!.missing).toEqual([]);
  });
});

describe('The Serpent of the Old Arms', () => {
  const scene = (dist = 24) => {
    const sim = sandbox('milan');
    const boss = spawn(sim, 'boss', dist);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, boss };
  };
  const ability = (type: string) => milan.boss.abilities.find((a) => a.type === type)!;
  const cross = ability('crossroads');
  /** A serpent walking up to the cross for the first or the second time, a tile short of it, at a tile a second. */
  const coming = (visit: 1 | 2) => {
    const { sim, boss } = scene((visit === 1 ? CROSS.first : CROSS.second) - 1);
    boss.baseSpeed = 1;
    // It is not hungry in these.
    boss.abilities[0]!.next = 1e9;
    if (visit === 2) boss.abilities[1]!.n.stage = 2;
    return { sim, boss };
  };

  test('warded, and no shove moves it; a rewind still takes it back, and it can be frozen', () => {
    const { sim, boss } = scene();
    expect([milan.boss.defence, milan.boss.immuneKnockback, milan.boss.immuneFrost]).toEqual(['ward', true, false]);
    expect(sim.damage(boss, 10, 'arcane', undefined, null)).toBeCloseTo(5);
    expect(sim.damage(boss, 10, 'physical', undefined, null)).toBeCloseTo(15);
    const here = boss.dist;
    sim.knockback(boss, 2, false, true);
    expect(boss.dist).toBe(here);
    sim.knockback(boss, 2, true, true);
    expect(boss.dist).toBe(here - 2);
    boss.baseSpeed = 1;
    sim.freeze(boss, 4);
    expect(sim.speedOf(boss)).toBe(0);
  });

  test('Swallow every 9 s: after 1.5 s the walker nearest it within 2.5 tiles is gone, and 4% of its health comes back', () => {
    const { sim, boss } = scene();
    const eat = ability('swallow');
    expect([eat.every, eat.telegraph, eat.params.range, eat.params.heal]).toEqual([9, 1.5, 2.5, 0.04]);
    boss.hp = boss.maxHp * 0.5;
    const meal = spawn(sim, 'soldier', 23), next = spawn(sim, 'brute', 22), far = spawn(sim, 'runner', 12), pigeon = spawn(sim, 'flyer', 24);
    pace(0, meal, next, far);
    pigeon.baseSpeed = 0;
    const coins = sim.coins, kills = sim.stats.kills;
    run(sim, 9.1);
    expect(fx(sim, 'bossTelegraph', 'swallow').length).toBe(1);
    expect(meal.dead).toBe(false);
    run(sim, 1.5);
    expect([meal.dead, next.dead, far.dead, pigeon.dead]).toEqual([true, false, false, false]);
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.54);
    const gulp = fx(sim, 'fx', 'swallow');
    expect(gulp[0]!.v).toBeCloseTo(boss.maxHp * 0.04);
    expect([gulp[0]!.x2, gulp[0]!.z2]).toEqual([meal.x, meal.z]);
    // Nobody is paid for what it eats.
    expect([sim.coins, sim.stats.kills]).toEqual([coins, kills]);
    // Then the Brute; and then, with nobody in reach, it goes hungry and nothing is mended.
    run(sim, 10.5);
    expect(next.dead).toBe(true);
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.58);
    run(sim, 10.5);
    expect(far.dead).toBe(false);
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.58);
    expect(fx(sim, 'fx', 'swallow').map((e) => e.v > 0)).toEqual([true, true, false]);
    // It never mends past whole.
    boss.hp = boss.maxHp * 0.99;
    pace(0, spawn(sim, 'soldier', 23));
    run(sim, 10.5);
    expect(boss.hp).toBe(boss.maxHp);
  });

  test('The Crossroads, first visit, left in peace: it tastes the air for 3 s and takes the short way, straight on for the cathedral', () => {
    const { sim, boss } = coming(1);
    expect([cross.params.first, cross.params.second, cross.params.pause, cross.params.harm]).toEqual([13, 57, 3, 0.05]);
    run(sim, 0.9);
    expect(tasting(boss)).toBe(false);
    run(sim, 0.2);
    // It has stopped on the cross.
    expect(tasting(boss)).toBe(true);
    expect(fx(sim, 'bossTelegraph', 'crossroads').length).toBe(1);
    expect(fx(sim, 'fx', 'tasting')[0]!.v).toBe(1);
    expect(sim.speedOf(boss)).toBe(0);
    expect([Math.round(boss.x), Math.round(boss.z)]).toEqual([15, 6]);
    expect(boss.dist).toBeLessThan(CROSS.first + 0.1);
    run(sim, 2.8);
    expect(tasting(boss)).toBe(true);
    expect(fx(sim, 'fx', 'shortCut').length).toBe(0);
    run(sim, 0.3);
    // The same tile, forty-four tiles further along the road.
    expect(tasting(boss)).toBe(false);
    const cut = fx(sim, 'fx', 'shortCut');
    expect(cut.length).toBe(1);
    expect(cut[0]!.v).toBe(44);
    expect(fx(sim, 'bossAbility', 'crossroads').length).toBe(1);
    expect(boss.dist).toBeGreaterThanOrEqual(CROSS.second);
    expect(boss.dist).toBeLessThan(CROSS.second + 0.3);
    run(sim, 1.5);
    // East, towards Her, and it does not stop at the cross again.
    expect(boss.x).toBeGreaterThan(16);
    expect(boss.z).toBe(6);
    expect(fx(sim, 'bossTelegraph', 'crossroads').length).toBe(1);
  });

  test('first visit, disturbed: a freeze, a stun, a rewind or a twentieth of its health each sends it the long way round', () => {
    const disturb: Record<string, (sim: Sim, boss: Enemy) => void> = {
      freeze: (sim, boss) => sim.freeze(boss, 1),
      stun: (sim, boss) => sim.stun(boss, 0.5, true),
      rewind: (sim, boss) => sim.knockback(boss, 0.5, true, true),
      harm: (_sim, boss) => { boss.hp -= boss.maxHp * 0.05; },
    };
    for (const [name, how] of Object.entries(disturb)) {
      const { sim, boss } = coming(1);
      run(sim, 2);
      expect(tasting(boss), name).toBe(true);
      how(sim, boss);
      run(sim, 0.1);
      expect(tasting(boss), name).toBe(false);
      expect(fx(sim, 'bossAbility', 'cancel:crossroads').length, name).toBe(1);
      expect(fx(sim, 'fx', 'longWay').length, name).toBe(1);
      run(sim, 3);
      // North, up the arcade, like anybody else; and no short cut.
      expect(boss.x, name).toBe(15);
      expect(boss.z, name).toBeLessThan(5.5);
      expect(boss.dist, name).toBeLessThan(CROSS.first + 5);
      expect(fx(sim, 'fx', 'shortCut').length, name).toBe(0);
    }
    // A scratch is not enough.
    const { sim, boss } = coming(1);
    run(sim, 2);
    boss.hp -= boss.maxHp * 0.04;
    run(sim, 2.2);
    expect(fx(sim, 'fx', 'shortCut').length).toBe(1);
  });

  test('second visit: left in peace it goes on to Her; frozen, stunned or set back it takes the wrong turning and goes round again, once', () => {
    const calm = coming(2);
    run(calm.sim, 1.1);
    expect(tasting(calm.boss)).toBe(true);
    expect(fx(calm.sim, 'fx', 'tasting')[0]!.v).toBe(2);
    // Harm alone does not turn it this time.
    calm.boss.hp -= calm.boss.maxHp * 0.3;
    run(calm.sim, 3.5);
    expect(tasting(calm.boss)).toBe(false);
    expect(fx(calm.sim, 'fx', 'wrongTurning').length).toBe(0);
    expect(calm.boss.x).toBeGreaterThan(15);
    expect(calm.boss.dist).toBeGreaterThan(CROSS.second);

    const { sim, boss } = coming(2);
    run(sim, 2);
    sim.stun(boss, 0.5, true);
    run(sim, 0.1);
    const turn = fx(sim, 'fx', 'wrongTurning');
    expect(turn.length).toBe(1);
    expect(turn[0]!.v).toBe(44);
    expect(boss.dist).toBeGreaterThanOrEqual(CROSS.first);
    expect(boss.dist).toBeLessThan(CROSS.first + 0.3);
    run(sim, 3);
    // North again, up the arcade, with the castle and the stadium still to walk.
    expect(boss.x).toBe(15);
    expect(boss.z).toBeLessThan(5.5);
    // It has learnt: the next time it comes to the cross it walks straight over it.
    boss.dist = CROSS.second - 0.5;
    sim.map.posAt(boss.route, boss.dist, boss);
    run(sim, 2);
    expect(boss.dist).toBeGreaterThan(CROSS.second + 1);
    expect(fx(sim, 'bossTelegraph', 'crossroads').length).toBe(1);
  });

  test('set down beyond the cross it never stops; a rewind after the short cut takes it back to walk the long way; and the cross stays in Milan', () => {
    const past = scene(CROSS.first + 3);
    past.boss.baseSpeed = 1;
    past.boss.abilities[0]!.next = 1e9;
    run(past.sim, 3);
    expect(fx(past.sim, 'bossTelegraph', 'crossroads').length).toBe(0);

    const { sim, boss } = coming(1);
    run(sim, 4.3);
    expect(fx(sim, 'fx', 'shortCut').length).toBe(1);
    sim.rewindTo(boss, 3);
    // Back where it stood three seconds ago: on the cross, the first time.
    expect(boss.dist).toBeLessThan(CROSS.first + 0.1);
    run(sim, 3);
    expect(boss.x).toBe(15);
    expect(boss.z).toBeLessThan(5.5);
    expect(fx(sim, 'bossTelegraph', 'crossroads').length).toBe(1);

    const visiting = practiceBoss('oldSerpent')!;
    expect(visiting.missing).toEqual(['crossroads']);
    expect(visiting.def.abilities.map((a) => a.type)).toEqual(['swallow']);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('milan', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('milan', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
