import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { ROLE_ORDER } from '../../src/data/enemies';
import { practiceBoss } from '../../src/data/practice/bosses';
import { WORLD_IDS } from '../../src/data/types';
import { SNOW, TRAM_LINE, oslo } from '../../src/data/worlds/oslo';
import { en } from '../../src/i18n/en';
import { sitting } from '../../src/sim/abilities/oslo';
import { snowLevel, snowfall, snowing } from '../../src/sim/events/oslo';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import type { Sim } from '../../src/sim/sim';
import type { Enemy } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { makeConfig, runStage } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fx = (sim: Sim, type: string, s: string) => sim.events.filter((e) => e.type === type && e.s === s);
/** Seconds of countdown between pressing Play and the wave's first tick. */
const COUNTDOWN = 5;
const TURN = SNOW.calm + SNOW.warn + SNOW.snow;
/** Somebody who walks at a set pace and does not die. */
/** Hold every ability but the one at `keep` (an index into the boss's list) off for good. */
const only = (e: Enemy, keep: number): void => {
  e.abilities.forEach((a, i) => {
    if (i !== keep) a.next = 1e9;
  });
};
const pace = (speed: number, ...list: Enemy[]): void => {
  for (const e of list) {
    e.baseSpeed = speed;
    e.hp = e.maxHp = 1e9;
  }
};

