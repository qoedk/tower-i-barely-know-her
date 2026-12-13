import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { CABLE, DOCTOR, MOORED, capetown } from '../../src/data/worlds/capetown';
import { en } from '../../src/i18n/en';
import { faded, sunk } from '../../src/sim/abilities/capetown';
import { blowing, capeDoctor, windLevel } from '../../src/sim/events/capetown';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = DOCTOR.calm + DOCTOR.warn + DOCTOR.blow;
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

describe('Cape Town map', () => {
  const map = new GameMap(capetown.map);
  const r = map.groundRoutes[0]!;
  const find = (type: string) => capetown.map.scenery.filter((s) => s.type === type);

  test('the twenty-fourth world and the last: tier 23, straight after Tromsø, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('capetown')).toBe(23);
    expect(WORLD_IDS[22]).toBe('tromso');
    expect(WORLD_IDS.length).toBe(24);
    expect(WORLD_BALANCE.capetown).not.toEqual(WORLD_BALANCE.oslo);
    // Every world past Venice opens with Venice's purse knob, which the rule grows by 5% a world (decision 57).
    expect(WORLD_BALANCE.capetown.startCoins).toBe(2.6);
    expect(capetown.unlocks).toEqual([]);
  });

  test('one swing bridge over the harbour, the city in terraces up to the table, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.tafelberg).toBe(47);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(100);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    // She stands on the table, the highest ground there is, at the top of the zig-zag path.
    expect([map.monument.x, map.monument.z]).toEqual([13, 1]);
    expect(map.monument.y).toBe(2.5);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    // The ground only climbs towards the mountain, and nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) {
      expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
      expect(r.points[i]!.y).toBeGreaterThanOrEqual(r.points[i - 1]!.y);
    }
    // The swing bridge carries the road west across the cut between the basins.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER', 'WATER']);
    expect(capetown.map.bridges!.map((b) => b.style)).toEqual(['swing']);
  });

  test('the road is not a big S: twelve turns, no straight over seven tiles, switchbacks up the City Bowl', () => {
    const corners = capetown.map.routes.tafelberg!;
    expect(corners.length - 2).toBe(12);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(47);
    // The long streets run west, east, west, east and west again, each one a street higher than the last.
    const streets = corners.slice(1).map((c, i) => ({ dx: c[0] - corners[i]![0], z: c[1] })).filter((l) => Math.abs(l.dx) >= 6);
    expect(streets.map((l) => [Math.sign(l.dx), l.z])).toEqual([[-1, 12], [-1, 10], [1, 8], [1, 6], [-1, 4]]);
    // No tile is walked twice.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
  });

  test('it is the city: the mountain at the back between its peaks, the Bo-Kaap on the right, the Castle on the left, the harbour and the beach in front', () => {
    const [devils] = find('devilsPeak'), [lion] = find('lionsHead');
    expect(devils!.x).toBeLessThan(map.monument.x);
    expect(lion!.x).toBeGreaterThan(map.monument.x);
    for (const peak of [devils!, lion!]) expect(peak.z).toBeLessThan(2);
    // Nineteen painted houses on the slope of Signal Hill, in four colours.
    const houses = find('house');
    expect(houses.length).toBe(19);
    expect(houses.every((h) => h.x >= 20 && h.z >= 3 && h.z <= 7)).toBe(true);
    expect(new Set(houses.map((h) => h.n)).size).toBe(4);
    expect(find('castle')[0]!.x).toBeLessThan(3);
    for (const type of ['castle', 'garden', 'clockTower', 'cableStation', 'lighthouse', 'ships']) expect(find(type).length, type).toBe(1);
    // The clock tower stands by the swing bridge; the penguins keep to the beach in the corner.
    const clock = find('clockTower')[0]!;
    expect(Math.abs(clock.z - 12)).toBeLessThanOrEqual(1);
    expect(find('penguins').every((p) => p.x >= 21 && p.z >= 12)).toBe(true);
    // Table Bay runs along the front: the last row that is island is water from the Castle to the jetty.
    for (let x = 0; x <= 18; x++) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
    // The cable car runs from its lower station to the top of the table.
    expect(map.tile(Math.round(CABLE.from.x), Math.round(CABLE.from.z))!.type).toBe('SCENERY');
    expect(map.tile(Math.round(CABLE.to.x), Math.round(CABLE.to.z))!.y).toBe(2.5);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of capetown.eggs)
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

  test('props keep off the road, off build ground and out of the water, and a good few stand inside the city', () => {
    let interior = 0;
    const her = (it: { x: number; z: number }): boolean => it.x === map.monument.x && it.z === map.monument.z;
    for (const it of capetown.map.scenery) {
      // The map-wide dressing (the scrub, the quays, the sand, the ships) is one item each, anchored on Her tile.
      if (her(it)) {
        expect(['fynbos', 'quays', 'sand', 'ships'], it.type).toContain(it.type);
        continue;
      }
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type, `${it.type} at ${it.x},${it.z}`).toBe('SCENERY');
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(8);
    for (const [x, z] of capetown.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
  });

  test('the city, the waterfront and the shipping area: blocks up the eastern edge, sheds and a wheel by the beach, cranes and boxes under the Castle', () => {
    // The taller blocks stand where nothing is behind them: on the board's left-hand edge, with no build tile on the
    // diagonal the camera looks down. The one beside them (at x = 1) has only scenery behind it too.
    const blocks = find('block'), old = find('oldHouse');
    expect(blocks.length).toBe(4);
    expect(old.length).toBe(4);
    for (const b of blocks) {
      expect(b.x).toBeLessThanOrEqual(1);
      for (const k of [1, 2]) expect(map.buildable(Math.round(b.x) - k, Math.round(b.z) - k, 1), `behind the block at ${b.x},${b.z}`).toBe(false);
    }
    // The waterfront: three sheds in a row behind the quay and one wheel, all right of the clock tower.
    const sheds = find('shed');
    expect(sheds.length).toBe(3);
    expect(new Set(sheds.map((s) => s.z)).size).toBe(1);
    expect(find('wheel').length).toBe(1);
    for (const it of [...sheds, ...find('wheel')]) expect(it.x).toBeGreaterThan(find('clockTower')[0]!.x);
    // The shipping area: the boxes and two cranes on the quay below the Castle, the ship alongside on the water in front.
    const cranes = find('crane'), castle = find('castle')[0]!;
    expect(find('containers').length).toBe(1);
    expect(cranes.length).toBe(2);
    for (const c of cranes) {
      expect(c.z).toBeGreaterThan(castle.z + 1);
      expect(c.x).toBeLessThan(3);
      // A crane is the one tall thing in front of the city: nothing may be built on the diagonal behind it.
      for (const k of [1, 2]) expect(map.buildable(Math.round(c.x) - k, Math.round(c.z) - k, 1)).toBe(false);
    }
    expect(MOORED.alongside.every(([x, z]) => z === Math.round(cranes[0]!.z) + 1 && x <= 2)).toBe(true);
  });

  test('what is afloat takes seven water tiles and no build tile loses its place by the sea', () => {
    expect(capetown.map.reefs).toEqual([...MOORED.anchored, ...MOORED.alongside, ...MOORED.cove]);
    expect(capetown.map.reefs!.length).toBe(7);
    for (const [x, z] of capetown.map.reefs!) {
      expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
      expect(map.floatable(x, z, 1)).toBe(false);
    }
    // The ships are moored on water that stays water: the board is the one it was, and every build tile by the sea
    // is by the sea still.
    const open = new GameMap({ ...capetown.map, reefs: [] });
    const beside = (m: GameMap): string[] => m.tiles.filter((t) => m.buildable(t.x, t.z, 1) && m.besideWater(t.x, t.z, 1)).map((t) => `${t.x},${t.z}`);
    expect(beside(map)).toEqual(beside(open));
    expect(open.tiles.filter((t) => open.floatable(t.x, t.z, 1)).length - map.tiles.filter((t) => map.floatable(t.x, t.z, 1)).length).toBe(7);
    // The basin by the swing bridge and the water beside the jetty's landward end stay open.
    for (const [x, z] of [[15, 11], [16, 11], [17, 11], [20, 13]] as const) expect(map.floatable(x, z, 1), `${x},${z}`).toBe(true);
  });

  test('world rules and words: Sun shrugged off, Frost feared, the Cape Doctor as the stage event, nothing left unnamed', () => {
    expect(capetown.shrugsOff).toBe('sun');
    expect(capetown.fears).toBe('frost');
    expect(capetown.stageEvent).toBe('capeDoctor');
    expect([capetown.miniBoss.id, capetown.boss.id]).toEqual(['dutchman', 'adamastor']);
    const words = en as unknown as {
      world: { capetown: Record<string, unknown> };
      enemy: { capetown: Record<string, string> };
      egg: { capetown: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      track: Record<string, string>;
      boss: Record<string, { name: string }>;
      ability: Record<string, { name: string; warn?: string }>;
    };
    expect(Object.keys(words.enemy.capetown).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.capetown).sort()).toEqual(capetown.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.capetown)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['capetown-calm']).toBe(words.world.capetown.title);
    expect([words.boss.dutchman!.name, words.boss.adamastor!.name]).toEqual(['The Flying Dutchman', 'Adamastor']);
    for (const a of [...capetown.miniBoss.abilities, ...capetown.boss.abilities]) {
      expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
      expect(words.ability[a.type]?.name, a.type).toBeTruthy();
    }
    // No em dashes anywhere in the city's words.
    expect(JSON.stringify([words.world.capetown, words.enemy.capetown, words.egg.capetown, words.boss.dutchman, words.boss.adamastor])).not.toContain('—');
  });
});

