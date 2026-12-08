import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { TOWERS, towerStats } from '../../src/data/towers';
import { WORLD_IDS } from '../../src/data/types';
import { CURRENT, atlantis } from '../../src/data/worlds/atlantis';
import { en } from '../../src/i18n/en';
import { currentFlow, currentState, inColonnade, theCurrent } from '../../src/sim/events/atlantis';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import { sec, type Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = CURRENT.calm + CURRENT.warn + CURRENT.flow;
/** Somebody who neither walks anywhere worth mentioning nor dies. */
const still = (...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = 0.001;
    e.hp = e.maxHp = 1e9;
  }
};

describe('Atlantis map', () => {
  const map = new GameMap(atlantis.map);
  const r = map.groundRoutes[0]!;

  test('the twelfth world: tier 11, after India and the last of the further shores, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('atlantis')).toBe(11);
    expect(WORLD_IDS[10]).toBe('india');
    // The cities come after it (.claude/rules/worlds-and-maps.md); nothing before it moved.
    expect(WORLD_IDS.slice(12)).toEqual(['copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown']);
    expect(WORLD_BALANCE.atlantis.bossHealth).toBeGreaterThan(WORLD_BALANCE.kanagawa.bossHealth);
    expect(atlantis.unlocks).toEqual([]);
  });

  test("the owner's limit: one bridge, three levels, one road that only ever climbs and crosses itself once, on the arch", () => {
    const s = mapStats(map);
    expect(s.routes.colonnade).toBe(57);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(63);
    expect(s.high).toBeGreaterThanOrEqual(8);
    expect(wideRoad(map)).toEqual([]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 2]);
    // The one half level is the stair out of the cut; the arch climbs the other unit.
    expect(land.filter((t) => t.y === 0.5).map((t) => `${t.x},${t.z}`)).toEqual(['11,4']);
    expect(map.monument.y).toBe(2);
    for (let i = 1; i < r.points.length; i++) {
      const d = r.points[i]!.y - r.points[i - 1]!.y;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(0.5);
    }
    // The road visits one tile twice and no other: (10, 7), first on the floor of the cut and then on the arch above it.
    const visits = new Map<string, number[]>();
    r.points.forEach((p, i) => visits.set(`${p.x},${p.z}`, [...(visits.get(`${p.x},${p.z}`) ?? []), i]));
    expect([...visits].filter(([, at]) => at.length > 1)).toEqual([['10,7', [22, 38]]]);
    expect([r.deck[22], r.deck[38]]).toEqual([false, true]);
    expect(r.points[38]!.y - r.points[22]!.y).toBeGreaterThanOrEqual(1.5);
    // The arch: four deck tiles, over the ring canal, the road, and the bank under the citadel's wall.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'PATH', 'SCENERY']);
    // Fifteen corners between the sea gate and Her: a squared spiral, not an S.
    expect(atlantis.map.routes.colonnade!.length).toBe(17);
  });

  test('the Colonnade is fourteen tiles of the road: from the head of the stair round the island and over the arch to the citadel', () => {
    const street = r.points.slice(CURRENT.from, CURRENT.to + 1);
    expect(street.length).toBe(14);
    expect([CURRENT.from, CURRENT.to]).toEqual([27, 40]);
    // The march walks it from the stair's head to the far end of the arch, so "with the march" is that way.
    expect([street[0]!.x, street[0]!.z, street[13]!.x, street[13]!.z]).toEqual([12, 4, 8, 7]);
    // It turns twice on the island, and its last four tiles before the citadel are the arch.
    expect(street.map((p) => `${p.x},${p.z}`).join(' ')).toBe('12,4 13,4 14,4 15,4 15,5 15,6 15,7 14,7 13,7 12,7 11,7 10,7 9,7 8,7');
    expect(r.deck.slice(CURRENT.from, CURRENT.to + 1).filter(Boolean).length).toBe(4);
    for (const p of street.slice(0, 9)) expect(p.y).toBe(1);
    expect(street[13]!.y).toBe(2);
    // Nothing off the island but the arch is in it: not the stair below it, not the citadel's road beyond.
    expect(r.points[CURRENT.from - 1]!.y).toBe(0.5);
    expect(r.deck[CURRENT.to]).toBe(false);
  });

  test('deep water: the ring canal on three sides of the island for the four water forms to ride, none of it at the rim, and more than a quarter of all sites', () => {
    const floats = (x: number, z: number): boolean => map.floatable(x, z, 1);
    const water = map.tiles.filter((t) => t.type === 'WATER');
    const sites = water.filter((t) => floats(t.x, t.z));
    expect(sites.length).toBe(24);
    for (const [x, z] of [[11, 5], [11, 8], [12, 9], [14, 10], [18, 9], [18, 5]] as const) expect(floats(x, z), `${x},${z}`).toBe(true);
    // Nothing rides under the arch, behind it, or under the island's wall where the camera cannot see a hull.
    for (const [x, z] of [[11, 7], [12, 7], [11, 6], [12, 5], [12, 6], [12, 8]] as const) expect(floats(x, z), `${x},${z}`).toBe(false);
    // The stage pours water off any tile whose near neighbour is missing; under the sea there must be no such fall.
    for (const t of water) for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(map.tile(t.x + dx, t.z + dz)?.type ?? 'VOID', `${t.x},${t.z}`).not.toBe('VOID');
    // Every rider sits level with its banks on the camera's side, so no hull is hidden.
    for (const t of sites) for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(map.tile(t.x + dx, t.z + dz)!.y, `${t.x},${t.z}`).toBe(t.y);
    const land = map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').length;
    expect(sites.length / (sites.length + land)).toBeGreaterThan(0.25);
    for (const id of ['archer', 'frost', 'bell', 'tide'] as const) {
      const range = towerStats(TOWERS[id], 0, true).range ?? 3;
      const near = sites.filter((t) => r.points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= Math.min(range, 2.5)));
      expect(near.length, id).toBeGreaterThanOrEqual(20);
    }
    // The ring canal is wide enough along the front for the one water form that needs two tiles by two.
    expect(map.floatable(13, 9, 2)).toBe(true);
  });

  test("strong ground and weak: a tile in the citadel's court has the road on three sides, the corner behind the sea gate sees little", () => {
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    expect(map.buildable(7, 7, 1)).toBe(true);
    expect(map.buildable(19, 6, 1)).toBe(true);
    expect(reach(7, 7)).toBeGreaterThanOrEqual(12);
    expect(reach(7, 7)).toBeGreaterThanOrEqual(reach(19, 6) + 3);
    // Two passes for one place: the bank of the cut has the road beside it and the road on the wall above it.
    const passes = (x: number, z: number): number => {
      const near = r.points.map((p, i) => (Math.hypot(p.x - x, p.z - z) <= 2.5 ? i : -1)).filter((i) => i >= 0);
      return near.filter((i, k) => k === 0 || i - near[k - 1]! >= 12).length;
    };
    expect(map.buildable(9, 9, 1)).toBe(true);
    expect(passes(9, 9)).toBe(2);
    // And a hull in the canal has the front road on one side and the Colonnade on the other.
    expect(map.floatable(14, 9, 1)).toBe(true);
    expect(passes(14, 9)).toBe(2);
    // Every marble slab overlooks a good stretch of the road.
    expect(Math.min(...map.tiles.filter((t) => t.type === 'HIGH').map((t) => reach(t.x, t.z)))).toBeGreaterThanOrEqual(5);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of atlantis.eggs)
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

  test('props keep off the road, off build ground and out of the deep, and a good few stand inside the island', () => {
    let interior = 0;
    for (const it of atlantis.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe('SCENERY');
      if (it.z >= 2 && it.z <= 12 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(20);
    // The map-wide dressing is anchored on Her tile, where it claims no water.
    for (const it of atlantis.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
  });

  test('world rules and words: Tide shrugged off, Sun feared, The Current as the stage event, nothing left unnamed', () => {
    expect(atlantis.shrugsOff).toBe('tide');
    expect(atlantis.fears).toBe('sun');
    expect(atlantis.stageEvent).toBe('theCurrent');
    expect([atlantis.miniBoss.id, atlantis.boss.id]).toEqual(['lanternjaw', 'drownedColossus']);
    const sim = sandbox('atlantis');
    const e = spawn(sim, 'soldier');
    e.hp = e.maxHp = 1e6;
    expect(sim.damage(e, 10, 'elemental', 'sun', null)).toBeCloseTo(14);
    expect(sim.damage(e, 10, 'elemental', 'tide', null)).toBeCloseTo(6);
    const text = JSON.stringify(en);
    for (const key of ['lanternjaw', 'drownedColossus', 'falseLight', 'riptide', 'unmoved', 'coralMend', 'currentWith', 'currentAgainst']) expect(text, key).toContain(`"${key}"`);
    const words = en as { world: { atlantis: Record<string, unknown> }; enemy: { atlantis: Record<string, string> }; egg: { atlantis: Record<string, unknown> }; card: { boss: { ability: Record<string, string> } } };
    expect(Object.keys(words.enemy.atlantis).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.atlantis).sort()).toEqual(atlantis.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.atlantis)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her']));
    for (const a of [...atlantis.miniBoss.abilities, ...atlantis.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // The note on the briefing gives the stage event's own numbers.
    const note = (words.world.atlantis.event as { note: string }).note;
    for (const n of [CURRENT.flow, TURN, CURRENT.warn, Math.round(CURRENT.hurry * 100), Math.round(CURRENT.drag * 100)]) expect(note, String(n)).toContain(String(n));
  });
});

describe('The Current (stage event)', () => {
  /** A sandbox in still water with a walker on the Colonnade, one on its arch, one under it, one on the front road and one swimming over. */
  const scene = () => {
    const sim = sandbox('atlantis');
    const onStreet = spawn(sim, 'soldier', 30), onArch = spawn(sim, 'brute', 37.5), onSand = spawn(sim, 'soldier', 11), over = spawn(sim, 'flyer', 3);
    // And one on the floor of the cut, directly under the arch: the same tile as the Colonnade, a level below it.
    const under = spawn(sim, 'soldier', 22);
    still(onStreet, onArch, onSand, over, under);
    return { sim, onStreet, onArch, onSand, over, under };
  };

  test('called by hand: a 4 s warning, then everyone on the Colonnade is carried 30% faster for 9 s, and nobody else', () => {
    const { sim, onStreet, onArch, onSand, over, under } = scene();
    expect([inColonnade(onStreet), inColonnade(onArch), inColonnade(onSand), inColonnade(over), inColonnade(under)]).toEqual([true, true, false, false, false]);
    expect([under.x, under.z, Math.round(onArch.x), onArch.z]).toEqual([10, 7, 11, 7]);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'currentWith');
    expect(warn.length).toBe(1);
    expect(warn[0]!.v).toBe(CURRENT.warn);
    // The warning says which way: x2 is +1 with the march.
    expect(warn[0]!.x2).toBe(1);
    run(sim, CURRENT.warn - 0.1);
    // Still gathering: the arrows are out but nobody is carried yet.
    expect(currentFlow(sim)).toBe(0);
    expect(currentState(sim)).toMatchObject({ dir: 1, running: false });
    expect(currentState(sim).level).toBeGreaterThan(0.9);
    expect(sim.speedOf(onStreet)).toBeCloseTo(0.001);
    expect(fx(sim, 'stageEvent', 'currentWith').length).toBe(0);
    run(sim, 0.2);
    expect(currentFlow(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'currentWith').length).toBe(1);
    expect(sim.speedOf(onStreet)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    expect(sim.speedOf(onArch)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    expect(sim.speedOf(onSand)).toBeCloseTo(0.001);
    expect(sim.speedOf(under)).toBeCloseTo(0.001);
    expect(sim.speedOf(over)).toBeCloseTo(0.001);
    run(sim, CURRENT.flow);
    expect(currentFlow(sim)).toBe(0);
    expect(currentState(sim)).toEqual({ dir: 0, level: 0, running: false });
    expect(sim.speedOf(onStreet)).toBeCloseTo(0.001);
  });

  test('one that is gathering is not called twice; one that is running is held for a whole turn more', () => {
    const { sim, onStreet } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(1);
    run(sim, 2 + 6);
    expect(currentFlow(sim)).toBe(1);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(1);
    // Six seconds in with three to go, and now nine more from here.
    run(sim, CURRENT.flow - 0.5);
    expect(currentFlow(sim)).toBe(1);
    expect(sim.speedOf(onStreet)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    run(sim, 1);
    expect(currentFlow(sim)).toBe(0);
  });

  /** A real wave with one walker on the Colonnade who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('atlantis');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30), boss = sim.spawnEnemy('boss', 0, 31);
    still(walker, boss);
    run(sim, seconds - 0.1);
    return { sim, walker, boss };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'currentWith').length, fx(sim, 'stageEvent', 'currentWith').length, fx(sim, 'stageEventWarn', 'currentAgainst').length, fx(sim, 'stageEvent', 'currentAgainst').length];

  test('it keeps time with the wave: still for 15 s, warning for 4, running for 9, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0, 0, 0]);
    expect(count(wave(2, CURRENT.calm - 0.2).sim)).toEqual([0, 0, 0, 0]);
    expect(count(wave(2, CURRENT.calm + 0.2).sim)).toEqual([1, 0, 0, 0]);
    expect(count(wave(2, CURRENT.calm + CURRENT.warn + 0.2).sim)).toEqual([1, 1, 0, 0]);
    expect(TURN).toBe(28);
    expect(CURRENT.fromWave).toBe(2);
  });

  test('it turns about every time: with the march first, then against it, when walkers lean into it 35% slower', () => {
    const second = wave(4, TURN + CURRENT.calm + CURRENT.warn + 1);
    expect(count(second.sim)).toEqual([1, 1, 1, 1]);
    expect(currentFlow(second.sim)).toBe(-1);
    expect(fx(second.sim, 'stageEventWarn', 'currentAgainst')[0]!.x2).toBe(-1);
    expect(second.sim.speedOf(second.walker)).toBeCloseTo(0.001 * (1 - CURRENT.drag));
    // And with it again the time after.
    const third = wave(9, 2 * TURN + CURRENT.calm + CURRENT.warn + 1);
    expect(count(third.sim)).toEqual([2, 2, 1, 1]);
    expect(currentFlow(third.sim)).toBe(1);
    expect(third.sim.speedOf(third.walker)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
  });

  test('a current called while the water runs against the march turns it: a fresh warning, then with the march', () => {
    const { sim, walker } = wave(4, TURN + CURRENT.calm + CURRENT.warn + 1);
    expect(currentFlow(sim)).toBe(-1);
    theCurrent.trigger(sim);
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(2);
    run(sim, 0.1);
    // While it turns, nothing runs.
    expect(currentFlow(sim)).toBe(0);
    expect(sim.speedOf(walker)).toBeCloseTo(0.001);
    run(sim, CURRENT.warn);
    expect(currentFlow(sim)).toBe(1);
    expect(sim.speedOf(walker)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
  });

  test('between waves the water is still, the same seed gives the same water, and nowhere else has a current to call', () => {
    const sim = sandbox('atlantis');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + CURRENT.calm + CURRENT.warn + 2);
    expect(currentFlow(sim)).toBe(1);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(sim.waveIndex).toBe(2);
    expect(currentState(sim).level).toBe(0);
    const play = (): string => {
      const s = sandbox('atlantis', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 9, 8);
      build(s, 'storm', 14, 6);
      build(s, 'tide', 13, 9);
      s.apply({ type: 'StartWave' });
      run(s, 70);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    theCurrent.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.currentFrom).toBeUndefined();
  });
});

describe('The Lanternjaw', () => {
  const scene = (dist = 10) => {
    const sim = sandbox('atlantis');
    const archer = build(sim, 'archer', 16, 12);
    const boss = spawn(sim, 'miniBoss', dist);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, archer, boss };
  };
  const lights = (sim: Sim): Enemy[] => sim.enemies.filter((e) => !e.dead && (e.c.lure ?? 0) > 0);

  test('False Light every 11 s: a soldier of light 3.5 tiles up the road that cannot walk, costs nothing and pays nothing', () => {
    const { sim, boss } = scene();
    expect([boss.x, boss.z]).toEqual([17, 12]);
    run(sim, 10.9);
    expect(fx(sim, 'bossTelegraph', 'falseLight').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'falseLight').length).toBe(1);
    expect(lights(sim).length).toBe(0);
    run(sim, 1.2);
    const [light] = lights(sim);
    expect(light).toBeDefined();
    expect(light!.kind).toBe('soldier');
    expect(light!.dist).toBe(13.5);
    // Up the road, not up the map: round the corner of the front road.
    expect([light!.x, light!.z]).toEqual([14.5, 11]);
    expect(light!.maxHp).toBeCloseTo(boss.maxHp * 0.14);
    expect([light!.bounty, light!.lifeCost]).toEqual([0, 0]);
    expect(sim.speedOf(light!)).toBe(0);
    const cast = fx(sim, 'fx', 'falseLight');
    expect(cast.length).toBe(1);
    expect([cast[0]!.id, cast[0]!.v, cast[0]!.x2, cast[0]!.z2]).toEqual([light!.id, 5, 14.5, 11]);
    // Nothing moves a light: not a freeze, not a shove, not a rewind.
    sim.freeze(light!, 3);
    sim.knockback(light!, 2);
    expect(sim.isFrozen(light!)).toBe(false);
    expect(light!.dist).toBe(13.5);
  });

  test('the lie: a tower that shoots at whoever is First shoots the light; one set to Strongest still shoots the fish', () => {
    const { sim, archer, boss } = scene();
    run(sim, 12.4);
    const [light] = lights(sim);
    const range = sim.towerRange(archer);
    expect(Math.hypot(boss.x - archer.cx, boss.z - archer.cz)).toBeLessThan(range);
    expect(archer.targeting).toBe('first');
    expect(sim.pickTarget(archer, range, false)).toBe(light);
    archer.targeting = 'strongest';
    expect(sim.pickTarget(archer, range, false)).toBe(boss);
  });

  test('it goes out after 5 s without a leak, a kill or a coin, and another is lit eleven seconds after the first', () => {
    const { sim, archer } = scene();
    sim.apply({ type: 'Sell', id: archer.id });
    run(sim, 12.4);
    const coins = sim.coins, lives = sim.lives, kills = sim.stats.kills;
    expect(lights(sim).length).toBe(1);
    run(sim, 4.7);
    expect(lights(sim).length).toBe(1);
    run(sim, 0.4);
    expect(lights(sim).length).toBe(0);
    expect(sim.enemies.length).toBe(1);
    expect(fx(sim, 'fx', 'lureOut').length).toBe(1);
    expect([sim.coins, sim.lives, sim.stats.kills, sim.stats.leaks]).toEqual([coins, lives, kills, 0]);
    run(sim, 11 - 5.1 + 1.3);
    expect(fx(sim, 'fx', 'falseLight').length).toBe(2);
  });

  test('never within four tiles of Her, and a light left behind by a dead fish still goes out', () => {
    const near = scene(53);
    run(near.sim, 12.4);
    expect(fx(near.sim, 'bossAbility', 'falseLight').length).toBe(1);
    expect(lights(near.sim).length).toBe(0);
    const { sim, boss } = scene();
    run(sim, 12.4);
    expect(lights(sim).length).toBe(1);
    sim.kill(boss, null);
    run(sim, 5.2);
    expect(sim.enemies.length).toBe(0);
    expect(sim.stats.leaks).toBe(0);
  });
});

describe('The Drowned Colossus', () => {
  const scene = (dist = 20) => {
    const sim = sandbox('atlantis');
    const boss = spawn(sim, 'boss', dist);
    boss.baseSpeed = 0;
    return { sim, boss };
  };

  test('armoured, and nothing sets him back: not a shove, not a sweep, not a rewind', () => {
    const { sim, boss } = scene(10);
    expect(atlantis.boss.defence).toBe('armour');
    boss.baseSpeed = 1;
    run(sim, 6);
    const at = boss.dist;
    expect(at).toBeGreaterThan(12);
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(at);
    sim.sweep(boss, null);
    expect(boss.dead).toBe(false);
    sim.rewindTo(boss, 3);
    expect(boss.dist).toBeLessThan(at);
    run(sim, 1 / 60);
    // He is back where he had got to, and walks on from there.
    expect(boss.dist).toBeGreaterThanOrEqual(at);
    run(sim, 0.5);
    expect(boss.dist).toBeGreaterThan(at + 0.3);
    // He can still be frozen where he stands.
    sim.freeze(boss, 4);
    expect(sim.speedOf(boss)).toBe(0);
  });

  test('Unmoved: a current against the march slows a soldier beside him and not him; one with the march carries both', () => {
    const sim = sandbox('atlantis');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 3 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const boss = sim.spawnEnemy('boss', 0, 31), soldier = sim.spawnEnemy('soldier', 0, 31);
    still(boss, soldier);
    run(sim, CURRENT.calm + CURRENT.warn + 1);
    expect(currentFlow(sim)).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    expect(sim.speedOf(soldier)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    run(sim, TURN);
    expect(currentFlow(sim)).toBe(-1);
    expect(sim.speedOf(boss)).toBeCloseTo(0.001);
    expect(sim.speedOf(soldier)).toBeCloseTo(0.001 * (1 - CURRENT.drag));
  });

  test('Riptide: at 75%, 50% and 25% health he turns the current to run with the march, out of turn', () => {
    const { sim, boss } = scene();
    const walker = spawn(sim, 'soldier', 32);
    still(walker);
    run(sim, 5);
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(0);
    boss.hp = boss.maxHp * 0.74;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'riptide').length).toBe(1);
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(0);
    run(sim, 1.2);
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(1);
    run(sim, CURRENT.warn + 0.1);
    expect(currentFlow(sim)).toBe(1);
    expect(sim.speedOf(walker)).toBeCloseTo(0.001 * (1 + CURRENT.hurry));
    run(sim, CURRENT.flow + 1);
    expect(currentFlow(sim)).toBe(0);
    for (const [at, n] of [[0.49, 2], [0.24, 3]] as const) {
      boss.hp = boss.maxHp * at;
      run(sim, 1.4);
      expect(fx(sim, 'bossTelegraph', 'riptide').length).toBe(n);
      run(sim, CURRENT.warn + CURRENT.flow + 1);
    }
    expect(fx(sim, 'stageEventWarn', 'currentWith').length).toBe(3);
    // Three times and no more.
    boss.hp = boss.maxHp * 0.05;
    run(sim, 10);
    expect(fx(sim, 'bossTelegraph', 'riptide').length).toBe(3);
  });

  test('Coral Mend every 12 s: after 2 s of warning 5% of his health grows back as he walks, never past full, and not in fire', () => {
    const { sim, boss } = scene();
    const mend = atlantis.boss.abilities.find((a) => a.type === 'coralMend')!;
    expect([mend.every, mend.telegraph, mend.params.heal, mend.params.halt]).toEqual([12, 2, 0.05, undefined]);
    boss.maxHp = 1e6;
    boss.hp = 1e6 * 0.9;
    run(sim, 11.9);
    expect(fx(sim, 'bossTelegraph', 'coralMend').length).toBe(0);
    run(sim, 0.2);
    expect(fx(sim, 'bossTelegraph', 'coralMend').length).toBe(1);
    // He does not stop for it.
    expect(boss.haltUntil).toBeLessThanOrEqual(sim.tick);
    expect(boss.hp).toBeCloseTo(9e5);
    run(sim, 2);
    expect(boss.hp).toBeCloseTo(9.5e5);
    expect(fx(sim, 'fx', 'coralMend')[0]!.v).toBeCloseTo(5e4);
    // The next one tops him up to full and no further.
    boss.hp = 9.8e5;
    run(sim, 14);
    expect(boss.hp).toBeCloseTo(1e6);
    // Burning when the wind-up ends: nothing is mended.
    boss.hp = 5e5;
    run(sim, 11);
    sim.burn(boss, 1, 6);
    run(sim, 3.2);
    expect(fx(sim, 'fx', 'mendDenied').length).toBe(1);
    expect(fx(sim, 'fx', 'coralMend').length).toBe(2);
    expect(boss.hp).toBeLessThanOrEqual(5e5);
    expect(sec(mend.every!)).toBe(720);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('atlantis', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('atlantis', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