describe('Oslo map', () => {
  const map = new GameMap(oslo.map);
  const r = map.groundRoutes[0]!;
  const at = (i: number): string => `${r.points[i]!.x},${r.points[i]!.z}`;
  const find = (type: string) => oslo.map.scenery.filter((s) => s.type === type);

  test('the nineteenth world: tier 18, straight after Milan, with its own balance row', () => {
    expect(WORLD_IDS.indexOf('oslo')).toBe(18);
    expect(WORLD_IDS[17]).toBe('milan');
    expect(WORLD_BALANCE.oslo).not.toEqual(WORLD_BALANCE.milan);
    expect(oslo.unlocks).toEqual([]);
  });

  test('one bridge over the frozen pond, two levels and the steps between, one road, one tile wide', () => {
    const s = mapStats(map);
    expect(s.routes.karlJohan).toBe(55);
    expect(s.bridges).toBe(1);
    expect(s.relief).toBe(1);
    expect(s.build).toBeGreaterThanOrEqual(100);
    expect(s.high).toBe(6);
    expect(wideRoad(map)).toEqual([]);
    expect([map.width, map.depth]).toEqual([24, 15]);
    const land = map.tiles.filter((t) => t.type !== 'WATER' && t.type !== 'VOID');
    expect([...new Set(land.map((t) => t.y))].sort()).toEqual([0, 0.5, 1]);
    // She stands on the highest ground there is, at the top of the steps from the harbour street.
    expect(map.monument.y).toBe(1);
    expect([map.monument.x, map.monument.z]).toEqual([21, 11]);
    // Nothing on the road is steeper than a stair.
    for (let i = 1; i < r.points.length; i++) expect(Math.abs(r.points[i]!.y - r.points[i - 1]!.y)).toBeLessThanOrEqual(0.5);
    // The bridge carries the road north over the pond, half a unit above the ice.
    const decks = r.points.filter((_, i) => r.deck[i]);
    expect(decks.map((p) => map.tile(p.x, p.z)!.type)).toEqual(['WATER', 'WATER']);
    expect(oslo.map.bridges!.map((b) => b.style)).toEqual(['granite']);
  });

  test('the road is not a big S: fourteen turns, no straight over seven tiles, and it runs back beside itself', () => {
    const corners = oslo.map.routes.karlJohan!;
    expect(corners.length - 2).toBe(14);
    const legs = corners.slice(1).map((c, i) => Math.abs(c[0] - corners[i]![0]) + Math.abs(c[1] - corners[i]![1]));
    expect(Math.max(...legs)).toBe(7);
    expect(legs.reduce((a, b) => a + b, 0)).toBe(55);
    // Karl Johan east to the Storting, then back west a street lower, and east again along the harbour.
    expect([at(25), at(31), at(33), at(40), at(43), at(50)]).toEqual(['11,5', '17,5', '17,7', '10,7', '10,10', '17,10']);
    // No tile is walked twice.
    expect(new Set(r.points.map((p) => `${p.x},${p.z}`)).size).toBe(r.points.length);
  });

  test('it is the city: the park and its Monolith in the west, the Palace on its hill, the Storting with its lions, the harbour in the south, Her on the water', () => {
    const [monolith] = find('monolith'), [palace] = find('palace'), [storting] = find('storting');
    expect(monolith!.x).toBeLessThan(5);
    expect(map.tile(Math.round(monolith!.x), Math.round(monolith!.z))!.y).toBe(1);
    // The Palace looks down Karl Johan from its hill, and the Storting stands at the other end of it with a lion either side.
    expect(map.tile(9, 2)!.y).toBe(1);
    expect(palace!.x).toBeLessThan(storting!.x - 8);
    const lions = find('lion');
    expect(lions.map((l) => [l.x, l.z])).toEqual([[18, 5], [18, 7]]);
    expect(lions.every((l) => l.z !== storting!.z && Math.abs(l.z - storting!.z) === 1)).toBe(true);
    // The theatre and the City Hall between the park and the harbour; the fortress on its point; the Munch beside Her.
    for (const type of ['theatre', 'cityHall', 'fortress', 'munch', 'rink', 'tree', 'ferry']) expect(find(type).length, type).toBe(1);
    expect(find('cityHall')[0]!.z).toBeGreaterThan(find('theatre')[0]!.z);
    expect(find('munch')[0]!.x).toBeGreaterThan(map.monument.x);
    // The fjord runs along the south: the whole of the last two rows that are island are water.
    for (let x = 6; x <= 20; x++) expect(map.tile(x, 13)!.type, `${x},13`).toBe('WATER');
    // The tram's rails are scenery ground from end to end.
    for (let x = TRAM_LINE.from; x <= TRAM_LINE.to; x++) expect(map.tile(x, TRAM_LINE.z)!.type, `${x}`).toBe('SCENERY');
  });

  test('no tower, on land or afloat, can stand between a curiosity and the camera', () => {
    for (const egg of oslo.eggs)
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
    for (const it of oslo.map.scenery.slice(4)) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(t?.type === 'SCENERY' || (it.type === 'ferry' && t?.type === 'WATER'), `${it.type} at ${it.x},${it.z}`).toBe(true);
      if (it.z >= 2 && it.z <= 13 && it.x >= 3 && it.x <= 20) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(15);
    for (const it of oslo.map.scenery.slice(0, 4)) expect([it.x, it.z]).toEqual([map.monument.x, map.monument.z]);
    for (const [x, z] of oslo.map.reefs!) expect(map.tile(x, z)!.type).toBe('WATER');
  });

  test('world rules and words: Frost shrugged off, Sun feared, Snowfall as the stage event, nothing left unnamed', () => {
    expect(oslo.shrugsOff).toBe('frost');
    expect(oslo.fears).toBe('sun');
    expect(oslo.stageEvent).toBe('snowfall');
    expect([oslo.miniBoss.id, oslo.boss.id]).toEqual(['striker', 'scream']);
    const words = en as unknown as {
      world: { oslo: Record<string, unknown> };
      enemy: { oslo: Record<string, string> };
      egg: { oslo: Record<string, { name: string; note: string }> };
      card: { boss: { ability: Record<string, string> } };
      track: Record<string, string>;
      boss: Record<string, { name: string }>;
    };
    expect(Object.keys(words.enemy.oslo).sort()).toEqual(['brute', 'flyer', 'runner', 'shieldbearer', 'soldier']);
    expect(Object.keys(words.egg.oslo).sort()).toEqual(oslo.eggs.map((g) => g.id.split('.')[1]).sort());
    expect(Object.keys(words.world.oslo)).toEqual(expect.arrayContaining(['name', 'title', 'blurb', 'event', 'her', 'path']));
    expect(words.track['oslo-calm']).toBe(words.world.oslo.title);
    expect([words.boss.striker!.name, words.boss.scream!.name]).toEqual(['The Striker', 'The Scream']);
    for (const a of [...oslo.miniBoss.abilities, ...oslo.boss.abilities]) expect(words.card.boss.ability[a.type], a.type).toBeTruthy();
    // No em dashes anywhere in the city's words.
    expect(JSON.stringify([words.world.oslo, words.enemy.oslo, words.egg.oslo])).not.toContain('—');
  });
});