describe('The Cape Doctor (stage event)', () => {
  /**
   * A sandbox in still air: a penguin on the street east past the Company's Garden (wind at its back), another on
   * the foreshore street west (into the wind), a gull, and the Dutchman.
   */
  const scene = () => {
    const sim = sandbox('capetown');
    const east = spawn(sim, 'soldier', 20), west = spawn(sim, 'soldier', 10), gull = spawn(sim, 'flyer', 5), ship = spawn(sim, 'miniBoss', 30);
    pace(0.1, east, west, gull, ship);
    for (const a of ship.abilities) a.next = 1e9;
    return { sim, east, west, gull, ship };
  };

  test('called by hand: 4 s of cloth on the mountain, then 10 s of wind; downhill at 150%, uphill at 90%, gulls at 60%, the Dutchman unmoved', () => {
    const { sim, east, west, gull, ship } = scene();
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'capeDoctor');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([DOCTOR.warn, 13, 1]);
    run(sim, DOCTOR.warn - 0.1);
    expect(blowing(sim)).toBe(false);
    expect(windLevel(sim)).toBeGreaterThan(0.4);
    expect(sim.speedOf(east)).toBeCloseTo(0.1);
    run(sim, 0.2);
    expect(blowing(sim)).toBe(true);
    expect(fx(sim, 'stageEvent', 'capeDoctor').length).toBe(1);
    expect(sim.speedOf(east)).toBeCloseTo(0.1 * DOCTOR.tail);
    expect(sim.speedOf(west)).toBeCloseTo(0.1 * DOCTOR.head);
    expect(sim.speedOf(gull)).toBeCloseTo(0.1 * DOCTOR.hang);
    expect(sim.speedOf(ship)).toBeCloseTo(0.1);
    // A slow still bites on top of the wind.
    sim.applySlow(east, 'test', 0.5, 5);
    expect(sim.speedOf(east)).toBeCloseTo(0.1 * DOCTOR.tail * 0.5);
    run(sim, DOCTOR.blow);
    expect(blowing(sim)).toBe(false);
    expect(windLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'doctorDrops').length).toBe(1);
    run(sim, 0.1);
    expect(sim.speedOf(west)).toBeCloseTo(0.1);
  });

  test('one that is gathering is not called twice; one that is blowing blows a whole spell more', () => {
    const { sim, west } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'capeDoctor').length).toBe(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, DOCTOR.blow - 0.5);
    expect(blowing(sim)).toBe(true);
    expect(sim.speedOf(west)).toBeCloseTo(0.1 * DOCTOR.head);
    run(sim, 1);
    expect(blowing(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('capetown');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'capeDoctor').length, fx(sim, 'stageEvent', 'capeDoctor').length];

  test('it keeps time with the wave: still for 20 s, 4 s of cloth, wind for 10, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, DOCTOR.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, DOCTOR.calm + 0.2).sim)).toEqual([1, 0]);
    const blowingNow = wave(2, DOCTOR.calm + DOCTOR.warn + 0.5);
    expect(count(blowingNow.sim)).toEqual([1, 1]);
    // The walker stands at the foot of the Bo-Kaap on Wale Street, heading up towards the mountain.
    expect(blowingNow.sim.speedOf(blowingNow.walker)).toBeCloseTo(0.001 * DOCTOR.head);
    const again = wave(4, TURN + DOCTOR.calm + DOCTOR.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(TURN).toBe(34);
    expect(DOCTOR.fromWave).toBe(2);
  });

  test('between waves the air is still, the same seed gives the same weather, and nowhere else is blown on', () => {
    const sim = sandbox('capetown');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + DOCTOR.calm + DOCTOR.warn + 2);
    expect(blowing(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(windLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('capetown', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 14, 7);
      build(s, 'frost', 12, 9);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    capeDoctor.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.doctorFrom).toBeUndefined();
  });
});

