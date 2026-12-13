import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { DRIZZLE, hamburg } from '../../src/data/worlds/hamburg';
import { en } from '../../src/i18n/en';
import { walking } from '../../src/sim/abilities/hamburg';
import { drizzle, rainLevel, raining } from '../../src/sim/events/hamburg';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = DRIZZLE.calm + DRIZZLE.warn + DRIZZLE.rain;
/** Hold every ability but the one at `keep` (an index into the boss's list) off for good. */
const only = (e: Enemy, keep: number): void => {
  e.abilities.forEach((a, i) => {
    if (i !== keep) a.next = 1e9;
  });
};
/** Somebody who walks at a set pace and does not die. */
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};
const soaked = (sim: Sim, e: Enemy): boolean => sim.tick < e.soakedUntil;

describe('Hamburg map', () => {
  const map = new GameMap(hamburg.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => hamburg.map.scenery.filter((s) => s.type === type);
  const water = (x: number, z: number): boolean => map.tile(x, z)?.type === 'WATER';

  test('the twentieth world: tier 19, straight after Oslo, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('hamburg')).toBe(19);
    expect(WORLD_IDS[18]).toBe('oslo');
    expect(WORLD_BALANCE.hamburg).not.toEqual(WORLD_BALANCE.oslo);
    // Every world past Venice opens with Venice's purse knob, which the rule grows by 5% a world (decision 57).
    expect(WORLD_BALANCE.hamburg.startCoins).toBe(2.6);
    expect(hamburg.unlocks).toEqual([]);
  });

  test('two bridges, two levels and the steps between, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.elbe).toBe(59);
    expect(s.bridges).toBe(2);
    expect(s.relief).toBe(1);
    expect(s.build).toBeGreaterThanOrEqual(110);
    expect(s.high).toBe(9);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1]);
    // She stands on her warehouse on the point, as high as the highest ground there is, with the Elbe at her feet.
    expect(map.monument.y).toBe(Math.max(...land.map((t) => t.y)));
    expect([map.monument.x, map.monument.z]).toEqual([17, 12]);
    expect(water(17, 13)).toBe(true);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // Both bridges carry the road over water: the Lombard bridge between the Alsters, then a little bridge over the canal.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'WATER', 'WATER', 'WATER']);
    expect(hamburg.map.bridges!.map((b) => b.style)).toEqual(['lombard', 'speicher']);
  });

  test('the road is not a big S: fourteen turns, no straight over seven tiles, and it runs back beside itself', () => {
    const corners = hamburg.map.routes.elbe!;
    expect(corners.length - 2).toBe(14);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(59);
    // Over the Lombard bridge, back west a street lower past the Rathaus, east again through the Speicherstadt.
    expect([at(21), at(28), at(31), at(38), at(40), at(47)]).toEqual(['12,3', '19,3', '19,6', '12,6', '12,8', '19,8']);
    // No tile is walked twice.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
  });

  test('it is the city: the Elbe in the south, both Alsters in the north-east, the hotel by the park, the Rathaus, the Michel, the Speicherstadt', () => {
    // The Elbe runs the whole width of the island, with the harbour's far bank beyond it.
    for (let x = 0; x < 24; x++) expect(water(x, 13), `${x},13`).toBe(true);
    // The Außenalster across the top, and the Binnenalster below it, south of the Lombard bridge.
    for (let x = 14; x <= 20; x++) expect(water(x, 0), `${x},0`).toBe(true);
    for (let x = 14; x <= 17; x++) for (let z = 4; z <= 5; z++) expect(water(x, z), `${x},${z}`).toBe(true);
    // The grand hotel stands on the high ground west of the Außenalster's south end, the Moorweide's trees east of it.
    const [hotel] = find('hotel');
    expect(map.tile(hotel!.x, hotel!.z)!.y).toBe(1);
    expect(hotel!.x).toBeLessThan(14);
    expect(hotel!.z).toBeLessThanOrEqual(1);
    expect(find('tree').some((t) => t.x > hotel!.x + 1 && t.x < 13 && t.z <= 2)).toBe(true);
    expect(find('dammtor')[0]!.x).toBeGreaterThan(hotel!.x);
    // The Michel in the west, the Rathaus and its square between it and the Kleine Alster, the Speicherstadt south of them.
    const [michel] = find('michel'), [rathaus] = find('rathaus'), [square] = find('square');
    expect(michel!.x).toBeLessThan(rathaus!.x);
    expect(square!.x).toBeGreaterThan(rathaus!.x);
    expect(find('speicher').length).toBe(5);
    for (const s of find('speicher')) expect(s.z).toBeGreaterThan(rathaus!.z);
    // The Landungsbrücken on the quay by the entrance; Her east of the warehouses.
    expect(find('landungsbruecken')[0]!.x).toBeLessThan(5);
    for (const type of ['hotel', 'dammtor', 'michel', 'rathaus', 'square', 'arcades', 'pavilion', 'landungsbruecken', 'barque']) expect(find(type).length, type).toBe(1);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of hamburg.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        // Each lies on the ground it is over.
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo((under?.y ?? 0) + 0.05);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road, off build ground and out of the water but for the boats, and a good few stand inside the city', () => {
    let interior = 0;
    const afloat = ['barque', 'barge'];
    for (const it of hamburg.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || (afloat.includes(it.type) && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    for (const it of hamburg.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    for (const [x, z] of hamburg.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
    // Every boat is moored on a reef, so nothing can float where it lies.
    for (const it of hamburg.map.scenery.filter((s) => afloat.includes(s.type))) expect(map.floatable(it.x, it.z, 1), `${it.type} at ${it.x},${it.z}`).toBe(false);
  });

  test('world rules and words: Tide shrugged off, Sun feared, Drizzle as the stage event, nothing left unnamed', () => {
    expect(hamburg.shrugsOff).toBe('tide');
    expect(hamburg.fears).toBe('sun');
    expect(hamburg.stageEvent).toBe('drizzle');
    expect([hamburg.miniBoss.id, hamburg.boss.id]).toEqual(['hummel', 'stoertebeker']);
    const words = en as unknown as {
      world: { hamburg: Record<string, unknown> };
      enemy: { hamburg: Record<string, string> };
      egg: { hamburg: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      track: Record<string, string>;
      boss: Record<string, { name: string }>;
    };
    expect(Object.keys(words.enemy.hamburg).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.hamburg).sort()).toEqual(hamburg.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.hamburg)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['hamburg-calm']).toBe(words.world.hamburg.title);
    expect(words.boss.hummel!.name).toBeTruthy();
    expect(words.boss.stoertebeker!.name).toBeTruthy();
    for (const a of [...hamburg.miniBoss.abilities, ...hamburg.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // No em dashes anywhere in the city's words, and the hotel is never named.
    const all = JSON.stringify([words.world.hamburg, words.enemy.hamburg, words.egg.hamburg]);
    expect(all).not.toContain('—');
    expect(all).not.toMatch(/elys/i);
  });
});

describe('Drizzle (stage event)', () => {
  /** A sandbox with clear skies: a walker, a gull, the Hummel, an Archer, a Sun Prism and a Storm tower. */
  const scene = () => {
    const sim = sandbox('hamburg');
    const walker = spawn(sim, 'soldier', 20), gull = spawn(sim, 'flyer', 5), hummel = spawn(sim, 'miniBoss', 10);
    pace(0.1, walker, gull, hummel);
    for (const a of hummel.abilities) a.next = 1e9;
    const archer = build(sim, 'archer', 9, 5), sun = build(sim, 'sun', 10, 5);
    return { sim, walker, gull, hummel, archer, sun };
  };

  test('called by hand: 4 s of cloud at Her, then 12 s of drizzle; everyone without a title is soaked and the Sun Prisms dim to 70%', () => {
    const { sim, walker, gull, hummel, archer, sun } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'drizzle');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([DRIZZLE.warn, 17, 12]);
    run(sim, DRIZZLE.warn - 0.1);
    expect(raining(sim)).toBe(false);
    expect(rainLevel(sim)).toBeGreaterThan(0.4);
    expect(soaked(sim, walker)).toBe(false);
    expect(sim.towerRate(sun)).toBeCloseTo(1);
    run(sim, 0.2);
    expect(raining(sim)).toBe(true);
    expect(fx(sim, 'stageEvent', 'drizzle').length).toBe(1);
    // The walker and the gull are wet through; the Hummel does not notice weather.
    expect([soaked(sim, walker), soaked(sim, gull), soaked(sim, hummel)]).toEqual([true, true, false]);
    expect(sim.towerRate(sun)).toBeCloseTo(DRIZZLE.dim);
    expect(sim.towerRate(archer)).toBeCloseTo(1);
    // So a Storm tower's bolt finds the walker half as hard again.
    const wet = sim.damage(walker, 100, 'elemental', 'storm', null);
    walker.soakedUntil = 0;
    const dry = sim.damage(walker, 100, 'elemental', 'storm', null);
    expect(wet / dry).toBeCloseTo(1.5);
    run(sim, DRIZZLE.rain);
    expect(raining(sim)).toBe(false);
    expect(rainLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'drizzleStops').length).toBe(1);
    run(sim, 0.1);
    expect(sim.towerRate(sun)).toBeCloseTo(1);
    expect(soaked(sim, walker)).toBe(false);
  });

  test('a Sun Prism the Hummel has already doused stays at the slower of the two', () => {
    const { sim, sun } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, DRIZZLE.warn + 0.5);
    sun.rateMul = 0.5;
    sun.rateMulUntil = sim.tick + 120;
    run(sim, 1);
    expect(sim.towerRate(sun)).toBeCloseTo(0.5);
    run(sim, 1.2);
    expect(sim.towerRate(sun)).toBeCloseTo(DRIZZLE.dim);
  });

  test('one that is coming over is not called twice; one that is falling falls a whole shower more', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'drizzle').length).toBe(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, DRIZZLE.rain - 0.5);
    expect(raining(sim)).toBe(true);
    run(sim, 1);
    expect(raining(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('hamburg');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'drizzle').length, fx(sim, 'stageEvent', 'drizzle').length];

  test('it keeps time with the wave: dry for 20 s, 4 s of cloud, 12 s of drizzle, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, DRIZZLE.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, DRIZZLE.calm + 0.2).sim)).toEqual([1, 0]);
    const wet = wave(2, DRIZZLE.calm + DRIZZLE.warn + 0.5);
    expect(count(wet.sim)).toEqual([1, 1]);
    expect(soaked(wet.sim, wet.walker)).toBe(true);
    const again = wave(4, TURN + DRIZZLE.calm + DRIZZLE.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(TURN).toBe(36);
    expect(DRIZZLE.fromWave).toBe(2);
  });

  test('between waves the sky clears, the same seed gives the same weather, and nowhere else is rained on', () => {
    const sim = sandbox('hamburg');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + DRIZZLE.calm + DRIZZLE.warn + 2);
    expect(raining(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(rainLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('hamburg', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'storm', 9, 5);
      build(s, 'sun', 10, 5);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    drizzle.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.rainFrom).toBeUndefined();
  });
});