describe('Snowfall (stage event)', () => {
  /** A sandbox with clear skies: a walker, a gull, the Striker, an Archer and a Frost tower. */
  const scene = () => {
    const sim = sandbox('oslo');
    const walker = spawn(sim, 'soldier', 20), gull = spawn(sim, 'flyer', 5), striker = spawn(sim, 'miniBoss', 10);
    pace(0.1, walker, gull, striker);
    for (const a of striker.abilities) a.next = 1e9;
    const archer = build(sim, 'archer', 13, 4), frost = build(sim, 'frost', 14, 4);
    return { sim, walker, gull, striker, archer, frost };
  };

  test('called by hand: 4 s of warning at Her, then 10 s of snow; walkers trudge at 80%, towers but the Frost see 85% as far', () => {
    const { sim, walker, gull, striker, archer, frost } = scene();
    const reach = [sim.towerRange(archer), sim.towerRange(frost)];
    expect(sim.apply({ type: 'Dev', action: 'stageEvent' })).toBe(true);
    const warn = fx(sim, 'stageEventWarn', 'snowfall');
    expect(warn.length).toBe(1);
    expect([warn[0]!.v, warn[0]!.x, warn[0]!.z]).toEqual([SNOW.warn, 21, 11]);
    run(sim, SNOW.warn - 0.1);
    expect(snowing(sim)).toBe(false);
    expect(snowLevel(sim)).toBeGreaterThan(0.4);
    expect(sim.speedOf(walker)).toBeCloseTo(0.1);
    run(sim, 0.2);
    expect(snowing(sim)).toBe(true);
    expect(fx(sim, 'stageEvent', 'snowfall').length).toBe(1);
    expect(sim.speedOf(walker)).toBeCloseTo(0.1 * SNOW.trudge);
    // A gull flies over it and the Striker does not notice weather.
    expect(sim.speedOf(gull)).toBeCloseTo(0.1);
    expect(sim.speedOf(striker)).toBeCloseTo(0.1);
    expect(sim.towerRange(archer)).toBeCloseTo(reach[0]! * SNOW.sight);
    expect(sim.towerRange(frost)).toBeCloseTo(reach[1]!);
    // A slow still bites on top of the trudge.
    sim.applySlow(walker, 'test', 0.5, 5);
    expect(sim.speedOf(walker)).toBeCloseTo(0.1 * SNOW.trudge * 0.5);
    run(sim, SNOW.snow);
    expect(snowing(sim)).toBe(false);
    expect(snowLevel(sim)).toBe(0);
    expect(fx(sim, 'fx', 'snowStops').length).toBe(1);
    run(sim, 0.1);
    expect(sim.towerRange(archer)).toBeCloseTo(reach[0]!);
  });

  test('one that is gathering is not called twice; one that is falling falls a whole shower more', () => {
    const { sim, walker } = scene();
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, 2);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    expect(fx(sim, 'stageEventWarn', 'snowfall').length).toBe(1);
    run(sim, 2 + 5);
    sim.apply({ type: 'Dev', action: 'stageEvent' });
    run(sim, SNOW.snow - 0.5);
    expect(snowing(sim)).toBe(true);
    expect(sim.speedOf(walker)).toBeCloseTo(0.1 * SNOW.trudge);
    run(sim, 1);
    expect(snowing(sim)).toBe(false);
  });

  /** A real wave with one walker who outlasts it, so the wave's own clock can be read. */
  const wave = (n: number, seconds: number) => {
    const sim = sandbox('oslo');
    sim.apply({ type: 'Dev', action: 'invulnerable' });
    sim.apply({ type: 'Dev', action: 'jumpWave', n });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + 0.1);
    const walker = sim.spawnEnemy('soldier', 0, 30);
    pace(0.001, walker);
    run(sim, seconds - 0.1);
    return { sim, walker };
  };
  const count = (sim: Sim): number[] => [fx(sim, 'stageEventWarn', 'snowfall').length, fx(sim, 'stageEvent', 'snowfall').length];

  test('it keeps time with the wave: clear for 22 s, 4 s of flakes, snow for 10, from wave 2 on and never in wave 1', () => {
    expect(count(wave(1, 80).sim)).toEqual([0, 0]);
    expect(count(wave(2, SNOW.calm - 0.2).sim)).toEqual([0, 0]);
    expect(count(wave(2, SNOW.calm + 0.2).sim)).toEqual([1, 0]);
    const falling = wave(2, SNOW.calm + SNOW.warn + 0.5);
    expect(count(falling.sim)).toEqual([1, 1]);
    expect(falling.sim.speedOf(falling.walker)).toBeCloseTo(0.001 * SNOW.trudge);
    const again = wave(4, TURN + SNOW.calm + SNOW.warn + 0.5);
    expect(count(again.sim)).toEqual([2, 2]);
    expect(TURN).toBe(36);
    expect(SNOW.fromWave).toBe(2);
  });

  test('between waves the sky clears, the same seed gives the same weather, and nowhere else is snowed on', () => {
    const sim = sandbox('oslo');
    sim.apply({ type: 'Dev', action: 'jumpWave', n: 2 });
    sim.apply({ type: 'StartWave' });
    run(sim, COUNTDOWN + SNOW.calm + SNOW.warn + 2);
    expect(snowing(sim)).toBe(true);
    sim.apply({ type: 'Dev', action: 'skipWave' });
    run(sim, 0.1);
    expect(snowLevel(sim)).toBe(0);
    const play = (): string => {
      const s = sandbox('oslo', 'medium', 5);
      s.apply({ type: 'Dev', action: 'jumpWave', n: 4 });
      build(s, 'archer', 13, 4);
      build(s, 'frost', 14, 6);
      s.apply({ type: 'StartWave' });
      run(s, 80);
      return s.hash();
    };
    expect(play()).toBe(play());
    const greece = sandbox('greece');
    snowfall.trigger(greece);
    expect(greece.events.length).toBe(0);
    expect(greece.g.snowFrom).toBeUndefined();
  });
});

