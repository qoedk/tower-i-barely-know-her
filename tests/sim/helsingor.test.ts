import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { ROLE_ORDER } from '../../src/data/enemies';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { DUES, TOLL_BAR, helsingor } from '../../src/data/worlds/helsingor';
import { en } from '../../src/i18n/en';
import { awake, dozing, underStage } from '../../src/sim/abilities/helsingor';
import { barLevel, soundDues, tolling } from '../../src/sim/events/helsingor';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = DUES.calm + DUES.warn + DUES.toll;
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

describe('Helsingør map', () => {
  const map = new GameMap(helsingor.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => helsingor.map.scenery.filter((s) => s.type === type);

  test('the twenty-second world: tier 21, straight after Strasbourg, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('helsingor')).toBe(21);
    expect(WORLD_IDS[20]).toBe('strasbourg');
    expect(WORLD_BALANCE.helsingor).not.toEqual(WORLD_BALANCE.oslo);
    // Every world past Venice opens with Venice's purse knob, which the rule grows by 5% a world (decision 57).
    expect(WORLD_BALANCE.helsingor.startCoins).toBe(2.6);
    expect(helsingor.unlocks).toEqual([]);
  });

  test('one bridge over the moat, three heights and a step, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.kronborg).toBe(53);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(1.5);
    expect(s.build).toBeGreaterThanOrEqual(100);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1, 1.5]);
    // She stands on the highest ground there is, the castle's court, at the top of the way up through the ramparts.
    expect(map.monument.y).toBe(1.5);
    expect([map.monument.x, map.monument.z]).toEqual([19, 2]);
    expect(Math.max(...land.map((t) => t.y))).toBe(map.monument.y);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // The bridge carries the road north over the moat from the shipyard quay, half a unit up, to the ramparts.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => [p.x, p.z, p.y, map.tile(p.x, p.z)!.type])).toEqual([[17, 7, 0.5, 'WATER']]);
    expect(helsingor.map.bridges!.map((b) => b.style)).toEqual(['moat']);
  });

  test('the road is not a big S: thirteen turns, no straight over seven tiles, and it loops round the square', () => {
    const corners = helsingor.map.routes.kronborg!;
    expect(corners.length - 2).toBe(13);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(53);
    // Off the ferry, west along the quay and Strandgade, west along Stengade, north, east under the cliff, south past
    // the square and east along the castle road, a street from Stengade, then over the moat.
    expect([at(0), at(8), at(17), at(22), at(27), at(31), at(34), at(40), at(46), at(53)]).toEqual(['21,13', '14,12', '8,9', '3,9', '3,4', '7,4', '7,7', '13,7', '17,7', '19,2']);
    // No tile is walked twice.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
  });

  test('it is the town: Kronborg on its point in the east inside its moat, the shipyard between, the harbour and ferry south, the old town west, Marienlyst on the cliff', () => {
    // Kronborg's ramparts stand a unit up, ringed by water on every side but the bridge, with a bastion at each corner.
    for (const [x, z] of [[15, 1], [21, 1], [15, 6], [21, 6]] as const) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('HIGH');
    for (let z = 0; z <= 7; z++) expect(map.tile(14, z)!.type, `moat at 14,${z}`).toBe('WATER');
    for (let x = 15; x <= 22; x++) if (x !== 17) expect(map.tile(x, 7)!.type, `moat at ${x},7`).toBe('WATER');
    // The Sound runs down the east edge of the board.
    for (let z = 1; z <= 13; z++) expect(map.tile(23, z)!.type, `Sound at 23,${z}`).toBe('WATER');
    // The shipyard's halls and cranes on the quay between the castle and the harbour.
    for (const it of [...find('hall'), ...find('crane')]) expect([it.z, it.x > 17]).toEqual([8, true]);
    // The ferry berths at the end of the south quay, where the road begins; the customs house stands at the bar.
    expect(map.entrances[0]).toMatchObject({ x: 21, z: 13 });
    expect(find('ferry').map((f) => [f.x, f.z])).toEqual([[22, 13]]);
    expect(find('customs').map((c) => [c.x, c.z])).toEqual([[...TOLL_BAR.post]]);
    expect(at(DUES.bar)).toBe(TOLL_BAR.road.join(','));
    // Marienlyst on the old cliff behind the town, the town's houses west of the harbour, and two ships in the Sound.
    const [palace] = find('marienlyst');
    expect(map.tile(palace!.x, palace!.z)!.y).toBe(1);
    expect(find('house').every((h) => h.x <= 13)).toBe(true);
    expect(find('house').length).toBeGreaterThanOrEqual(20);
    expect(find('ship').length).toBe(2);
    for (const type of ['marienlyst', 'customs', 'station', 'pump', 'hall', 'battery', 'ferry']) expect(find(type).length, type).toBe(1);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of helsingor.eggs)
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

  test('props keep off the road, off build ground and out of the water but for the boats, and a good few stand inside the town', () => {
    let interior = 0;
    for (const it of helsingor.map.scenery.slice(3)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      const afloat = it.type === 'ferry' || it.type === 'boat' || it.type === 'ship';
      expect(afloat ? t?.type === 'WATER' : t?.type === 'SCENERY', `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(20);
    for (const it of helsingor.map.scenery.slice(0, 3)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    // Each boat on the water is a reef, so nothing is floated on top of it.
    for (const [x, z] of helsingor.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
    for (const it of helsingor.map.scenery.filter((s) => s.type === 'ferry' || s.type === 'boat' || s.type === 'ship'))
      expect(helsingor.map.reefs!.some(([x, z]) => x === it.x && z === it.z), `${it.type} at ${it.x},${it.z}`).toBe(true);
  });

  test('world rules and words: Tide shrugged off, Storm feared, the Sound Dues as the stage event, nothing left unnamed', () => {
    expect(helsingor.shrugsOff).toBe('tide');
    expect(helsingor.fears).toBe('storm');
    expect(helsingor.stageEvent).toBe('soundDues');
    expect([helsingor.miniBoss.id, helsingor.boss.id]).toEqual(['battlementGhost', 'holgerDanske']);
    const words = en as unknown as {
      world: { helsingor: Record<string, unknown> };
      enemy: { helsingor: Record<string, string> };
      egg: { helsingor: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      ability: Record<string, string>;
      track: Record<string, string>;
      boss: Record<string, { name: string }>;
    };
    expect(words.world.helsingor.name).toBe('Helsingør');
    expect(Object.keys(words.enemy.helsingor).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.helsingor).sort()).toEqual(helsingor.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.helsingor)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['helsingor-calm']).toBe(words.world.helsingor.title);
    expect([words.boss.battlementGhost!.name, words.boss.holgerDanske!.name]).toEqual(['The Ghost on the Battlements', 'Holger Danske']);
    for (const a of [...helsingor.miniBoss.abilities, ...helsingor.boss.abilities]) {
      expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
      expect(words.ability[a.type], a.type).toBeTruthy();
    }
    // No em dashes anywhere in the town's words.
    expect(JSON.stringify([words.world.helsingor, words.enemy.helsingor, words.egg.helsingor, words.boss.battlementGhost, words.boss.holgerDanske])).not.toContain('—');
  });
});

describe('The Sound Dues (stage event)', () => {
  /**
   * A walker coming up Strandgade towards the bar, one standing at the bar already, one past it, a cormorant and the
   * ghost over the bar, and nobody else.
   */
  const scene = () => {
    const sim = sandbox('helsingor');
    const walker = spawn(sim, 'soldier', 5), waiting = spawn(sim, 'soldier', DUES.bar + 0.1), past = spawn(sim, 'soldier', DUES.bar + 1);
    const bird = spawn(sim, 'flyer', DUES.bar + 0.2), ghost = spawn(sim, 'miniBoss', DUES.bar + 0.2);
    pace(0.5, walker);
    pace(0, waiting, past, bird, ghost);
    for (const a of ghost.abilities) a.next = 1e9;
    return { sim, walker, waiting, past, bird, ghost };
  };
  const paid = (sim: Sim): number[] => fx(sim, 'fx', 'duesPaid').map((e) => e.id);

  test('called by hand: 4 s of trumpets at Her, then the bar is down for 9 s; who reaches it stops 1.5 s and pays a tenth', () => {
    const { sim, walker, waiting, past, bird, ghost } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'soundDues');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([DUES.warn, 19, 2]);
    run(sim, DUES.warn - 0.1);
    expect(tolling(sim)).toBe(false);
    expect(barLevel(sim)).toBeGreaterThan(0.2);
    expect(barLevel(sim)).toBeLessThanOrEqual(0.3);
    expect(paid(sim)).toEqual([]);
    run(sim, 0.2);
    expect(tolling(sim)).toBe(true);
    expect(barLevel(sim)).toBe(1);
    expect(fx(sim, 'stageEvent', 'soundDues').map((e) => e.v)).toEqual([DUES.toll]);
    // Whoever stands at the bar as it comes down pays at once; one already past it does not, nor a bird or the ghost.
    expect(paid(sim)).toEqual([waiting.id]);
    expect(waiting.hp).toBeCloseTo(1e9 * (1 - DUES.levy));
    expect([past.hp, bird.hp]).toEqual([1e9, 1e9]);
    expect(ghost.hp).toBe(ghost.maxHp);
    expect(sim.tick < bird.haltUntil || sim.tick < ghost.haltUntil).toBe(false);
    // The walker comes up to the bar, stops for a second and a half, pays, and walks on, once only.
    run(sim, 1.95);
    expect(walker.dist).toBeGreaterThanOrEqual(DUES.bar);
    expect(paid(sim)).toEqual([waiting.id, walker.id]);
    expect(sim.speedOf(walker)).toBe(0);
    expect(walker.hp).toBeCloseTo(1e9 * (1 - DUES.levy));
    // Its papers in order, no slow touches it for 4 s after it walks on.
    sim.applySlow(walker, 'test', 0.5, 30);
    run(sim, DUES.stop);
    expect(sim.speedOf(walker)).toBeCloseTo(0.5);
    run(sim, DUES.papers);
    expect(sim.speedOf(walker)).toBeCloseTo(0.25);
    expect(paid(sim).filter((id) => id === walker.id).length).toBe(1);
    // The bar goes up again when the toll is taken.
    run(sim, DUES.toll);
    expect(tolling(sim)).toBe(false);
    expect(barLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'barUp').length).toBe(1);
  });

  test('one being sounded is not called twice; called while the bar is down, it stays down a whole toll more', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'soundDues').length).toBe(1);
    run(sim, 2 + 3);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, DUES.toll - 0.5);
    expect(tolling(sim)).toBe(true);
    run(sim, 1);
    expect(tolling(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('helsingor');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'soundDues').length, fx(sim, 'stageEvent', 'soundDues').length];

  test('it keeps time with the wave: shut for 18 s, 4 s of trumpets, the bar down for 9, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, DUES.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, DUES.calm + 0.2).sim)).toEqual([1, 0]);
    const down = wave(2, DUES.calm + DUES.warn + 0.5);
    expect(count(down.sim)).toEqual([1, 1]);
    expect(tolling(down.sim)).toBe(true);
    const again = wave(4, TURN + DUES.calm + DUES.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(TURN).toBe(31);
    expect(DUES.fromWave).toBe(2);
  });

  test('between waves the bar goes up, the same seed takes the same tolls, and nowhere else pays them', () => {
    const sim = sandbox('helsingor');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + DUES.calm + DUES.warn + 2);
    expect(tolling(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(barLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('helsingor', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 12, 12);
      build(s, 'frost', 11, 10);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    soundDues.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.duesFrom).toBeUndefined();
  });
});

describe('The Ghost on the Battlements', () => {
  /** The ghost on the castle road at (10, 7), with towers at 1, 1.4 and 2.2 tiles and one 3.6 tiles off. */
  const scene = () => {
    const sim = sandbox('helsingor');
    const ghost = spawn(sim, 'miniBoss', 37);
    ghost.baseSpeed = 0;
    ghost.hp = ghost.maxHp = 1e6;
    const towers = [build(sim, 'archer', 10, 6), build(sim, 'archer', 11, 6), build(sim, 'archer', 12, 8), build(sim, 'archer', 13, 5)];
    return { sim, ghost, towers };
  };
  const ability = (type: string) => helsingor.miniBoss.abilities.find((a) => a.type === type)!;

  test('warded, as quick as a soldier, no shove moves it, and both bosses work in the Training Ground', () => {
    expect([helsingor.miniBoss.defence, helsingor.miniBoss.speedMul, helsingor.miniBoss.immuneKnockback]).toEqual(['ward', 1, true]);
    expect(practiceBoss('battlementGhost')!.missing).toEqual([]);
    expect(practiceBoss('holgerDanske')!.missing).toEqual([]);
    const { sim, ghost } = scene();
    const here = ghost.dist;
    sim.knockback(ghost, 2);
    expect(ghost.dist).toBe(here);
  });

  test('Remember Me every 9 s: after 1.5 s of pointing the two nearest towers in reach work at half pace for 5 s', () => {
    const a = ability('remember');
    expect([a.every, a.telegraph, a.params.count, a.params.range, a.params.rate, a.params.haunt]).toEqual([9, 1.5, 2, 3, 0.5, 5]);
    const { sim, ghost, towers } = scene();
    only(ghost, 0);
    const pace0 = towers.map((t) => sim.towerRate(t));
    run(sim, 9.1);
    expect(fx(sim, 'bossTelegraph', 'remember').length).toBe(1);
    run(sim, 1.5);
    expect(towers.map((t) => sim.towerRate(t) / pace0[towers.indexOf(t)]!)).toEqual([0.5, 0.5, 1, 1]);
    expect(fx(sim, 'fx', 'haunt').map((e) => e.id)).toEqual([towers[0]!.id, towers[1]!.id]);
    expect(fx(sim, 'fx', 'remember')[0]!.v).toBe(2);
    // Asked again while those two still remember, it passes them over for the next in reach, and only that one.
    ghost.abilities[0]!.next = sim.tick + 1;
    run(sim, 1.6);
    expect(fx(sim, 'fx', 'haunt').map((e) => e.id)).toEqual([towers[0]!.id, towers[1]!.id, towers[2]!.id]);
    expect(fx(sim, 'fx', 'remember')[1]!.v).toBe(1);
    run(sim, a.params.haunt!);
    expect(towers.every((t, i) => sim.towerRate(t) === pace0[i])).toBe(true);
  });

  test('frozen or stunned while it points, nobody is asked', () => {
    const { sim, ghost, towers } = scene();
    only(ghost, 0);
    run(sim, 9.5);
    sim.stun(ghost, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:remember').length).toBe(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'haunt').length).toBe(0);
    expect(towers.every((t) => sim.tick >= (t.dreadUntil ?? 0))).toBe(true);
  });

  test('Here and Everywhere at 60% and 30%: it sinks for 1.5 s, out of harm, and comes up 4 tiles on, never within 6 of Her', () => {
    const h = ability('hicEtUbique');
    expect([h.atHp, h.telegraph, h.params.duration, h.params.tiles, h.params.keep]).toEqual([[0.6, 0.3], 1, 1.5, 4, 6]);
    const { sim, ghost } = scene();
    only(ghost, 1);
    ghost.baseSpeed = 0.5;
    ghost.dist = 20;
    ghost.hp = ghost.maxHp * 0.59;
    run(sim, 1.1);
    expect(fx(sim, 'fx', 'ghostSinks').length).toBe(1);
    expect(underStage(sim, ghost)).toBe(true);
    const down = ghost.dist;
    // Nothing reaches it but the one point every hit always does.
    expect(sim.damage(ghost, 100, 'physical', undefined, null)).toBe(1);
    run(sim, 1);
    expect(ghost.dist).toBe(down);
    run(sim, 0.6);
    expect(underStage(sim, ghost)).toBe(false);
    const up = fx(sim, 'fx', 'ghostRises');
    expect(up.length).toBe(1);
    expect(up[0]!.v).toBeCloseTo(down + 4);
    expect(sim.damage(ghost, 100, 'physical', undefined, null)).toBeCloseTo(150);
    // Near Her it comes up where it went down, not past the last six tiles.
    const near = scene();
    only(near.ghost, 1);
    near.ghost.dist = 49;
    near.ghost.hp = near.ghost.maxHp * 0.59;
    run(near.sim, 1 + 1.5 + 0.1);
    expect(fx(near.sim, 'fx', 'ghostRises')[0]!.v).toBe(49);
  });
});

describe('Holger Danske', () => {
  /** Holger on Stengade, nobody about. */
  const scene = () => {
    const sim = sandbox('helsingor');
    const boss = spawn(sim, 'boss', 20);
    boss.hp = boss.maxHp = 1e7;
    boss.baseSpeed = 1;
    return { sim, boss };
  };
  const ability = (type: string) => helsingor.boss.abilities.find((a) => a.type === type)!;

  test('armoured, slow and past all shoving', () => {
    expect([helsingor.boss.defence, helsingor.boss.immuneKnockback, helsingor.boss.speedMul]).toEqual(['armour', true, 0.75]);
    const { sim, boss } = scene();
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('Forty Winks every 13 s: after 1.5 s he sleeps 3 s on his feet, and takes 40% of the harm while he does', () => {
    const d = ability('doze');
    expect([d.every, d.telegraph, d.params.sleep, d.params.guard]).toEqual([13, 1.5, 3, 0.4]);
    const { sim, boss } = scene();
    only(boss, 0);
    // Arcane goes through armour half as much again.
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(150);
    run(sim, 13.1);
    expect(fx(sim, 'bossTelegraph', 'doze').length).toBe(1);
    run(sim, 1.5);
    expect(fx(sim, 'fx', 'doze').length).toBe(1);
    expect(dozing(sim, boss)).toBe(true);
    expect(sim.speedOf(boss)).toBe(0);
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(60);
    run(sim, 3);
    expect(dozing(sim, boss)).toBe(false);
    expect(sim.speedOf(boss)).toBeCloseTo(1);
    expect(sim.damage(boss, 100, 'arcane', undefined, null)).toBeCloseTo(150);
  });

  test('Denmark Is in Danger at half health: awake for good, every slow gone, a third faster, three knights behind him, and no more dozing', () => {
    const w = ability('awaken');
    expect([w.atHp, w.telegraph, w.params.pace, w.params.count, ROLE_ORDER[w.params.role!]]).toEqual([[0.5], 1.5, 1.3, 3, 'shieldbearer']);
    const { sim, boss } = scene();
    sim.applySlow(boss, 'test', 0.5, 60);
    expect(sim.speedOf(boss)).toBeCloseTo(0.5);
    boss.hp = boss.maxHp * 0.49;
    run(sim, 1.6);
    expect(awake(boss)).toBe(true);
    expect(fx(sim, 'fx', 'awaken').length).toBe(1);
    expect(sim.speedOf(boss)).toBeCloseTo(1.3);
    const knights = sim.enemies.filter((e) => !e.dead && e.kind === 'shieldbearer');
    expect(knights.length).toBe(3);
    expect(fx(sim, 'fx', 'knight').length).toBe(3);
    expect(knights.every((k) => k.dist < boss.dist)).toBe(true);
    // Awake, he never nods off again, and he wakes only once.
    run(sim, 30);
    expect(fx(sim, 'fx', 'doze').length).toBe(0);
    boss.hp = boss.maxHp * 0.2;
    run(sim, 2);
    expect(fx(sim, 'fx', 'awaken').length).toBe(1);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('helsingor', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('helsingor', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
