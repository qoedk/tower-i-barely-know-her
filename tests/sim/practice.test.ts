import { describe, expect, test } from 'vitest';
import { ENEMIES, ROLE_ORDER } from '../../src/data/enemies';
import { PRACTICE, PRACTICE_STAGES, isPractice, stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { PRACTICE_IDS, ROLES, WORLD_IDS, type Role } from '../../src/data/types';
import { WORLD_LIST, WORLDS } from '../../src/data/worlds';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Command, PracticeConfig, SimEvent } from '../../src/sim/types';
import { run, sandbox } from './helpers';

/** The Training Ground as the game starts it. */
function yard(practice: Partial<PracticeConfig> = {}, seed = 7): Sim {
  return new Sim(
    {
      world: 'training', difficulty: PRACTICE.difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false,
      autoStart: false, endless: false, practice: { roles: [...ROLES], toughness: 'normal', ...practice },
    },
    { world: stageWorld('training') },
  );
}

const kindsOf = (events: SimEvent[]): Set<string> => new Set(events.filter((e) => e.type === 'enemySpawn').map((e) => e.s));

describe('the Training Ground is not a campaign world', () => {
  test('the campaign is still exactly seven worlds', () => {
    expect(WORLD_IDS).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']);
    expect(WORLD_LIST.map((w) => w.id)).toEqual([...WORLD_IDS]);
    expect((WORLD_IDS as readonly string[]).includes('training')).toBe(false);
    expect(Object.keys(WORLDS)).not.toContain('training');
    expect(Object.keys(PRACTICE_STAGES)).toEqual([...PRACTICE_IDS]);
    expect(isPractice('training')).toBe(true);
    for (const id of WORLD_IDS) expect(isPractice(id)).toBe(false);
  });

  test('its island: one long road a tile wide, open ground beside every stretch, a perch and a pond', () => {
    const w = stageWorld('training');
    const map = new GameMap(w.map);
    const stats = mapStats(map);
    expect(map.groundRoutes).toHaveLength(1);
    expect(map.bridges).toHaveLength(0);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.routes.gate).toBeGreaterThanOrEqual(40);
    expect(stats.high).toBe(6);
    expect(stats.build).toBeGreaterThanOrEqual(0.45);
    expect(map.tiles.some((t) => t.type === 'WATER')).toBe(true);
    // Every road tile but the two ends has somewhere to build right beside it.
    const road = map.tiles.filter((t) => t.type === 'PATH');
    for (const t of road) {
      const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => map.buildable(t.x + dx!, t.z + dz!, 1));
      expect(beside, `road tile ${t.x},${t.z}`).toBe(true);
    }
    // Both 2x2 towers fit somewhere, and one of those places is beside the pond.
    const big = map.tiles.filter((t) => map.buildable(t.x, t.z, 2));
    expect(big.length).toBeGreaterThan(20);
    expect(big.some((t) => map.besideWater(t.x, t.z, 2))).toBe(true);
    // No bosses, no curiosities, no scripted waves, no affinity.
    expect(w.boss).toBeUndefined();
    expect(w.miniBoss).toBeUndefined();
    expect(w.eggs).toEqual([]);
    expect(w.waves).toEqual([]);
    expect(w.fears).toBeUndefined();
    expect(w.shrugsOff).toBeUndefined();
  });
});