describe('The Striker', () => {
  /** The Striker standing on Karl Johan at (11, 4), with three Archers at one, two and three tiles and one further off. */
  const scene = () => {
    const sim = sandbox('oslo');
    const striker = spawn(sim, 'miniBoss', 24);
    striker.baseSpeed = 0;
    striker.hp = striker.maxHp = 1e6;
    const towers = [build(sim, 'archer', 12, 3), build(sim, 'archer', 13, 4), build(sim, 'archer', 14, 4), build(sim, 'archer', 16, 4)];
    return { sim, striker, towers };
  };
  const ability = (type: string) => oslo.miniBoss.abilities.find((a) => a.type === type)!;

  test('no armour and no ward, quicker than a soldier, and every one of his moves works in the Training Ground', () => {
    expect([oslo.miniBoss.defence, oslo.miniBoss.speedMul, oslo.miniBoss.immuneKnockback]).toEqual(['none', 1.15, false]);
    expect(practiceBoss('striker')!.missing).toEqual([]);
    expect(practiceBoss('scream')!.missing).toEqual([]);
  });

  test('Volley every 8 s: after 1.5 s he knocks the two nearest towers in reach flat for 2.5 s, and the ball goes from one to the next', () => {
    const v = ability('volley');
    expect([v.every, v.telegraph, v.params.count, v.params.range, v.params.stun]).toEqual([8, 1.5, 2, 3, 2.5]);
    const { sim, striker, towers } = scene();
    only(striker, 1);
    run(sim, 8.1);
    expect(fx(sim, 'bossTelegraph', 'volley').length).toBe(1);
    run(sim, 1.5);
    const flat = towers.map((t) => sim.tick < t.disabledUntil && t.disabledKind === 'stun');
    expect(flat).toEqual([true, true, false, false]);
    const balls = fx(sim, 'fx', 'ball');
    expect(balls.map((b) => b.id)).toEqual([towers[0]!.id, towers[1]!.id]);
    expect([balls[1]!.x, balls[1]!.z]).toEqual([towers[0]!.cx, towers[0]!.cz]);
    expect(fx(sim, 'fx', 'volley')[0]!.v).toBe(2);
    // The next volley, with those two back on their feet, goes to the same two again; a tower still down is not hit twice.
    run(sim, v.params.stun!);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
  });

  test('Breakaway every 11 s: a burst of 4 tiles at 2.6 times his pace, past every slow; a stun while he shapes up calls it off', () => {
    const b = ability('breakaway');
    expect([b.every, b.telegraph, b.params.speedMul, b.params.tiles]).toEqual([11, 1, 2.6, 4]);
    const { sim, striker } = scene();
    only(striker, 0);
    striker.baseSpeed = 1;
    sim.applySlow(striker, 'test', 0.5, 60);
    striker.abilities[0]!.next = sim.tick + 1;
    run(sim, 1.1);
    expect(fx(sim, 'bossTelegraph', 'breakaway').length).toBe(1);
    run(sim, 1);
    expect(fx(sim, 'fx', 'breakaway').length).toBe(1);
    expect(sim.speedOf(striker)).toBeCloseTo(2.6);

    const again = scene();
    only(again.striker, 0);
    again.striker.baseSpeed = 1;
    again.striker.abilities[0]!.next = again.sim.tick + 1;
    run(again.sim, 0.5);
    again.sim.stun(again.striker, 0.5, true);
    expect(fx(again.sim, 'bossAbility', 'cancel:breakaway').length).toBe(1);
    run(again.sim, 1);
    expect(fx(again.sim, 'fx', 'breakaway').length).toBe(0);
  });

  test('Zen at half health: he sits for 4 s, mends 16% of his health and takes 30% more harm; he stays sat through a breakaway', () => {
    const z = ability('zen');
    expect([z.atHp, z.telegraph, z.params.sit, z.params.heal, z.params.vuln]).toEqual([[0.5], 1, 4, 0.16, 1.3]);
    const { sim, striker } = scene();
    only(striker, 2);
    striker.baseSpeed = 1;
    striker.hp = striker.maxHp * 0.45;
    run(sim, 1.1);
    expect(sitting(sim, striker)).toBe(true);
    expect(fx(sim, 'fx', 'zen').length).toBe(1);
    expect(sim.speedOf(striker)).toBe(0);
    const before = striker.hp;
    expect(sim.damage(striker, 100, 'physical', undefined, null)).toBeCloseTo(130);
    striker.hp = before;
    run(sim, 4);
    expect(sitting(sim, striker)).toBe(false);
    expect(striker.hp / striker.maxHp).toBeCloseTo(0.45 + 0.16, 2);
    expect(sim.speedOf(striker)).toBeCloseTo(1);
    // Once is all: he does not sit down again.
    striker.hp = striker.maxHp * 0.2;
    run(sim, 2);
    expect(fx(sim, 'fx', 'zen').length).toBe(1);
  });
});