describe('The Flying Dutchman', () => {
  /** The Dutchman on the street east past the Company's Garden, held still and very hard to sink. */
  const scene = () => {
    const sim = sandbox('capetown');
    const ship = spawn(sim, 'miniBoss', 24);
    ship.baseSpeed = 0;
    ship.hp = ship.maxHp = 1e6;
    return { sim, ship };
  };
  const ability = (type: string) => capetown.miniBoss.abilities.find((a) => a.type === type)!;

  test('warded, the pace of a soldier, and both of its tricks work in the Training Ground', () => {
    expect([capetown.miniBoss.defence, capetown.miniBoss.speedMul, capetown.miniBoss.immuneKnockback]).toEqual(['ward', 1, false]);
    expect(practiceBoss('dutchman')!.missing).toEqual([]);
    expect(practiceBoss('adamastor')!.missing).toEqual([]);
  });

  test('Fade every 10 s: after 1 s it goes thin for 3 s and only 30% of any harm reaches it; a stun while it fades calls it off', () => {
    const f = ability('fade');
    expect([f.every, f.telegraph, f.params.duration, f.params.taken]).toEqual([10, 1, 3, 0.3]);
    const { sim, ship } = scene();
    only(ship, 0);
    const solid = sim.damage(ship, 100, 'physical', undefined, null);
    ship.hp = ship.maxHp;
    run(sim, 10.1);
    expect(fx(sim, 'bossTelegraph', 'fade').length).toBe(1);
    run(sim, 1);
    expect(faded(sim, ship)).toBe(true);
    expect(fx(sim, 'fx', 'fade').length).toBe(1);
    expect(sim.damage(ship, 100, 'physical', undefined, null)).toBeCloseTo(solid * 0.3);
    ship.hp = ship.maxHp;
    run(sim, 3);
    expect(faded(sim, ship)).toBe(false);
    expect(sim.damage(ship, 100, 'physical', undefined, null)).toBeCloseTo(solid);

    const again = scene();
    only(again.ship, 0);
    again.ship.abilities[0]!.next = again.sim.tick + 1;
    run(again.sim, 0.5);
    again.sim.stun(again.ship, 0.5, true);
    expect(fx(again.sim, 'bossAbility', 'cancel:fade').length).toBe(1);
    run(again.sim, 1);
    expect(faded(again.sim, again.ship)).toBe(false);
  });

  test('Never Port: sunk the first time, it lies in the fog for 2.5 s out of reach, then sails on 3 tiles back with 35% of its health', () => {
    const n = ability('neverPort');
    expect([n.telegraph, n.params.hp, n.params.delay, n.params.back]).toEqual([0, 0.35, 2.5, 3]);
    const { sim, ship } = scene();
    only(ship, 1);
    const here = ship.dist;
    sim.damage(ship, 2e6, 'arcane', undefined, null);
    expect(ship.dead).toBe(false);
    expect(sunk(sim, ship)).toBe(true);
    expect(ship.hp / ship.maxHp).toBeCloseTo(0.35);
    expect(ship.dist).toBeCloseTo(here - 3);
    expect(fx(sim, 'fx', 'neverPort').length).toBe(1);
    // Down in the fog a blow does no more than the least any blow does.
    expect(sim.damage(ship, 1000, 'physical', undefined, null)).toBe(1);
    run(sim, 2.6);
    expect(sunk(sim, ship)).toBe(false);
    expect(sim.damage(ship, 100, 'physical', undefined, null)).toBeGreaterThan(0);
    // Once is all: the second time it goes down, it stays down.
    sim.damage(ship, 2e6, 'arcane', undefined, null);
    expect(ship.dead).toBe(true);
    expect(fx(sim, 'fx', 'neverPort').length).toBe(1);
  });

  test('sunk while Frozen, it stays sunk: ice holds it fast', () => {
    const { sim, ship } = scene();
    only(ship, 1);
    sim.freeze(ship, 2, 'frost', true);
    expect(sim.isFrozen(ship)).toBe(true);
    sim.damage(ship, 2e6, 'arcane', undefined, null);
    expect(ship.dead).toBe(true);
    expect(fx(sim, 'fx', 'neverPortDenied').length).toBe(1);
    expect(fx(sim, 'fx', 'neverPort').length).toBe(0);
  });
});