describe('practice rules', () => {
  test('it opens straight into the march: no Prepare, no countdown, no wave to start', () => {
    const sim = yard();
    expect(sim.phase).toBe('wave');
    expect(sim.apply({ type: 'StartWave' })).toBe(false);
    run(sim, 5);
    expect(sim.enemies.length).toBeGreaterThan(0);
    expect(sim.phase).toBe('wave');
  });

  test('nobody who reaches Her costs a life, and it can be neither lost nor won', () => {
    const sim = yard({ toughness: 'tough' });
    const lives = sim.lives;
    const all: SimEvent[] = [];
    for (let i = 0; i < 60 * 60 * 6; i++) {
      sim.step();
      if (i % 600 === 0) all.push(...sim.drainEvents());
    }
    all.push(...sim.drainEvents());
    const left = all.filter((e) => e.type === 'fx' && e.s === 'dismissed').length;
    expect(left).toBeGreaterThan(40);
    expect(sim.lives).toBe(lives);
    expect(sim.stats.leaks).toBe(0);
    expect(sim.stats.wavesCleared).toBe(0);
    expect(sim.waveIndex).toBe(0);
    expect(sim.phase).toBe('wave');
    for (const type of ['leak', 'defeat', 'victory', 'waveCleared', 'waveStart', 'autosave', 'countdown', 'coins'] as const)
      expect(all.some((e) => e.type === type), type).toBe(false);
  });

  test('all five roles march, in mixed groups with gaps, for as long as anyone watches', () => {
    const sim = yard();
    const seen = new Map<string, number>();
    const spawnTicks: number[] = [];
    for (let minute = 0; minute < 10; minute++) {
      const before = new Map(seen);
      for (let i = 0; i < 3600; i++) {
        sim.step();
        for (const e of sim.drainEvents())
          if (e.type === 'enemySpawn') {
            seen.set(e.s, (seen.get(e.s) ?? 0) + 1);
            spawnTicks.push(sim.tick);
          }
      }
      // Every minute, for ten minutes, every role turns up again.
      for (const role of ROLES) expect((seen.get(role) ?? 0) - (before.get(role) ?? 0), `${role} in minute ${minute + 1}`).toBeGreaterThan(0);
      // Steady, never a flood: the road never holds more than a couple of rounds of the parade.
      expect(sim.enemies.length).toBeLessThan(40);
    }
    expect([...seen.keys()].sort()).toEqual([...ROLES].sort());
    // Gaps between groups: at least one pause of the authored length in every round.
    const gaps = spawnTicks.slice(1).map((t, i) => t - spawnTicks[i]!);
    expect(gaps.filter((g) => g >= PRACTICE.march.gap * 60).length).toBeGreaterThan(40);
    // Flyers take the air route and everyone else the road.
    expect(sim.enemies.filter((e) => e.kind === 'flyer').every((e) => e.flying)).toBe(true);
    expect(sim.enemies.filter((e) => e.kind !== 'flyer').every((e) => !e.flying)).toBe(true);
  });

  test('coins never run out, everything is refunded in full, and all ten towers build', () => {
    const sim = yard();
    const map = sim.map;
    let built = 0;
    for (const def of TOWER_LIST) {
      const spot = map.tiles.find((t) => sim.canPlace(def.id, t.x, t.z))!;
      expect(sim.apply({ type: 'PlaceTower', tower: def.id, x: spot.x, z: spot.z }), def.id).toBe(true);
      built++;
      const t = sim.towers[sim.towers.length - 1]!;
      for (let i = 0; i < 4; i++) expect(sim.apply({ type: 'Upgrade', id: t.id })).toBe(true);
      expect(sim.apply({ type: 'ChoosePower', id: t.id, choice: built % 2 ? 'active' : 'alwaysOn' })).toBe(true);
      expect(sim.sellValue(t)).toBe(t.spent);
    }
    expect(sim.towers).toHaveLength(10);
    // A hundred more Archers would bankrupt any campaign purse.
    for (const t of map.tiles) if (sim.canPlace('archer', t.x, t.z)) expect(sim.apply({ type: 'PlaceTower', tower: 'archer', x: t.x, z: t.z })).toBe(true);
    expect(sim.towers.length).toBeGreaterThan(100);
    run(sim, 30);
    expect(sim.stats.kills).toBeGreaterThan(0);
    expect(sim.stats.coinsEarned).toBe(0);
    expect(sim.apply({ type: 'Upgrade', id: sim.towers[sim.towers.length - 1]!.id })).toBe(true);
    expect(sim.coins).toBeGreaterThan(50000);
  });

  test('Clear all removes every tower and frees every tile', () => {
    const sim = yard();
    const spots = sim.map.tiles.filter((t) => sim.canPlace('catapult', t.x, t.z)).slice(0, 1);
    sim.apply({ type: 'PlaceTower', tower: 'catapult', x: spots[0]!.x, z: spots[0]!.z });
    const free = sim.map.tiles.filter((t) => sim.canPlace('archer', t.x, t.z)).slice(0, 5);
    for (const t of free) sim.apply({ type: 'PlaceTower', tower: 'archer', x: t.x, z: t.z });
    run(sim, 20);
    sim.drainEvents();
    expect(sim.towers).toHaveLength(6);
    expect(sim.apply({ type: 'Practice', clear: true })).toBe(true);
    expect(sim.towers).toHaveLength(0);
    expect(sim.projectiles).toHaveLength(0);
    expect(sim.drainEvents().filter((e) => e.type === 'towerSold')).toHaveLength(6);
    expect(sim.canPlace('catapult', spots[0]!.x, spots[0]!.z)).toBe(true);
    for (const t of free) expect(sim.towerAt(t.x, t.z)).toBe(-1);
    // The march carries on regardless.
    const before = sim.enemies.length;
    run(sim, 10);
    expect(sim.enemies.length + before).toBeGreaterThan(0);
  });

  test('role toggles: only the chosen roles march, at once, and none at all is allowed', () => {
    const sim = yard();
    run(sim, 25);
    expect(new Set(sim.enemies.map((e) => e.kind)).size).toBeGreaterThan(1);
    sim.drainEvents();

    expect(sim.apply({ type: 'Practice', roles: ['flyer'] })).toBe(true);
    // Whoever was on the road has stepped off it, without dying.
    expect(sim.enemies.filter((e) => !e.dead)).toHaveLength(0);
    const kills = sim.stats.kills;
    run(sim, 60);
    expect(kindsOf(sim.drainEvents())).toEqual(new Set(['flyer']));
    expect(sim.enemies.every((e) => e.kind === 'flyer')).toBe(true);
    expect(sim.stats.kills).toBe(kills);

    // Any subset, in any order given; the parade keeps the role order.
    sim.apply({ type: 'Practice', roles: ['brute', 'runner'] });
    run(sim, 60);
    expect(kindsOf(sim.drainEvents())).toEqual(new Set(['runner', 'brute']));
    expect(sim.practice!.roles).toEqual(['runner', 'brute']);

    for (const role of ROLES) {
      sim.apply({ type: 'Practice', roles: [role] });
      run(sim, 20);
      expect(kindsOf(sim.drainEvents()), role).toEqual(new Set([role]));
    }

    sim.apply({ type: 'Practice', roles: [] });
    run(sim, 60);
    expect(kindsOf(sim.drainEvents()).size).toBe(0);
    expect(sim.enemies).toHaveLength(0);
    expect(sim.phase).toBe('wave');

    sim.apply({ type: 'Practice', roles: [...ROLES] });
    run(sim, 60);
    expect(kindsOf(sim.drainEvents())).toEqual(new Set<string>(ROLES));
  });

  test('toughness scales health and nothing else; normal is the brief’s table', () => {
    const hp = (toughness: PracticeConfig['toughness'], role: Role): number => {
      const sim = yard({ toughness, roles: [role] });
      run(sim, 3);
      return sim.enemies[0]!.maxHp;
    };
    for (const role of ROLES) {
      expect(hp('normal', role), role).toBeCloseTo(ENEMIES[role].health);
      expect(hp('light', role)).toBeCloseTo(ENEMIES[role].health * PRACTICE.toughness.light);
      expect(hp('tough', role)).toBeCloseTo(ENEMIES[role].health * PRACTICE.toughness.tough);
    }
    expect(PRACTICE.toughness.light).toBeLessThan(1);
    expect(PRACTICE.toughness.tough).toBeGreaterThan(1);
    const sim = yard({ roles: ['soldier'] });
    run(sim, 3);
    const e = sim.enemies[0]!;
    expect(e.baseSpeed).toBeCloseTo(ENEMIES.soldier.speed);
    expect(e.defence).toBe('none');
    sim.apply({ type: 'Practice', toughness: 'tough' });
    run(sim, 3);
    expect(sim.enemies[0]!.maxHp).toBeCloseTo(ENEMIES.soldier.health * PRACTICE.toughness.tough);
    expect(sim.practice!.roles).toEqual(['soldier']);
  });

  test('deterministic: the same seed and the same commands give the same yard, tick for tick', () => {
    const script = new Map<number, Command[]>([
      [30, [{ type: 'PlaceTower', tower: 'archer', x: 5, z: 6 }]],
      [400, [{ type: 'PlaceTower', tower: 'catapult', x: 10, z: 7 }, { type: 'PlaceTower', tower: 'storm', x: 12, z: 6 }]],
      [900, [{ type: 'Practice', roles: ['flyer', 'shieldbearer'] }]],
      [1500, [{ type: 'Practice', toughness: 'tough' }]],
      [2400, [{ type: 'Practice', clear: true }]],
      [2500, [{ type: 'PlaceTower', tower: 'crane', x: 11, z: 3 }, { type: 'Practice', roles: [...ROLES] }]],
    ]);
    const play = (seed: number): string[] => {
      const sim = yard({}, seed);
      const hashes: string[] = [];
      for (let i = 0; i < 6000; i++) {
        for (const c of script.get(i) ?? []) expect(sim.apply(c)).toBe(true);
        sim.step();
        if (i % 500 === 499) hashes.push(sim.hash());
      }
      return hashes;
    };
    const a = play(11);
    expect(play(11)).toEqual(a);
    expect(new Set(a).size).toBe(a.length);
  });

  test('the parade follows the authored order and counts', () => {
    const sim = yard();
    const order: string[] = [];
    for (let i = 0; i < 60 * 40; i++) {
      sim.step();
      for (const e of sim.drainEvents()) if (e.type === 'enemySpawn') order.push(e.s);
    }
    const expected = ROLE_ORDER.flatMap((r) => Array.from({ length: PRACTICE.march.groups[r].count }, () => r));
    expect(order.slice(0, expected.length)).toEqual(expected);
  });
});

describe('zero effect on campaign stages', () => {
  test('a campaign sim has no practice state and refuses the Practice command', () => {
    const sim = sandbox('greece', 'medium', 3);
    expect(sim.practice).toBeNull();
    expect(sim.phase).toBe('prepare');
    const coins = sim.coins;
    expect(sim.apply({ type: 'Practice', clear: true })).toBe(false);
    expect(sim.apply({ type: 'Practice', roles: ['runner'] })).toBe(false);
    expect(sim.coins).toBe(coins);
  });

  test('leaks still cost lives and kills still pay on a campaign stage', () => {
    const sim = sandbox('greece', 'medium', 3);
    sim.apply({ type: 'StartWave' });
    run(sim, 60);
    expect(sim.lives).toBeLessThan(sim.maxLives);
    expect(sim.stats.leaks).toBeGreaterThan(0);
    const paid = sandbox('greece', 'medium', 3);
    paid.apply({ type: 'PlaceTower', tower: 'archer', x: 8, z: 10 });
    paid.apply({ type: 'PlaceTower', tower: 'archer', x: 9, z: 10 });
    paid.apply({ type: 'StartWave' });
    run(paid, 40);
    expect(paid.stats.coinsEarned).toBeGreaterThan(0);
  });
});
