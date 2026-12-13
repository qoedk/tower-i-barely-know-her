import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { STATUS } from '../../src/data/economy';
import { ROLE_ORDER } from '../../src/data/enemies';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { AURORA, CABLE, tromso } from '../../src/data/worlds/tromso';
import { en } from '../../src/i18n/en';
import { lyingFlat, unhitched } from '../../src/sim/abilities/tromso';
import { glowing, lightsLevel, northernLights } from '../../src/sim/events/tromso';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = AURORA.calm + AURORA.warn + AURORA.glow;
const [GREEN, VIOLET] = AURORA.colours;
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

describe('Tromsø map', () => {
  const map = new GameMap(tromso.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => tromso.map.scenery.filter((s) => s.type === type);

  test('the twenty-third world: tier 22, after Helsingør, with its own balance row and the purse it was given', () => {
    expect(WORLD_IDS.indexOf('tromso')).toBe(22);
    expect(WORLD_IDS[21]).toBe('helsingor');
    expect(WORLD_BALANCE.tromso).not.toEqual(WORLD_BALANCE.oslo);
    // Every world past Venice opens with Venice's purse knob, which the rule grows by 5% a world (decision 57).
    expect(WORLD_BALANCE.tromso.startCoins).toBe(2.6);
    expect(tromso.unlocks).toEqual([]);
  });

  test('one bridge high over the harbour street and the strait, three levels, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.strait).toBe(58);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(2);
    expect(s.build).toBeGreaterThanOrEqual(80);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    // She stands on the highest ground there is, on her own rise at the mainland end of the bridge.
    expect(map.monument.y).toBe(Math.max(...land.map((t) => t.y)));
    expect(map.monument.y).toBe(2);
    expect([map.monument.x, map.monument.z]).toEqual([15, 0]);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // The bridge leaves the island over the harbour street the road came in by, then crosses the strait.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['PATH', 'WATER', 'WATER', 'WATER', 'WATER']);
    expect(tromso.map.bridges!.map((b) => b.style)).toEqual(['cantilever']);
  });

  test('the road is not a big S: fifteen turns, no straight over seven tiles, and it walks under the bridge it later crosses', () => {
    const corners = tromso.map.routes.strait!;
    expect(corners.length - 2).toBe(15);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(58);
    // South down the harbour street, then up and down the streets of wooden houses, beside themselves.
    expect([at(0), at(7), at(9), at(12), at(14), at(20), at(22)]).toEqual(['9,0', '9,7', '7,7', '7,4', '5,4', '5,10', '3,10']);
    // The only tile walked twice is the harbour street's under the deck: once beneath it, once over it.
    const seen = r.points.map((p) => `${p.x},${p.z}`);
    const twice = seen.filter((k, i) => seen.indexOf(k) !== i);
    expect(twice).toEqual(['9,1']);
    const both = r.points.map((p, i) => ({ p, i })).filter(({ p }) => p.x === 9 && p.z === 1);
    expect(both.map(({ i }) => r.deck[i] ?? false)).toEqual([false, true]);
  });

  test('it is the city: the wooden town on the island, the strait, the coastal ship at the quay, Polaria south of it, the cable car and the mountain behind Her', () => {
    // The strait runs north to south down the middle of the board.
    for (let z = 0; z <= 12; z++) for (let x = 10; x <= 13; x++) expect(map.tile(x, z)!.type, `${x},${z}`).toBe('WATER');
    expect(find('row').length).toBeGreaterThanOrEqual(6);
    for (const h of find('row')) expect(h.x).toBeLessThan(10);
    for (const type of ['ship', 'polaria', 'mountain', 'station']) expect(find(type).length, type).toBe(1);
    const [ship] = find('ship'), [polaria] = find('polaria'), [mountain] = find('mountain'), [station] = find('station');
    expect(map.tile(Math.round(ship!.x), Math.round(ship!.z))!.type).toBe('WATER');
    expect(polaria!.x).toBeLessThan(10);
    expect(polaria!.z).toBeGreaterThan(ship!.z);
    // The cable runs from the valley station up the mountain behind Her, rising all the way.
    expect(mountain!.x).toBeGreaterThan(map.monument.x);
    expect(CABLE.to.y).toBeGreaterThan(CABLE.from.y + 1.5);
    expect(Math.hypot(CABLE.from.x - station!.x, CABLE.from.z - station!.z)).toBeLessThan(0.5);
    // Her at the mainland end of the bridge.
    const [bridge] = tromso.map.bridges!;
    expect(Math.abs(bridge!.to[0] - map.monument.x)).toBeLessThanOrEqual(1);
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of tromso.eggs)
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

  test('props keep off the road and build ground, the boats and the ship keep to the water, and a good few stand inside the city', () => {
    let interior = 0;
    for (const it of tromso.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || (it.type === 'ship' && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 13 && it.x >= 2 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    for (const it of tromso.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    for (const [x, z] of tromso.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
  });

  test('world rules and words: Tide shrugged off, Sun feared, the Northern Lights as the stage event, nothing left unnamed', () => {
    expect(tromso.shrugsOff).toBe('tide');
    expect(tromso.fears).toBe('sun');
    expect(tromso.stageEvent).toBe('northernLights');
    expect([tromso.miniBoss.id, tromso.boss.id]).toEqual(['expedition', 'iceBear']);
    const words = en as unknown as {
      world: { tromso: Record<string, unknown> & { name: string } };
      enemy: { tromso: Record<string, string> };
      egg: { tromso: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      ability: Record<string, { name: string; warn: string }>;
      ui: { stageEvent: Record<string, string> };
      track: Record<string, string>;
      boss: Record<string, { name: string }>;
    };
    expect(words.world.tromso.name).toBe('Tromsø');
    expect(Object.keys(words.enemy.tromso).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.tromso).sort()).toEqual(tromso.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.tromso)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['tromso-calm']).toBe(words.world.tromso.title);
    for (const a of [...tromso.miniBoss.abilities, ...tromso.boss.abilities]) {
      expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
      expect(words.ability[a.type]?.name, a.type).toBeTruthy();
    }
    // Each colour's warning names the element it brings, so the colour is never the only sign.
    expect(words.ui.stageEvent.greenLights).toMatch(/Storm/);
    expect(words.ui.stageEvent.violetLights).toMatch(/Frost/);
    expect(JSON.stringify([words.world.tromso, words.enemy.tromso, words.egg.tromso, words.ui.stageEvent.greenLights, words.ui.stageEvent.violetLights])).not.toContain('—');
  });
});

describe('The Northern Lights (stage event)', () => {
  /** A sandbox under a quiet sky with a walker who does not die, and a Storm, a Frost and a Sun tower. */
  const scene = () => {
    const sim = sandbox('tromso');
    const walker = spawn(sim, 'soldier', 20);
    pace(0.1, walker);
    return { sim, walker };
  };

  test('called by hand: 4 s of gathering at Her, then 14 s of green; everything fears Storm instead of the Sun, then the Sun again', () => {
    const { sim, walker } = scene();
    expect([sim.affinity('sun'), sim.affinity('storm'), sim.affinity('tide')]).toEqual([STATUS.feared, 1, STATUS.resisted]);
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', GREEN.event);
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([AURORA.warn, 15, 0]);
    run(sim, AURORA.warn - 0.1);
    expect(glowing(sim)).toBeNull();
    expect(lightsLevel(sim).colour).toBe(GREEN);
    expect(lightsLevel(sim).level).toBeGreaterThan(0.4);
    expect(sim.fears()).toBe('sun');
    run(sim, 0.2);
    expect(glowing(sim)).toBe(GREEN);
    expect(fx(sim, 'stageEvent', GREEN.event).length).toBe(1);
    expect(sim.fears()).toBe('storm');
    expect([sim.affinity('sun'), sim.affinity('storm'), sim.affinity('frost'), sim.affinity('tide')]).toEqual([1, STATUS.feared, 1, STATUS.resisted]);
    // It bites in the damage itself.
    expect(sim.damage(walker, 100, 'elemental', 'storm', null)).toBeCloseTo(100 * STATUS.feared);
    run(sim, AURORA.glow);
    expect(glowing(sim)).toBeNull();
    expect(lightsLevel(sim).level).toBe(0);
    expect(sim.fears()).toBe('sun');
    expect(fx(sim, 'fx', 'lightsFade').length).toBe(1);
  });

  test('lights already in the sky are not called twice', () => {
    const { sim } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, AURORA.warn);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', GREEN.event).length + fx(sim, 'stageEventWarn', VIOLET.event).length).toBe(1);
    expect(glowing(sim)).toBe(GREEN);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('tromso');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return sim;
  };
  const count = (sim: Sim): number[] => [
    fx(sim, 'stageEventWarn', GREEN.event).length + fx(sim, 'stageEventWarn', VIOLET.event).length,
    fx(sim, 'stageEvent', GREEN.event).length + fx(sim, 'stageEvent', VIOLET.event).length,
  ];

  test('they keep time with the wave: quiet for 16 s, 4 s gathering, 14 s glowing, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80))).toEqual([0, 0]);
    expect(count(wave(2, AURORA.calm - 0.2))).toEqual([0, 0]);
    expect(count(wave(2, AURORA.calm + 0.2))).toEqual([1, 0]);
    expect(TURN).toBe(34);
    expect(AURORA.fromWave).toBe(2);
  });

  test('the colours take turns, and each wave begins on the other colour: wave 2 violet then green, wave 3 green then violet', () => {
    const lit = (n: number, s: number): Sim => wave(n, s);
    const a = lit(2, AURORA.calm + AURORA.warn + 0.5);
    expect(count(a)).toEqual([1, 1]);
    expect(glowing(a)).toBe(VIOLET);
    expect(a.fears()).toBe('frost');
    expect(a.affinity('frost')).toBe(STATUS.feared);
    const b = lit(2, TURN + AURORA.calm + AURORA.warn + 0.5);
    expect(count(b)).toEqual([2, 2]);
    expect(glowing(b)).toBe(GREEN);
    expect(b.fears()).toBe('storm');
    expect(glowing(lit(3, AURORA.calm + AURORA.warn + 0.5))).toBe(GREEN);
    // Between two glows the Sun is feared again.
    expect(lit(2, TURN + 1).fears()).toBe('sun');
  });

  test('between waves the sky clears, the same seed gives the same sky, and nowhere else has lights', () => {
    const sim = sandbox('tromso');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + AURORA.calm + AURORA.warn + 2);
    expect(glowing(sim)).not.toBeNull();
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(lightsLevel(sim).level).toBe(0);
    expect(sim.fears()).toBe('sun');
    const play = (): string => {
      const s = sandbox('tromso', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 4, 6);
      build(s, 'storm', 6, 6);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    northernLights.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.lightsFrom).toBeUndefined();
    expect(greece.fears()).toBe(greece.world.fears);
  });
});

describe('The Polar Expedition', () => {
  const scene = () => {
    const sim = sandbox('tromso');
    const sled = spawn(sim, 'miniBoss', 20);
    sled.hp = sled.maxHp = 1e6;
    return { sim, sled };
  };
  const ability = (type: string) => tromso.miniBoss.abilities.find((a) => a.type === type)!;

  test('no armour and no ward, a little quicker than a soldier, and every move of both bosses works in the Training Ground', () => {
    expect([tromso.miniBoss.defence, tromso.miniBoss.speedMul, tromso.miniBoss.immuneKnockback]).toEqual(['none', 1.1, false]);
    expect(practiceBoss('expedition')!.missing).toEqual([]);
    expect(practiceBoss('iceBear')!.missing).toEqual([]);
  });

  test('Mush every 10 s: after 1 s the sledge runs 3 tiles at 2.2 times its pace, past every slow; a stun while the dogs lean in calls it off', () => {
    const m = ability('mush');
    expect([m.every, m.telegraph, m.params.speedMul, m.params.tiles]).toEqual([10, 1, 2.2, 3]);
    const { sim, sled } = scene();
    only(sled, 0);
    sled.baseSpeed = 1;
    sim.applySlow(sled, 'test', 0.5, 60);
    sled.abilities[0]!.next = sim.tick + 1;
    run(sim, 1.1);
    expect(fx(sim, 'bossTelegraph', 'mush').length).toBe(1);
    run(sim, 1);
    expect(fx(sim, 'fx', 'mush').length).toBe(1);
    expect(sim.speedOf(sled)).toBeCloseTo(2.2);

    const again = scene();
    only(again.sled, 0);
    again.sled.baseSpeed = 1;
    again.sled.abilities[0]!.next = again.sim.tick + 1;
    run(again.sim, 0.5);
    again.sim.stun(again.sled, 0.5, true);
    expect(fx(again.sim, 'bossAbility', 'cancel:mush').length).toBe(1);
    run(again.sim, 1);
    expect(fx(again.sim, 'fx', 'mush').length).toBe(0);
  });

  test('Unhitch at half health: four dogs run on ahead of it, and the sledge goes at 60% of its pace and never runs again', () => {
    const u = ability('unhitch');
    expect([u.atHp, u.telegraph, u.params.count, u.params.ahead, u.params.slow, ROLE_ORDER[u.params.role!]]).toEqual([[0.5], 1, 4, 0.7, 0.6, 'runner']);
    const { sim, sled } = scene();
    only(sled, 1);
    sled.baseSpeed = 1;
    sled.hp = sled.maxHp * 0.45;
    run(sim, 1.05);
    expect(unhitched(sled)).toBe(true);
    const dogs = sim.enemies.filter((e) => !e.dead && e.kind === 'runner');
    expect(dogs.length).toBe(4);
    for (const d of dogs) expect(d.dist).toBeGreaterThan(sled.dist);
    expect(fx(sim, 'fx', 'unhitched').length).toBe(4);
    expect(sled.baseSpeed).toBeCloseTo(0.6);
    // With nobody to pull, the sledge does not run.
    sled.abilities[0]!.next = sim.tick + 1;
    run(sim, 2.5);
    expect(fx(sim, 'fx', 'mush').length).toBe(0);
    // Once is all.
    sled.hp = sled.maxHp * 0.2;
    run(sim, 2);
    expect(fx(sim, 'fx', 'unhitch').length).toBe(1);
  });
});

describe('The Ice Bear', () => {
  const scene = () => {
    const sim = sandbox('tromso');
    const bear = spawn(sim, 'boss', 24);
    bear.hp = bear.maxHp = 1e7;
    return { sim, bear };
  };
  const ability = (type: string) => tromso.boss.abilities.find((a) => a.type === type)!;

  test('armoured, slow and past all shoving', () => {
    expect([tromso.boss.defence, tromso.boss.immuneKnockback, tromso.boss.speedMul]).toEqual(['armour', true, 0.8]);
    const { sim, bear } = scene();
    bear.baseSpeed = 0;
    const here = bear.dist;
    sim.knockback(bear, 2);
    expect(bear.dist).toBe(here);
  });

  test('Whiteout every 12 s: after 1.5 s it lies flat for 3.5 s, takes a quarter of all harm and creeps at half its pace', () => {
    const w = ability('whiteout');
    expect([w.every, w.telegraph, w.params.duration, w.params.wardMul, w.params.creep]).toEqual([12, 1.5, 3.5, 0.25, 0.5]);
    const { sim, bear } = scene();
    only(bear, 0);
    bear.baseSpeed = 1;
    const full = sim.damage(bear, 100, 'elemental', 'storm', null);
    run(sim, 12.1);
    expect(fx(sim, 'bossTelegraph', 'whiteout').length).toBe(1);
    run(sim, 1.5);
    expect(lyingFlat(sim, bear)).toBe(true);
    expect(fx(sim, 'fx', 'whiteout')[0]!.v).toBe(3.5);
    expect(sim.speedOf(bear)).toBeCloseTo(0.5);
    expect(sim.damage(bear, 100, 'elemental', 'storm', null)).toBeCloseTo(full * 0.25);
    run(sim, 3.5);
    expect(lyingFlat(sim, bear)).toBe(false);
    expect(sim.speedOf(bear)).toBeCloseTo(1);
    expect(sim.damage(bear, 100, 'elemental', 'storm', null)).toBeCloseTo(full);
  });

  test('frozen or stunned while it settles, it stays on its feet', () => {
    const { sim, bear } = scene();
    only(bear, 0);
    bear.baseSpeed = 1;
    run(sim, 12.5);
    sim.stun(bear, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:whiteout').length).toBe(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'whiteout').length).toBe(0);
    expect(lyingFlat(sim, bear)).toBe(false);
  });

  test('at 66% and at 33% three Arctic foxes come trotting after it, a step apart', () => {
    const f = ability('followers');
    expect([f.atHp, f.params.count, ROLE_ORDER[f.params.role!]]).toEqual([[0.66, 0.33], 3, 'runner']);
    const { sim, bear } = scene();
    only(bear, 1);
    bear.baseSpeed = 0;
    const count = (): number => sim.enemies.filter((e) => !e.dead && e.kind === 'runner').length;
    bear.hp = bear.maxHp * 0.65;
    run(sim, 1.1);
    expect(count()).toBe(3);
    const foxes = sim.enemies.filter((e) => e.kind === 'runner');
    for (const fox of foxes) expect(fox.dist).toBeLessThan(bear.dist);
    bear.hp = bear.maxHp * 0.32;
    run(sim, 1.1);
    expect(fx(sim, 'fx', 'follower').length).toBe(6);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('tromso', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('tromso', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