describe('The Hummel', () => {
  /** The Hummel standing on the road at (9, 4), with Archers at one, 1.4, 2.2 and 3.2 tiles. */
  const scene = () => {
    const sim = sandbox('hamburg');
    const hummel = spawn(sim, 'miniBoss', 17);
    hummel.baseSpeed = 0;
    hummel.hp = hummel.maxHp = 1e6;
    const towers = [build(sim, 'archer', 9, 5), build(sim, 'archer', 10, 3), build(sim, 'archer', 11, 5), build(sim, 'archer', 12, 5)];
    return { sim, hummel, towers };
  };
  const ability = (type: string) => hamburg.miniBoss.abilities.find((a) => a.type === type)!;

  test('no armour and no ward, a little slower than a soldier, too heavy to shove, and both of his moves work in the Training Ground', () => {
    expect([hamburg.miniBoss.defence, hamburg.miniBoss.speedMul, hamburg.miniBoss.immuneKnockback]).toEqual(['none', 0.9, true]);
    expect(practiceBoss('hummel')!.missing).toEqual([]);
    const { sim, hummel } = scene();
    expect([hummel.x, hummel.z]).toEqual([9, 4]);
    expect(sim.map.tile(9, 4)!.type).toBe('PATH');
  });

  test('The Buckets every 9 s: after 1.2 s the two nearest towers in reach work at half pace for 4 s, and the water flies to each', () => {
    const d = ability('douse');
    expect([d.every, d.telegraph, d.params.count, d.params.range, d.params.rate, d.params.seconds]).toEqual([9, 1.2, 2, 3, 0.5, 4]);
    const { sim, hummel, towers } = scene();
    only(hummel, 0);
    run(sim, 9.1);
    expect(fx(sim, 'bossTelegraph', 'douse').length).toBe(1);
    expect(fx(sim, 'fx', 'douse').length).toBe(0);
    run(sim, 1.2);
    expect(towers.map((t) => sim.towerRate(t))).toEqual([0.5, 0.5, 1, 1]);
    const buckets = fx(sim, 'fx', 'bucket');
    expect(buckets.map((b) => b.id)).toEqual([towers[0]!.id, towers[1]!.id]);
    expect([buckets[1]!.x2, buckets[1]!.z2]).toEqual([towers[1]!.cx, towers[1]!.cz]);
    expect([fx(sim, 'fx', 'douse')[0]!.v, fx(sim, 'fx', 'douse')[0]!.x2]).toEqual([2, 3]);
    run(sim, 4);
    expect(towers.every((t) => sim.towerRate(t) === 1)).toBe(true);
  });

  test('stun him while he swings the yoke and the water stays in the buckets', () => {
    const { sim, hummel, towers } = scene();
    only(hummel, 0);
    run(sim, 9.5);
    sim.stun(hummel, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:douse').length).toBe(1);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'douse').length).toBe(0);
    expect(towers.every((t) => sim.towerRate(t) === 1)).toBe(true);
  });

  test('Mors, Mors! at half health: he stomps off at 1.7 times his pace for 5 s, past every slow, once only', () => {
    const m = ability('morsMors');
    expect([m.atHp, m.telegraph, m.params.speedMul, m.params.seconds]).toEqual([[0.5], 1, 1.7, 5]);
    const { sim, hummel } = scene();
    only(hummel, 1);
    hummel.baseSpeed = 0.5;
    sim.applySlow(hummel, 'test', 0.5, 60);
    hummel.hp = hummel.maxHp * 0.45;
    run(sim, 1.1);
    expect(fx(sim, 'fx', 'morsMors').length).toBe(1);
    expect(sim.speedOf(hummel)).toBeCloseTo(0.5 * 1.7);
    run(sim, 5);
    expect(sim.speedOf(hummel)).toBeCloseTo(0.5 * 0.5);
    hummel.hp = hummel.maxHp * 0.2;
    run(sim, 2);
    expect(fx(sim, 'fx', 'morsMors').length).toBe(1);
  });
});

describe('Störtebeker', () => {
  const scene = () => {
    const sim = sandbox('hamburg');
    const boss = spawn(sim, 'boss', 17);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    return { sim, boss };
  };
  const ability = (type: string) => hamburg.boss.abilities.find((a) => a.type === type)!;

  test('armoured, past all shoving, and his plunder stays at home: the Training Ground purse is never short', () => {
    expect([hamburg.boss.defence, hamburg.boss.immuneKnockback, hamburg.boss.speedMul]).toEqual(['armour', true, 0.85]);
    expect(practiceBoss('stoertebeker')!.missing).toEqual(['plunder']);
    const { sim, boss } = scene();
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('Down in One every 12 s: after 2 s with the tankard up he mends 8% of his health; a stun while he lifts it spills it', () => {
    const d = ability('downInOne');
    expect([d.every, d.telegraph, d.params.heal, d.params.halt, d.params.cancelable]).toEqual([12, 2, 0.08, 1, 1]);
    const { sim, boss } = scene();
    only(boss, 0);
    boss.hp = boss.maxHp * 0.5;
    run(sim, 12.1);
    expect(fx(sim, 'bossTelegraph', 'downInOne').length).toBe(1);
    run(sim, 2);
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.58, 3);
    expect(fx(sim, 'fx', 'downInOne')[0]!.v).toBeCloseTo(boss.maxHp * 0.08);
    // Nearly whole, he cannot drink himself past full.
    // The next is twelve seconds after he puts the last one down.
    boss.hp = boss.maxHp * 0.99;
    run(sim, 14);
    expect(boss.hp).toBe(boss.maxHp);

    const again = scene();
    only(again.boss, 0);
    again.boss.hp = again.boss.maxHp * 0.5;
    run(again.sim, 12.5);
    again.sim.stun(again.boss, 0.5, true);
    expect(fx(again.sim, 'bossAbility', 'cancel:downInOne').length).toBe(1);
    run(again.sim, 2);
    expect(fx(again.sim, 'fx', 'downInOne').length).toBe(0);
    expect(again.boss.hp / again.boss.maxHp).toBeCloseTo(0.5);
  });

  test('An Equal Share every 10 s: he takes 6% of the purse, rounded down, and nothing from an empty one', () => {
    const p = ability('plunder');
    expect([p.every, p.telegraph, p.params.share]).toEqual([10, 1, 0.06]);
    const { sim, boss } = scene();
    only(boss, 1);
    sim.coins = 1010;
    run(sim, 11.1);
    expect(sim.coins).toBe(1010 - 60);
    expect(fx(sim, 'fx', 'plunder')[0]!.v).toBe(60);
    sim.coins = 10;
    run(sim, 11);
    expect(sim.coins).toBe(10);
    expect(fx(sim, 'fx', 'plunder')[1]!.v).toBe(0);
  });

  test('The Walk at 30%: for 6 s he strides on at 1.25 times his pace past every slow, and each of his crew he passes is mended, once', () => {
    const w = ability('lastWalk');
    expect([w.atHp, w.telegraph, w.params.seconds, w.params.speedMul, w.params.reach]).toEqual([[0.3], 1, 6, 1.25, 1.5]);
    const { sim, boss } = scene();
    only(boss, 2);
    boss.baseSpeed = 1;
    sim.applySlow(boss, 'test', 0.5, 60);
    const near = spawn(sim, 'soldier', 18), far = spawn(sim, 'soldier', 23), behind = spawn(sim, 'soldier', 12);
    for (const e of [near, far, behind]) {
      e.baseSpeed = 0;
      e.hp = e.maxHp * 0.25;
    }
    boss.hp = boss.maxHp * 0.29;
    run(sim, 0.9);
    expect(walking(sim, boss)).toBe(false);
    run(sim, 0.2);
    expect(walking(sim, boss)).toBe(true);
    expect(fx(sim, 'fx', 'lastWalk').length).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(1.25);
    expect(near.hp).toBe(near.maxHp);
    expect(far.hp).toBeLessThan(far.maxHp);
    run(sim, 5);
    // He has walked past the one further on, but never turned back for the one behind.
    expect(far.hp).toBe(far.maxHp);
    expect(behind.hp).toBeLessThan(behind.maxHp);
    expect(fx(sim, 'fx', 'spared').length).toBe(2);
    // Mended once is all: hurt again, they stay hurt.
    near.hp = 1;
    run(sim, 0.5);
    expect(near.hp).toBe(1);
    run(sim, 1);
    expect(walking(sim, boss)).toBe(false);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('hamburg', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('hamburg', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
