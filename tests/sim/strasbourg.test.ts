import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { ROLE_ORDER } from '../../src/data/enemies';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { BOAT_LINE, STORKS, strasbourg } from '../../src/data/worlds/strasbourg';
import { en } from '../../src/i18n/en';
import { standing } from '../../src/sim/abilities/strasbourg';
import { storkLevel, storksHome, theStorks } from '../../src/sim/events/strasbourg';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = STORKS.calm + STORKS.warn + STORKS.home;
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

describe('Strasbourg map', () => {
  const map = new GameMap(strasbourg.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => strasbourg.map.scenery.filter((s) => s.type === type);

  test('the twenty-first world: tier 20, two after Oslo, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('strasbourg')).toBe(20);
    expect(WORLD_IDS[18]).toBe('oslo');
    expect(WORLD_BALANCE.strasbourg).not.toEqual(WORLD_BALANCE.oslo);
    // Every world past Venice opens with Venice's purse knob, which the rule grows by 5% a world (decision 57).
    expect(WORLD_BALANCE.strasbourg.startCoins).toBe(2.6);
    expect(strasbourg.unlocks).toEqual([]);
  });

  test('one bridge over the Ill, three levels, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.grandeIle).toBe(48);
    expect(s.bridges).toBe(1);
    expect(s.build).toBeGreaterThanOrEqual(100);
    expect(s.high).toBe(7);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0.5, 1]);
    // She stands on the highest ground there is, the cathedral's close, at the head of her square.
    expect(map.monument.y).toBe(1);
    expect([map.monument.x, map.monument.z]).toEqual([14, 5]);
    expect(Math.max(...map.tiles.map((t) => t.y))).toBe(1);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // The Ponts Couverts carry the road north over the channels, half a unit above the water.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'WATER']);
    expect(strasbourg.map.bridges!.map((b) => b.style)).toEqual(['stone']);
  });

  test('the road is not a big S: twelve turns, no straight over seven tiles, and it crosses its own way at the square', () => {
    const corners = strasbourg.map.routes.grandeIle!;
    expect(corners.length - 2).toBe(12);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(48);
    // East along the lane in front of the cathedral, round the island's east end, back west on the quay, and north
    // up the square over the lane it came along.
    expect([at(22), at(28), at(33), at(38), at(43), at(48)]).toEqual(['10,7', '16,7', '19,5', '19,10', '14,10', '14,5']);
    const crossing = r.points.map((p, i) => ({ k: `${p.x},${p.z}`, i })).filter((p) => p.k === '14,7');
    expect(crossing.map((p) => p.i)).toEqual([26, 46]);
    // Every other tile is walked once.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length - 1);
  });

  test('it is the city: the Ill all round, the dam and the four towers in the west, the tanners in Petite France, the carved house on her square', () => {
    const towers = find('pontTower');
    expect(towers.map((t) => [t.x, t.z])).toEqual([[2, 9], [2, 10], [2, 12], [2, 13]]);
    // The towers stand in a line beside the bridge.
    for (const t of towers) expect(Math.abs(t.z - 11)).toBeLessThanOrEqual(2);
    expect(find('barrage').map((b) => [b.x, b.z])).toEqual([[0, 11]]);
    // The tanners' houses on the west bank, the lock on the channel beside them.
    expect(find('tannery').every((t) => t.x <= 1)).toBe(true);
    expect(map.tile(5, 10)!.type).toBe('WATER');
    expect(find('lock').map((l) => [l.x, l.z])).toEqual([[5, 10]]);
    // The carved house at the corner of her square, the Palais Rohan between her and the river, the Neustadt north.
    expect(find('kammerzell').map((k) => [k.x, k.z])).toEqual([[12, 6]]);
    const [rohan] = find('rohan');
    expect(rohan!.z).toBeGreaterThan(map.monument.z);
    expect(find('rhin')[0]!.z).toBe(0);
    // The main arm of the Ill along the south, the Faux-Rempart along the north, the two joined down the east side.
    for (let x = 1; x <= 22; x++) {
      expect(map.tile(x, 1)!.type, `${x},1`).toBe('WATER');
      expect(map.tile(x, 11)!.type, `${x},11`).toBe('WATER');
    }
    for (let z = 1; z <= 12; z++) expect(map.tile(22, z)!.type, `22,${z}`).toBe('WATER');
    // The boat's run is open water.
    for (let x = BOAT_LINE.from; x <= BOAT_LINE.to; x++) expect(map.tile(x, BOAT_LINE.z)!.type, `${x}`).toBe('WATER');
    // A stork's nest on a roof beside the road, each over a house of its own.
    for (const [x, z] of STORKS.nests) {
      expect(find('nest').some((n) => n.x === x && n.z === z)).toBe(true);
      expect(strasbourg.map.scenery.some((s) => s.x === x && s.z === z && ['tannery', 'kammerzell', 'house'].includes(s.type)), `${x},${z}`).toBe(true);
      expect(map.tile(x, z)!.type).toBe('SCENERY');
    }
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of strasbourg.eggs)
      for (const s of egg.spots) {
        const under = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!under || under.type === 'SCENERY' || (under.type === 'WATER' && !map.floatable(under.x, under.z, 1)), `${egg.id} above ${s.x},${s.z}`).toBe(true);
        expect(s.y, `${egg.id} at ${s.x},${s.z}`).toBeCloseTo((under?.y ?? 0) + 0.05);
        for (const k of [1, 2]) {
          const x = Math.round(s.x + k), z = Math.round(s.z + k);
          expect(map.buildable(x, z, 1) || map.floatable(x, z, 1), `${egg.id} behind ${x},${z}`).toBe(false);
        }
      }
  });

  test('props keep off the road, off build ground and out of the water, and a good few stand inside the city', () => {
    let interior = 0;
    const afloat = new Set(['barrage', 'boat', 'lock', 'pontTower']);
    for (const it of strasbourg.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || t?.type === 'BLOCKED' || (afloat.has(it.type) && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 10 && it.x >= 3 && it.x <= 21) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    for (const it of strasbourg.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    for (const [x, z] of strasbourg.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
  });

  test('world rules and words: Tide shrugged off, Sun feared, the storks as the stage event, nothing left unnamed', () => {
    expect(strasbourg.shrugsOff).toBe('tide');
    expect(strasbourg.fears).toBe('sun');
    expect(strasbourg.stageEvent).toBe('theStorks');
    expect([strasbourg.miniBoss.id, strasbourg.boss.id]).toEqual(['wels', 'hansTrapp']);
    const words = en as unknown as {
      world: { strasbourg: Record<string, unknown> };
      enemy: { strasbourg: Record<string, string> };
      enemyCodex: { strasbourg: Record<string, string> };
      egg: { strasbourg: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      ability: Record<string, { name: string; warn: string }>;
      track: Record<string, string>;
      boss: Record<string, { name: string; codex: string; counter: string }>;
      ui: { stageEvent: Record<string, string> };
    };
    expect(Object.keys(words.enemy.strasbourg).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.enemyCodex.strasbourg).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.strasbourg).sort()).toEqual(strasbourg.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.strasbourg)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['strasbourg-calm']).toBe(words.world.strasbourg.title);
    expect(words.ui.stageEvent.theStorks).toBeTruthy();
    expect([words.boss.wels!.name, words.boss.hansTrapp!.name]).toEqual(['The Old Wels', 'Hans Trapp']);
    for (const a of [...strasbourg.miniBoss.abilities, ...strasbourg.boss.abilities]) {
      expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
      expect(words.ability[a.type]!.warn, a.type).toBeTruthy();
    }
    // No em dashes anywhere in the city's words.
    expect(JSON.stringify([words.world.strasbourg, words.enemy.strasbourg, words.enemyCodex.strasbourg, words.egg.strasbourg, words.boss.wels, words.boss.hansTrapp])).not.toContain('—');
  });
});