describe('Adamastor', () => {
  /** Adamastor on the street east under the Bo-Kaap at (14, 6), with Archers one, about two and about three and a half tiles off. */
  const scene = () => {
    const sim = sandbox('capetown');
    const boss = spawn(sim, 'boss', 29);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    const towers = [build(sim, 'archer', 14, 7), build(sim, 'archer', 16, 7), build(sim, 'archer', 16, 9)];
    return { sim, boss, towers };
  };
  const ability = (type: string) => capetown.boss.abilities.find((a) => a.type === type)!;

  test('armoured, slow and past all shoving', () => {
    expect([capetown.boss.defence, capetown.boss.immuneKnockback, capetown.boss.speedMul]).toEqual(['armour', true, 0.8]);
    const { sim, boss } = scene();
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('Squall every 12 s: after 2 s every tower within 3.5 tiles works at half its pace for 5 s, and a tap does not dry it', () => {
    const s = ability('squall');
    expect([s.every, s.telegraph, s.params.range, s.params.rate, s.params.duration]).toEqual([12, 2, 3.5, 0.5, 5]);
    const { sim, boss, towers } = scene();
    only(boss, 0);
    const pace0 = towers.map((t) => sim.towerRate(t));
    run(sim, 12.1);
    expect(fx(sim, 'bossTelegraph', 'squall').length).toBe(1);
    run(sim, 2);
    const broke = fx(sim, 'fx', 'squall');
    expect([broke[0]!.v, broke[0]!.x2]).toEqual([2, 3.5]);
    expect(towers.map((t, i) => sim.towerRate(t) / pace0[i]!)).toEqual([0.5, 0.5, 1]);
    sim.apply({ type: 'TapTower', id: towers[0]!.id });
    expect(sim.towerRate(towers[0]!)).toBeCloseTo(pace0[0]! * 0.5);
    run(sim, 5);
    expect(towers.map((t, i) => sim.towerRate(t) / pace0[i]!)).toEqual([1, 1, 1]);
  });

  test('frozen or stunned while he lifts his arms, the squall does not break', () => {
    const { sim, boss, towers } = scene();
    only(boss, 0);
    run(sim, 12.5);
    sim.stun(boss, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:squall').length).toBe(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'squall').length).toBe(0);
    expect(towers.every((t) => sim.tick >= (t.dreadUntil ?? 0))).toBe(true);
  });

  test('Boulder every 16 s: after 1.5 s the costliest tower within 5 tiles is knocked out for 4 s, and one already out is passed over', () => {
    const b = ability('boulder');
    expect([b.every, b.telegraph, b.params.range, b.params.stun]).toEqual([16, 1.5, 5, 4]);
    const { sim, boss, towers } = scene();
    only(boss, 1);
    // The furthest is the costliest, and still in his reach.
    for (let i = 0; i < 2; i++) sim.apply({ type: 'Upgrade', id: towers[2]!.id });
    const out = (): boolean[] => towers.map((t) => sim.tick < t.disabledUntil && t.disabledKind === 'stun');
    run(sim, 16.1);
    expect(fx(sim, 'bossTelegraph', 'boulder').length).toBe(1);
    run(sim, 1.5);
    expect(out()).toEqual([false, false, true]);
    const rock = fx(sim, 'fx', 'boulder')[0]!;
    expect([rock.id, rock.v, rock.x2, rock.z2]).toEqual([towers[2]!.id, 4, towers[2]!.cx, towers[2]!.cz]);
    // The next rock, with that one still out, goes to the costliest of the rest (the earlier built on a tie).
    towers[2]!.disabledUntil = sim.tick + 1e6;
    boss.abilities[1]!.next = sim.tick + 1;
    run(sim, 1.6);
    expect(out()).toEqual([true, false, true]);
  });

  test('Cape of Storms at half health: from then on towers within 2.5 tiles of him work at 70%, and it lifts as he goes by', () => {
    const c = ability('capeOfStorms');
    expect([c.atHp, c.telegraph, c.params.radius, c.params.rate]).toEqual([[0.5], 1.5, 2.5, 0.7]);
    const { sim, boss, towers } = scene();
    only(boss, 2);
    const pace0 = towers.map((t) => sim.towerRate(t));
    run(sim, 2);
    expect(fx(sim, 'fx', 'capeOfStorms').length).toBe(0);
    boss.hp = boss.maxHp * 0.45;
    run(sim, 1.6);
    expect(fx(sim, 'fx', 'capeOfStorms').length).toBe(1);
    expect(towers.map((t, i) => Math.round((sim.towerRate(t) / pace0[i]!) * 100) / 100)).toEqual([0.7, 0.7, 1]);
    // Moved on up the road, out of reach of all three, and their pace comes back.
    boss.dist = 40;
    sim.map.posAt(boss.route, boss.dist, boss);
    run(sim, 0.1);
    expect(towers.map((t, i) => sim.towerRate(t) / pace0[i]!)).toEqual([1, 1, 1]);
    // Once is all.
    boss.hp = boss.maxHp * 0.2;
    run(sim, 2);
    expect(fx(sim, 'fx', 'capeOfStorms').length).toBe(1);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('capetown', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('capetown', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
