import { describe, expect, test } from 'vitest';
import { ENEMIES, ROLE_ORDER } from '../../src/data/enemies';
import { BONUS_LIST } from '../../src/data/bonus';
import { PRACTICE, PRACTICE_STAGES, isPractice, stageWorld } from '../../src/data/practice';
import { PRACTICE_BOSSES, practiceBoss, practiceBossesOf } from '../../src/data/practice/bosses';
import { TOWER_LIST } from '../../src/data/towers';
import { PRACTICE_IDS, ROLES, WORLD_IDS, type Role } from '../../src/data/types';
import { WORLD_LIST, WORLDS } from '../../src/data/worlds';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Command, PracticeConfig, SimEvent } from '../../src/sim/types';
import { build, run, sandbox } from './helpers';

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
    expect(WORLD_IDS.slice(0, 7)).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']);
    // The campaign goes on past the seven (decision 44): whatever is built is in campaign order, the seven first. The
    // second cities (decision 55) are built side by side, so one may land before the one ahead of it.
    expect(WORLD_LIST.length).toBeGreaterThanOrEqual(7);
    expect(WORLD_LIST.map((w) => w.id)).toEqual(WORLD_IDS.filter((id) => WORLD_LIST.some((w) => w.id === id)));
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

describe('bosses on request (v1.3)', () => {
  const bossOf = (sim: Sim) => sim.enemies.find((e) => !e.dead && e.boss);

  test('the roster: every mini-boss and boss of the seven worlds and of the bonus stage, each as it is at home', () => {
    const homes = [...WORLD_LIST, ...BONUS_LIST];
    expect(practiceBossesOf('miniBoss').map((b) => b.id)).toEqual(homes.map((w) => w.miniBoss.id));
    expect(practiceBossesOf('boss').map((b) => b.id)).toEqual(homes.map((w) => w.boss.id));
    expect(PRACTICE_BOSSES).toHaveLength(2 * (WORLD_LIST.length + BONUS_LIST.length));
    expect(new Set(PRACTICE_BOSSES.map((b) => b.id)).size).toBe(PRACTICE_BOSSES.length);
    for (const b of PRACTICE_BOSSES) {
      const home = homes.find((w) => w.id === b.home)!;
      const own = b.kind === 'boss' ? home.boss : home.miniBoss;
      expect(b.palette).toEqual(home.palette);
      // Nothing is changed but the abilities that need the home island, and those are named.
      expect({ ...b.def, abilities: [] }).toEqual({ ...own, abilities: [] });
      expect(b.def.abilities).toEqual(own.abilities.filter((a) => !b.missing.includes(a.type)));
    }
    // Only The Wave stays at home: it breaks over low tide tiles, and the yard has none.
    expect(PRACTICE_BOSSES.filter((b) => b.missing.length).map((b) => [b.id, b.missing])).toEqual([['umibozu', ['greatWave']], ['tideWarden', ['springTide']], ['stackGiant', ['witchFog']], ['drownedColossus', ['riptide']], ['tinderboxDog', ['apron']], ['trencadis', ['fireRun']], ['operaGhost', ['curtain']], ['oldSerpent', ['crossroads']], ['stoertebeker', ['plunder']]]);
    expect(new GameMap(stageWorld('training').map).tiles.some((t) => t.tide)).toBe(false);
  });

  test('one press sends one boss, with its own definition and health by toughness; a second is refused while it walks', () => {
    for (const toughness of ['light', 'normal', 'tough'] as const) {
      for (const b of PRACTICE_BOSSES) {
        const sim = yard({ roles: [], toughness });
        expect(sim.apply({ type: 'Practice', boss: b.id }), b.id).toBe(true);
        const e = bossOf(sim)!;
        expect(e.kind).toBe(b.kind);
        expect(e.boss).toBe(b.def);
        expect(e.dist).toBe(0);
        expect(e.maxHp).toBeCloseTo(ENEMIES[b.kind].health * b.def.healthMul * PRACTICE.toughness[toughness] * PRACTICE.boss.health[b.kind]);
        expect(e.baseSpeed).toBeCloseTo(ENEMIES[b.kind].speed * b.def.speedMul);
        expect(e.defence).toBe(b.def.defence);
        expect(sim.bossId).toBe(e.id);
        expect(sim.drainEvents().filter((ev) => ev.type === 'bossEnter').map((ev) => [ev.s, ev.v])).toEqual([[b.id, b.kind === 'boss' ? 1 : 0]]);
        // At most one at a time.
        expect(sim.apply({ type: 'Practice', boss: PRACTICE_BOSSES[0]!.id })).toBe(false);
        expect(sim.enemies.filter((o) => o.boss)).toHaveLength(1);
      }
    }
    const sim = yard();
    expect(sim.apply({ type: 'Practice', boss: 'nobody' })).toBe(false);
    expect(sim.enemies).toHaveLength(0);
  });

  // Two bosses a city: the roster grows past what the default five seconds can walk on a busy machine.
  test('every boss walks the whole road with its abilities running, harms nothing, and simply leaves at Her', () => {
    for (const b of PRACTICE_BOSSES) {
      const sim = yard({ roles: ['soldier'] });
      // Something to silence, freeze, ink and frighten on the way.
      build(sim, 'archer', 5, 6);
      build(sim, 'archer', 8, 4);
      build(sim, 'bell', 6, 6);
      sim.apply({ type: 'Practice', boss: b.id });
      const types = new Set<string>();
      let left = -1;
      for (let i = 0; i < 60 * 240 && left < 0; i++) {
        sim.step();
        for (const ev of sim.drainEvents()) {
          if (ev.type === 'bossAbility' || ev.type === 'bossTelegraph') types.add(ev.s);
          expect(['leak', 'defeat', 'victory', 'coins', 'stageEvent', 'stageEventWarn'], `${b.id}: ${ev.type}`).not.toContain(ev.type);
        }
        if (!bossOf(sim)) left = i;
      }
      expect(left, `${b.id} is still on the road`).toBeGreaterThan(60 * 20);
      expect(sim.bossId).toBe(-1);
      expect(sim.lives).toBe(sim.maxLives);
      expect(sim.stats.leaks).toBe(0);
      expect(sim.phase).toBe('wave');
      // Each timed ability was seen at least once on the way (thresholds need damage, which nobody here deals).
      for (const a of b.def.abilities) if (a.every && !a.atHp) expect(types.has(a.type) || types.has(`cancel:${a.type}`), `${b.id}: ${a.type}`).toBe(true);
      for (const gone of b.missing) expect(types.has(gone)).toBe(false);
      // And the next one can set out.
      expect(sim.apply({ type: 'Practice', boss: b.id })).toBe(true);
    }
  }, 30_000);

  test('a boss can be beaten: it pays nothing, and the health thresholds fire on the way down', () => {
    for (const id of ['talos', 'vizier', 'gashadokuro', 'terracottaGeneral', 'vanishingPoint', 'umibozu']) {
      const sim = yard({ roles: [], toughness: 'light' });
      for (const [x, z] of [[4, 8], [6, 8], [8, 8], [10, 8], [12, 8], [14, 8], [4, 10], [6, 10], [13, 10], [15, 10]] as const) build(sim, 'arcane', x, z, 4);
      for (const [x, z] of [[4, 6], [6, 6], [10, 6], [12, 6], [14, 6]] as const) build(sim, 'storm', x, z, 4);
      sim.drainEvents();
      sim.apply({ type: 'Practice', boss: id });
      const seen: string[] = [];
      for (let i = 0; i < 60 * 200 && (bossOf(sim) || i < 10); i++) {
        sim.step();
        for (const ev of sim.drainEvents()) if (ev.type === 'bossDied' || ev.type === 'bossAbility' || ev.type === 'coins') seen.push(ev.type === 'bossAbility' ? ev.s : ev.type);
      }
      expect(seen, id).toContain('bossDied');
      expect(seen).not.toContain('coins');
      expect(sim.coins).toBe(PRACTICE.coins);
      for (const a of practiceBoss(id)!.def.abilities) if (a.atHp && a.telegraph > 0) expect(seen, `${id}: ${a.type}`).toContain(a.type);
      expect(seen).not.toContain('greatWave');
      expect(sim.bossId).toBe(-1);
    }
  });

  test('the Vanishing Point parts in two here as well, and both halves are bosses', () => {
    const sim = yard({ roles: [], toughness: 'light' });
    sim.apply({ type: 'Practice', boss: 'vanishingPoint' });
    run(sim, 6);
    const e = bossOf(sim)!;
    sim.damage(e, e.maxHp * 0.55, 'elemental', undefined, null);
    run(sim, 3);
    const halves = sim.enemies.filter((o) => !o.dead && o.boss);
    expect(halves).toHaveLength(2);
    expect(halves.every((o) => o.boss!.id === 'vanishingPoint' && o.c.half === 1)).toBe(true);
    // Still one boss as far as the button is concerned.
    expect(sim.apply({ type: 'Practice', boss: 'minotaur' })).toBe(false);
  });

  test('Clear removes every tower and the boss in one command; a change of company spares the boss, a change of toughness does not', () => {
    const sim = yard({ roles: ['runner'] });
    build(sim, 'archer', 5, 6);
    build(sim, 'catapult', 10, 7);
    sim.apply({ type: 'Practice', boss: 'talos' });
    run(sim, 8);
    expect(sim.apply({ type: 'Practice', roles: ['soldier'] })).toBe(true);
    expect(bossOf(sim)?.boss?.id).toBe('talos');
    expect(sim.enemies.filter((e) => !e.dead && !e.boss)).toHaveLength(0);
    expect(sim.apply({ type: 'Practice', clear: true })).toBe(true);
    expect(sim.towers).toHaveLength(0);
    expect(bossOf(sim)).toBeUndefined();
    run(sim, 0.1);
    expect(sim.bossId).toBe(-1);
    // Clearing and sending in one command leaves exactly the new one.
    sim.apply({ type: 'Practice', boss: 'minotaur' });
    expect(sim.apply({ type: 'Practice', clear: true, boss: 'sphinx' })).toBe(true);
    expect(sim.enemies.filter((e) => !e.dead && e.boss).map((e) => e.boss!.id)).toEqual(['sphinx']);
    expect(sim.apply({ type: 'Practice', toughness: 'tough' })).toBe(true);
    expect(bossOf(sim)).toBeUndefined();
    // And a toughness change may bring the next one with it.
    expect(sim.apply({ type: 'Practice', toughness: 'light', boss: 'ronin' })).toBe(true);
    expect(bossOf(sim)!.maxHp).toBeCloseTo(ENEMIES.miniBoss.health * PRACTICE.toughness.light);
  });

  test('recharge makes every ACTIVE power ready again, and only on a practice stage', () => {
    const sim = yard({ roles: ['soldier'] });
    const frost = build(sim, 'frost', 4, 6, 4, 'active');
    run(sim, 6);
    expect(sim.apply({ type: 'UsePower', id: frost.id })).toBe(true);
    expect(frost.powerCd).toBeGreaterThan(0);
    expect(sim.apply({ type: 'Practice', recharge: true })).toBe(true);
    expect(frost.powerCd).toBe(0);
    expect(sandbox('greece').apply({ type: 'Practice', recharge: true })).toBe(false);
    expect(sandbox('greece').apply({ type: 'Practice', boss: 'talos' })).toBe(false);
  });

  test('a freeze during the Minotaur’s wind-up cancels the charge here exactly as it does in Greece', () => {
    const sim = yard({ roles: [] });
    const frost = build(sim, 'frost', 4, 8, 4, 'active');
    sim.apply({ type: 'Practice', boss: 'minotaur' });
    sim.drainEvents();
    let cancelled = false;
    for (let i = 0; i < 60 * 40 && !cancelled; i++) {
      sim.step();
      const e = bossOf(sim)!;
      if (e.abilities[0]!.windupUntil > sim.tick && frost.powerCd <= 0) sim.apply({ type: 'UsePower', id: frost.id });
      cancelled = sim.drainEvents().some((ev) => ev.type === 'bossAbility' && ev.s === 'cancel:charge');
    }
    expect(cancelled).toBe(true);
  });

  test('deterministic with a boss on the road', () => {
    const play = (): string[] => {
      const sim = yard({}, 5);
      const hashes: string[] = [];
      for (let i = 0; i < 5000; i++) {
        if (i === 20) { build(sim, 'storm', 12, 6, 3); build(sim, 'frost', 4, 8, 4); }
        if (i === 200) sim.apply({ type: 'Practice', boss: 'jaguarColossus' });
        if (i === 2600) sim.apply({ type: 'Practice', clear: true, boss: 'inkOctopus' });
        sim.step();
        if (i % 500 === 499) hashes.push(sim.hash());
      }
      return hashes;
    };
    const a = play();
    expect(play()).toEqual(a);
    expect(new Set(a).size).toBe(a.length);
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