describe('The Storks Come Home (stage event)', () => {
  /** A sandbox with empty roofs: a walker, a jackdaw, the Wels, an Archer under a nest and an Archer out of reach of every nest. */
  const scene = () => {
    const sim = sandbox('strasbourg');
    const walker = spawn(sim, 'soldier', 20), jackdaw = spawn(sim, 'flyer', 5), wels = spawn(sim, 'miniBoss', 10);
    pace(0.1, walker, jackdaw, wels);
    for (const a of wels.abilities) a.next = 1e9;
    const lucky = build(sim, 'archer', 11, 6), plain = build(sim, 'archer', 9, 9);
    return { sim, walker, jackdaw, wels, lucky, plain };
  };

  test('called by hand: 4 s of clattering at Her, then 10 s on the nests; towers near a nest work 30% faster and jackdaws hurry', () => {
    const { sim, walker, jackdaw, wels, lucky, plain } = scene();
    const rate = [sim.towerRate(lucky), sim.towerRate(plain)];
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'theStorks');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([STORKS.warn, 14, 5]);
    run(sim, STORKS.warn - 0.1);
    expect(storksHome(sim)).toBe(false);
    expect(storkLevel(sim)).toBeGreaterThan(0.4);
    expect(sim.speedOf(jackdaw)).toBeCloseTo(0.1);
    run(sim, 0.2);
    expect(storksHome(sim)).toBe(true);
    expect(storkLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'theStorks').length).toBe(1);
    expect(sim.towerRate(lucky)).toBeCloseTo(rate[0]! * STORKS.luck);
    expect(sim.towerRate(plain)).toBeCloseTo(rate[1]!);
    expect(sim.speedOf(jackdaw)).toBeCloseTo(0.1 * STORKS.flutter);
    // Nobody on foot minds the storks, and a mini-boss does not hurry for anyone.
    expect(sim.speedOf(walker)).toBeCloseTo(0.1);
    expect(sim.speedOf(wels)).toBeCloseTo(0.1);
    run(sim, STORKS.home);
    expect(storksHome(sim)).toBe(false);
    expect(storkLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'storksLeave').length).toBe(1);
    run(sim, 0.1);
    expect(sim.towerRate(lucky)).toBeCloseTo(rate[0]!);
    expect(sim.speedOf(jackdaw)).toBeCloseTo(0.1);
  });

  test('a stronger hold on a tower wins: a tower Hans Trapp has frightened stays frightened under a stork', () => {
    const { sim, lucky } = scene();
    const base = sim.towerRate(lucky);
    lucky.rateMul = 0.5;
    lucky.rateMulUntil = sim.tick + 600;
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, STORKS.warn + 0.5);
    expect(storksHome(sim)).toBe(true);
    expect(sim.towerRate(lucky)).toBeCloseTo(base * 0.5);
  });

  test('one that is gathering is not called twice; one that is home stays a whole visit more', () => {
    const { sim, jackdaw } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'theStorks').length).toBe(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, STORKS.home - 0.5);
    expect(storksHome(sim)).toBe(true);
    expect(sim.speedOf(jackdaw)).toBeCloseTo(0.1 * STORKS.flutter);
    run(sim, 1);
    expect(storksHome(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('strasbourg');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return sim;
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'theStorks').length, fx(sim, 'stageEvent', 'theStorks').length];

  test('it keeps time with the wave: empty roofs for 20 s, 4 s of clattering, home for 10, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80))).toEqual([0, 0]);
    expect(count(wave(2, STORKS.calm - 0.2))).toEqual([0, 0]);
    expect(count(wave(2, STORKS.calm + 0.2))).toEqual([1, 0]);
    const home = wave(2, STORKS.calm + STORKS.warn + 0.5);
    expect(count(home)).toEqual([1, 1]);
    expect(storksHome(home)).toBe(true);
    expect(count(wave(4, TURN + STORKS.calm + STORKS.warn + 0.5))).toEqual([2, 2]);
    expect(TURN).toBe(34);
    expect(STORKS.fromWave).toBe(2);
  });

  test('between waves the roofs empty, the same seed gives the same storks, and no other island has them', () => {
    const sim = sandbox('strasbourg');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + STORKS.calm + STORKS.warn + 2);
    expect(storksHome(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(storkLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('strasbourg', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 11, 6);
      build(s, 'storm', 13, 8);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    theStorks.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.storksFrom).toBeUndefined();
  });
});