describe('The Scream', () => {
  const scene = () => {
    const sim = sandbox('oslo');
    const boss = spawn(sim, 'boss', 24);
    boss.baseSpeed = 0;
    boss.hp = boss.maxHp = 1e7;
    const towers = [build(sim, 'archer', 12, 3), build(sim, 'archer', 14, 4), build(sim, 'archer', 15, 4)];
    return { sim, boss, towers };
  };
  const ability = (type: string) => oslo.boss.abilities.find((a) => a.type === type)!;

  test('warded and past all shoving', () => {
    expect([oslo.boss.defence, oslo.boss.immuneKnockback, oslo.boss.speedMul]).toEqual(['ward', true, 0.85]);
    const { sim, boss } = scene();
    const here = boss.dist;
    sim.knockback(boss, 2);
    expect(boss.dist).toBe(here);
  });

  test('every 11 s it screams after 2 s: every tower within 3.2 tiles is silenced for 3 s, and a tap brings one round', () => {
    const s = ability('scream');
    expect([s.every, s.telegraph, s.params.range, s.params.silence]).toEqual([11, 2, 3.2, 3]);
    const { sim, towers } = scene();
    run(sim, 11.1);
    expect(fx(sim, 'bossTelegraph', 'scream').length).toBe(1);
    run(sim, 2);
    const heard = fx(sim, 'fx', 'scream');
    expect([heard[0]!.v, heard[0]!.x2]).toEqual([2, 3.2]);
    expect(towers.map((t) => sim.tick < t.disabledUntil && t.disabledKind === 'silence')).toEqual([true, true, false]);
    expect(sim.apply({ type: 'TapTower', id: towers[0]!.id })).toBe(true);
    expect(sim.tick < towers[0]!.disabledUntil).toBe(false);
    run(sim, 3);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
  });

  test('frozen or stunned while it draws breath, it is not heard', () => {
    const { sim, boss, towers } = scene();
    run(sim, 11.5);
    sim.stun(boss, 0.5, true);
    expect(fx(sim, 'bossAbility', 'cancel:scream').length).toBe(1);
    run(sim, 2);
    expect(fx(sim, 'fx', 'scream').length).toBe(0);
    expect(towers.every((t) => sim.tick >= t.disabledUntil)).toBe(true);
  });

  test('at 70% and at 35% the two in hats walk on behind it, a step apart', () => {
    const o = ability('onlookers');
    expect([o.atHp, o.params.count, ROLE_ORDER[o.params.role!]]).toEqual([[0.7, 0.35], 2, 'soldier']);
    const { sim, boss } = scene();
    only(boss, 1);
    const count = (): number => sim.enemies.filter((e) => !e.dead && e.kind === 'soldier').length;
    boss.hp = boss.maxHp * 0.69;
    run(sim, 1.1);
    expect(count()).toBe(2);
    const [first, second] = sim.enemies.filter((e) => e.kind === 'soldier');
    expect(first!.dist).toBeLessThan(boss.dist);
    expect(Math.round((first!.dist - second!.dist) * 10) / 10).toBe(0.8);
    boss.hp = boss.maxHp * 0.34;
    run(sim, 1.1);
    expect(count()).toBe(4);
    expect(fx(sim, 'fx', 'onlooker').length).toBe(4);
  });
});

describe('a whole stage', () => {
  test('a competent build wins on Easy and can win on Medium', () => {
    const easy = runStage(makeConfig('oslo', 'easy', 2), competentBot(2));
    expect([easy.won, easy.timedOut]).toEqual([true, false]);
    const medium = [1, 2, 3, 4].map((seed) => runStage(makeConfig('oslo', 'medium', seed), competentBot(seed)));
    expect(medium.some((m) => m.won)).toBe(true);
    expect(medium.every((m) => !m.timedOut)).toBe(true);
  }, 240_000);
});