describe('The Old Wels', () => {
  /** The Wels in the lane in front of the cathedral at (13, 7), with Archers at one, two and a quarter, two and four-fifths and three and a half tiles. */
  const scene = () => {
    const sim = sandbox('strasbourg');
    const wels = spawn(sim, 'miniBoss', 25);
    wels.baseSpeed = 0;
    wels.hp = wels.maxHp = 1e6;
    const towers = [build(sim, 'archer', 13, 8), build(sim, 'archer', 12, 9), build(sim, 'archer', 11, 9), build(sim, 'archer', 10, 9)];
    return { sim, wels, towers };
  };
  const ability = (type: string) => strasbourg.miniBoss.abilities.find((a) => a.type === type)!;

  test('no armour, slower than a soldier, past shoving, and every move works in the Training Ground', () => {
    expect([strasbourg.miniBoss.defence, strasbourg.miniBoss.speedMul, strasbourg.miniBoss.immuneKnockback]).toEqual(['none', 0.9, true]);
    expect(practiceBoss('wels')!.missing).toEqual([]);
    expect(practiceBoss('hansTrapp')!.missing).toEqual([]);
    const { sim, wels } = scene();
    expect([wels.x, wels.z]).toEqual([13, 7]);
    const here = wels.dist;
    sim.knockback(wels, 2);
    expect(wels.dist).toBe(here);
  });

  test('Silt every 10 s: after 1.5 s every tower within 2.8 tiles sees 60% as far for 5 s', () => {
    const s = ability('silt');
    expect([s.every, s.telegraph, s.params.radius, s.params.duration, s.params.rangeMul]).toEqual([10, 1.5, 2.8, 5, 0.6]);
    const { sim, wels, towers } = scene();
    only(wels, 0);
    const reach = towers.map((t) => sim.towerRange(t));
    run(sim, 10.1);
    expect(fx(sim, 'bossTelegraph', 'silt').length).toBe(1);
    run(sim, 1.5);
    const cloud = fx(sim, 'fx', 'silt');
    expect([cloud[0]!.v, cloud[0]!.x2]).toEqual([2, 2.8]);
    expect(towers.map((t, i) => Math.round((sim.towerRange(t) / reach[i]!) * 100) / 100)).toEqual([0.6, 0.6, 1, 1]);
    expect(fx(sim, 'fx', 'silted').map((e) => e.id)).toEqual([towers[0]!.id, towers[1]!.id]);
    run(sim, 5);
    expect(towers.map((t, i) => sim.towerRange(t) / reach[i]!)).toEqual([1, 1, 1, 1]);
  });

  test('frozen or stunned while it thrashes, the water stays clear', () => {
    const { sim, wels, towers } = scene();
    only(wels, 0);
    run(sim, 10.5);
    sim.stun(wels, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:silt').length).toBe(1);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'silt').length).toBe(0);
    expect(towers.every((t) => !(sim.tick < t.rangeMulUntil))).toBe(true);
  });

  test('Dive at 60% and 30%: it surfaces 3 tiles on and puts out every tower within 2 tiles for 2.5 s, and a tap does not dry one', () => {
    const d = ability('dive');
    expect([d.atHp, d.telegraph, d.params.tiles, d.params.splash, d.params.douse]).toEqual([[0.6, 0.3], 1, 3, 2, 2.5]);
    const { sim, wels } = scene();
    only(wels, 1);
    const near = build(sim, 'archer', 17, 6), far = build(sim, 'archer', 18, 6);
    const from = wels.dist;
    wels.hp = wels.maxHp * 0.59;
    run(sim, 1.1);
    expect(wels.dist).toBeCloseTo(from + 3);
    expect([wels.x, wels.z]).toEqual([16, 7]);
    const splash = fx(sim, 'fx', 'dive');
    expect([splash[0]!.v, splash[0]!.x, splash[0]!.z, splash[0]!.x2, splash[0]!.z2]).toEqual([1, 13, 7, 16, 7]);
    expect([sim.tick < near.disabledUntil, near.disabledKind, sim.tick < far.disabledUntil]).toEqual([true, 'tide', false]);
    sim.apply({ type: 'TapTower', id: near.id });
    expect(sim.tick < near.disabledUntil).toBe(true);
    run(sim, 2.5);
    expect(sim.tick < near.disabledUntil).toBe(false);
    // The second dive, and never past the last step before Her.
    const end = sim.map.routes[wels.route]!.length;
    wels.dist = end - 1;
    sim.map.posAt(wels.route, wels.dist, wels);
    wels.hp = wels.maxHp * 0.29;
    run(sim, 1.1);
    expect(fx(sim, 'fx', 'dive').length).toBe(2);
    expect(wels.dist).toBeLessThan(end);
    expect(wels.dead).toBe(false);
  });
});

describe('Hans Trapp', () => {
  /** Hans Trapp in the lane at (13, 7), with Archers at one, two and a quarter, two and four-fifths and three and a half tiles. */
  const scene = () => {
    const sim = sandbox('strasbourg');
    const boss = spawn(sim, 'boss', 25);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    const towers = [build(sim, 'archer', 13, 8), build(sim, 'archer', 12, 9), build(sim, 'archer', 11, 9), build(sim, 'archer', 10, 9)];
    return { sim, boss, towers };
  };
  const ability = (type: string) => strasbourg.boss.abilities.find((a) => a.type === type)!;

  test('warded and past all shoving', () => {
    expect([strasbourg.boss.defence, strasbourg.boss.immuneKnockback, strasbourg.boss.speedMul]).toEqual(['ward', true, 0.8]);
    const { sim, boss } = scene();
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('Scarecrow every 12 s: after 2 s he stands for 4 s taking 60% of harm, and towers within 3 tiles work at half rate for 4 s', () => {
    const s = ability('scarecrow');
    expect([s.every, s.telegraph, s.params.stand, s.params.range, s.params.rateMul, s.params.fright, s.params.taken]).toEqual([12, 2, 4, 3, 0.5, 4, 0.6]);
    const { sim, boss, towers } = scene();
    only(boss, 0);
    boss.baseSpeed = 1;
    const rate = towers.map((t) => sim.towerRate(t));
    const hit = (): number => {
      const before = boss.hp;
      const dealt = sim.damage(boss, 100, 'elemental', undefined, null);
      boss.hp = before;
      return dealt;
    };
    const plain = hit();
    boss.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(fx(sim, 'bossTelegraph', 'scarecrow').length).toBe(1);
    run(sim, 2);
    expect(standing(sim, boss)).toBe(true);
    expect(sim.speedOf(boss)).toBe(0);
    expect(hit()).toBeCloseTo(plain * 0.6);
    const shadow = fx(sim, 'fx', 'scarecrow');
    expect([shadow[0]!.v, shadow[0]!.x2]).toEqual([3, 3]);
    expect(towers.map((t, i) => Math.round((sim.towerRate(t) / rate[i]!) * 100) / 100)).toEqual([0.5, 0.5, 0.5, 1]);
    run(sim, 4);
    expect(standing(sim, boss)).toBe(false);
    expect(hit()).toBeCloseTo(plain);
    expect(sim.speedOf(boss)).toBeGreaterThan(0);
    expect(towers.map((t, i) => sim.towerRate(t) / rate[i]!)).toEqual([1, 1, 1, 1]);
  });

  test('frozen or stunned while he spreads his arms, nobody takes fright', () => {
    const { sim, boss, towers } = scene();
    only(boss, 0);
    run(sim, 12.5);
    sim.stun(boss, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:scarecrow').length).toBe(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'scarecrow').length).toBe(0);
    expect(standing(sim, boss)).toBe(false);
    expect(towers.every((t) => !(sim.tick < t.rateMulUntil))).toBe(true);
  });

  test('at 70% and at 35% three men of straw climb out of his sack behind him, a step apart', () => {
    const o = ability('strawMen');
    expect([o.atHp, o.params.count, ROLE_ORDER[o.params.role!]]).toEqual([[0.7, 0.35], 3, 'soldier']);
    const { sim, boss } = scene();
    only(boss, 1);
    const count = (): number => sim.enemies.filter((e) => !e.dead && e.kind === 'soldier').length;
    boss.hp = boss.maxHp * 0.69;
    run(sim, 1.1);
    expect(count()).toBe(3);
    const [first, second] = sim.enemies.filter((e) => e.kind === 'soldier');
    expect(first!.dist).toBeLessThan(boss.dist);
    expect(Math.round((first!.dist - second!.dist) * 10) / 10).toBe(0.8);
    boss.hp = boss.maxHp * 0.34;
    run(sim, 1.1);
    expect(count()).toBe(6);
    expect(fx(sim, 'fx', 'strawMan').length).toBe(6);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium, and nothing stalls', () => {
    const easy = runStage(makeConfig('strasbourg', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('strasbourg', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
