// The Ink Mountains (DECISIONS 38): a second bonus stage outside the campaign, with a zigzag bridge, ink and mist.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, isBonus, isWonder } from '../../src/data/bonus';
import { DRAGON } from '../../src/data/bonus/ink';
import { isPractice, stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, PRACTICE_IDS, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLD_LIST, WORLDS, world } from '../../src/data/worlds';
import { ABILITIES } from '../../src/sim/abilities';
import { GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Enemy, SimEvent, StageConfig } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run } from './helpers';
import { pinnedRun } from './pins';

const ink = BONUS_STAGES.ink;
const map = new GameMap(ink.map);
const route = map.groundRoutes[0]!;

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'ink', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('ink'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

/** A boss that has finished arriving, standing still at `dist`. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): Enemy {
  const e = put(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  e.baseSpeed = 0;
  sim.map.posAt(e.route, e.dist, e);
  return e;
}

const fx = (events: SimEvent[], name: string): SimEvent[] => events.filter((e) => e.type === 'fx' && e.s === name);

describe('the Ink Mountains are not a campaign world', () => {
  test('the campaign is still seven worlds and both bonus stages stand beside it', () => {
    expect(WORLD_IDS.slice(0, 7)).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']);
    // The campaign goes on past the seven (decision 44): whatever is built is in campaign order, the seven first. The
    // second cities (decision 55) are built side by side, so one may land before the one ahead of it.
    expect(WORLD_LIST.length).toBeGreaterThanOrEqual(7);
    expect(WORLD_LIST.map((w) => w.id)).toEqual(WORLD_IDS.filter((id) => WORLD_LIST.some((w) => w.id === id)));
    expect(Object.keys(WORLDS)).not.toContain('ink');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    // The ancient wonders (decision 56) are bonus stages too, in a chapter of their own.
    expect(BONUS_IDS.filter((id) => !isWonder(id))).toEqual(['paradox', 'ink']);
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(isBonus('ink')).toBe(true);
    expect(isPractice('ink')).toBe(false);
    for (const id of [...WORLD_IDS, ...PRACTICE_IDS]) expect(isBonus(id)).toBe(false);
    expect(stageWorld('ink')).toBe(ink);
    expect(() => world('ink' as never)).toThrow();
    // It opens after China; the Impossible Stair still opens after Kanagawa.
    expect(BONUS_AFTER).toMatchObject({ paradox: 'kanagawa', ink: 'china' });
  });

  test("it scales as China does, with knobs of its own, and the Stair's knobs have not moved", () => {
    expect(stageTier('ink')).toBe(WORLD_IDS.indexOf('china'));
    expect(stageBalance('ink')).toBe(BONUS_BALANCE.ink);
    expect(stageTier('paradox')).toBe(WORLD_IDS.indexOf('japan'));
    expect(BONUS_BALANCE.paradox).toEqual({ tier: 5, startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 5.5, miniBossHealth: 1, bossHealth: 2.8 });
    expect(stage().worldIndex).toBe(4);
  });

  test('ten waves, two bosses, three curiosities, and every ability telegraphed', () => {
    expect(ink.waves).toHaveLength(10);
    expect(ink.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(ink.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(ink.eggs).toHaveLength(3);
    for (const b of [ink.miniBoss, ink.boss])
      for (const a of b.abilities) {
        expect(ABILITIES[a.type], a.type).toBeDefined();
        expect(a.telegraph).toBeGreaterThanOrEqual(1);
      }
    expect([ink.shrugsOff, ink.fears]).toEqual(['tide', 'storm']);
    expect(ink.stageEvent).toBeUndefined();
    // The pearl's reflection keeps the dragon's clock: seen for as long as the dragon is overhead, once a circuit.
    expect(ink.eggs[0]!.cycle).toEqual([DRAGON.over, DRAGON.circuit - DRAGON.over]);
    expect(DRAGON.circuit).toBeGreaterThanOrEqual(60);
  });
});

describe('the map', () => {
  test("within the owner's limits: one tile wide, two bridges, three levels, the size of a late stage", () => {
    const stats = mapStats(map);
    expect(map.groundRoutes).toHaveLength(1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBe(2);
    expect(stats.relief).toBeLessThanOrEqual(3);
    // 58 tiles of road (57 steps) and about 120 to 130 tiles to build on.
    expect(route.points.length).toBeGreaterThanOrEqual(55);
    expect(route.points.length).toBeLessThanOrEqual(62);
    expect(stats.build).toBeGreaterThanOrEqual(120);
    expect(stats.build).toBeLessThanOrEqual(130);
    expect(stats.high).toBeGreaterThanOrEqual(6);
    expect(route.length).toBe(route.points.length - 1);
    // Three levels to build on (the shore, the terrace, the crag), and Her on the highest ground anybody stands on.
    const levels = new Set(map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').map((t) => t.y));
    expect([...levels].sort()).toEqual([0.5, 1.5, 2.5]);
    expect(map.monument.y).toBe(Math.max(...map.tiles.filter((t) => t.type !== 'SCENERY').map((t) => t.y)));
  });

  test('no straight is longer than seven tiles and no step on the road is more than half a unit', () => {
    let straight = 1;
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
      const p = route.points[i - 2];
      straight = p && b.x - a.x === a.x - p.x && b.z - a.z === a.z - p.z ? straight + 1 : 1;
      expect(straight).toBeLessThanOrEqual(7);
    }
  });

  test('the zigzag: two decks at right angles to the islet road between them, over water, and nothing built beneath', () => {
    expect(ink.map.bridges).toHaveLength(2);
    const [a, b] = ink.map.bridges!;
    // North over the near channel, two tiles west along the islet, north again over the far channel.
    expect([a!.from, a!.to, b!.from, b!.to]).toEqual([[15, 10], [15, 7], [13, 7], [13, 4]]);
    for (const [x, z] of [[15, 9], [15, 8], [13, 6], [13, 5]] as const) {
      expect(map.tile(x, z)!.type).toBe('WATER');
      expect(map.bridgeOver(x, z)).toBeTruthy();
      expect(map.buildable(x, z, 1)).toBe(false);
    }
    // A walker on a deck is in reach of a tower beside the ravine: ranges are 2D.
    const sim = stage(), t = build(sim, 'archer', 16, 10), e = put(sim, 'soldier', route.points.findIndex((p) => p.x === 15 && p.z === 9));
    const hp = e.hp;
    run(sim, 2);
    expect(Math.hypot(e.x - t.cx, e.z - t.cz)).toBeLessThan(sim.towerRange(t));
    expect(e.hp).toBeLessThan(hp);
  });

  test('props stand on scenery or water; curiosities are off the build ground and the road', () => {
    for (const it of ink.map.scenery) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
    }
    for (const egg of ink.eggs)
      for (const s of egg.spots) {
        const t = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type), egg.id).toBe(true);
      }
    // Props are inside the island as well as on its rim (DECISIONS 21a).
    const inside = ink.map.scenery.filter((it) => it.x >= 3 && it.x <= 18 && it.z >= 3 && it.z <= 12);
    expect(inside.length).toBeGreaterThanOrEqual(8);
  });

  test('flyers keep to ground that the road also crosses, so what guards the road guards the air', () => {
    const air = map.routes[map.routeIndex(undefined, true)]!, at = { x: 0, y: 0, z: 0 };
    for (let d = 0; d <= air.length; d += 0.5) {
      map.posAt(map.routeIndex(undefined, true), d, at);
      expect(Math.min(...route.points.map((p) => Math.hypot(p.x - at.x, p.z - at.z))), `air at ${d}`).toBeLessThanOrEqual(3);
    }
  });
});

describe('The Inkstone Tortoise: spilled ink', () => {
  const a = ink.miniBoss.abilities[0]!;

  test('it tips a blot onto the road ahead: towers in it see less far until it dries, the rest are left alone', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 24);
    // The terrace's lower road runs east along z = 11 here; the blot lands two and a half tiles further on.
    const near = build(sim, 'archer', 7, 10), far = build(sim, 'archer', 16, 11);
    const full = [sim.towerRange(near), sim.towerRange(far)];
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(sim.drainEvents().some((v) => v.type === 'bossTelegraph' && v.s === 'inkSpill')).toBe(true);
    expect(sim.towerRange(near)).toBe(full[0]);
    run(sim, a.telegraph);
    const ev = fx(sim.drainEvents(), 'inkSpill');
    expect(ev).toHaveLength(1);
    const spot = { x: 0, y: 0, z: 0 };
    map.posAt(e.route, 24 + a.params.ahead!, spot);
    expect([ev[0]!.x2, ev[0]!.z2, ev[0]!.v]).toEqual([spot.x, spot.z, 1]);
    expect(Math.hypot(near.cx - spot.x, near.cz - spot.z)).toBeLessThanOrEqual(a.params.radius!);
    expect(sim.towerRange(near)).toBeCloseTo(full[0]! * a.params.rangeMul!, 9);
    expect(sim.towerRange(far)).toBe(full[1]);
    expect(sim.zones.filter((z) => z.kind === 'inkBlot')).toHaveLength(1);
    // It dries.
    run(sim, a.params.duration! - 0.2);
    expect(sim.towerRange(near)).toBeLessThan(full[0]!);
    run(sim, 0.4);
    expect(sim.towerRange(near)).toBe(full[0]);
    expect(sim.zones.filter((z) => z.kind === 'inkBlot')).toHaveLength(0);
  });

  test('a stun while it is tipping rights the inkstone, and the next spill waits its turn', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 24), t = build(sim, 'archer', 7, 10), full = sim.towerRange(t);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.5);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(sim.drainEvents().some((v) => v.type === 'bossAbility' && v.s === 'cancel:inkSpill')).toBe(true);
    run(sim, a.telegraph + 1);
    expect(fx(sim.drainEvents(), 'inkSpill')).toHaveLength(0);
    expect(sim.towerRange(t)).toBe(full);
    run(sim, a.every!);
    expect(fx(sim.drainEvents(), 'inkSpill')).toHaveLength(1);
  });
});

describe('The Mist Elder', () => {
  const [walk, strokes] = ink.boss.abilities as [(typeof ink.boss.abilities)[number], (typeof ink.boss.abilities)[number]];

  test('into the mist: telegraphed, then nothing hurts it for a bounded time, then it steps out three tiles on', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, 0.1);
    expect(sim.drainEvents().some((v) => v.type === 'bossTelegraph' && v.s === 'mistWalk' && v.v === walk.telegraph)).toBe(true);
    // During the wind-up it can still be hurt.
    const before = e.hp;
    sim.damage(e, 500, 'physical', undefined, null);
    expect(e.hp).toBeLessThan(before);
    run(sim, walk.telegraph);
    expect(fx(sim.drainEvents(), 'mistIn')).toHaveLength(1);
    expect(e.c.veiled).toBeGreaterThan(sim.tick);
    expect(e.c.scale).toBeLessThan(0.1);
    // In the mist: a hit does the least a hit can do, beams and burns do nothing, and a shove moves nothing.
    const hp = e.hp;
    sim.damage(e, 5000, 'physical', undefined, null);
    sim.damage(e, 5000, 'arcane', undefined, null, 0, true);
    sim.burn(e, 400, 3);
    expect(hp - e.hp).toBeLessThanOrEqual(1);
    sim.knockback(e, 3);
    run(sim, 1);
    expect(e.dist).toBe(20);
    expect(hp - e.hp).toBeLessThanOrEqual(1);
    // Out again, on time, further on, and hurt like anything else.
    run(sim, walk.params.duration! - 1 + 0.05);
    const out = fx(sim.drainEvents(), 'mistOut');
    expect(out).toHaveLength(1);
    expect(e.dist).toBe(20 + walk.params.tiles!);
    expect([out[0]!.x, out[0]!.z, out[0]!.x2, out[0]!.z2]).toEqual([route.points[20]!.x, route.points[20]!.z, route.points[23]!.x, route.points[23]!.z]);
    expect([e.c.veiled, e.c.scale]).toEqual([0, 1]);
    const after = e.hp;
    sim.damage(e, 500, 'physical', undefined, null);
    expect(after - e.hp).toBeGreaterThan(100);
    // A rewind fetches it back to where it went in.
    sim.rewindTo(e, 2);
    expect(e.dist).toBe(20);
    // And it is not in the mist again until its turn comes round: in sight for most of every cycle.
    expect(walk.params.duration! / walk.every!).toBeLessThan(0.2);
  });

  test('it never steps out onto Her', () => {
    const sim = stage(), e = arrive(sim, 'boss', route.length - 7);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, walk.telegraph + walk.params.duration! + 0.3);
    expect(e.dist).toBe(route.length - walk.params.keep!);
    e.abilities[0]!.next = sim.tick + 1;
    run(sim, walk.telegraph + walk.params.duration! + 0.3);
    expect(e.dist).toBe(route.length - walk.params.keep!);
    expect(sim.lives).toBe(sim.maxLives);
  });

  test('brush strokes: four foot soldiers behind it at two thirds of its health, and four more at one third', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20);
    e.abilities[0]!.next = Infinity;
    const soldiers = (): Enemy[] => sim.enemies.filter((o) => o.kind === 'soldier' && !o.dead);
    e.hp = e.maxHp * 0.65;
    run(sim, 0.1);
    expect(sim.drainEvents().some((v) => v.type === 'bossTelegraph' && v.s === 'brushStrokes')).toBe(true);
    expect(soldiers()).toHaveLength(0);
    run(sim, strokes.telegraph);
    expect(soldiers()).toHaveLength(strokes.params.count!);
    for (const o of soldiers()) {
      expect(o.dist).toBeLessThan(e.dist);
      expect(o.dist).toBeGreaterThan(e.dist - 4);
    }
    run(sim, 4);
    expect(soldiers()).toHaveLength(strokes.params.count!);
    e.hp = e.maxHp * 0.3;
    run(sim, strokes.telegraph + 0.2);
    expect(soldiers()).toHaveLength(strokes.params.count! * 2);
    run(sim, 6);
    expect(soldiers()).toHaveLength(strokes.params.count! * 2);
  });
});

describe('saving', () => {
  /** Towers round the middle of the road, then the wave whose boss it is. */
  const script = (sim: Sim, wave: number): void => {
    for (const [id, x, z] of [['archer', 7, 10], ['archer', 12, 11], ['arcane', 6, 12], ['frost', 8, 9], ['storm', 16, 10]] as const) build(sim, id, x, z, 2);
    sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
    sim.lastSnapshot = sim.snapshot();
    sim.apply({ type: 'StartWave' });
  };
  const end = (sim: Sim, wave: number): string => {
    for (let i = 0; i < 60 * 600 && sim.waveIndex < wave && sim.phase !== 'defeat' && sim.phase !== 'victory'; i++) sim.step();
    return `${sim.phase}:${sim.waveIndex}:${sim.hash()}`;
  };

  test.each([
    ['the ink is on the road', 5, (s: Sim) => s.zones.some((z) => z.kind === 'inkBlot')],
    ['the Elder is in the mist', 10, (s: Sim) => s.enemies.some((e) => (e.c.veiled ?? 0) > s.tick)],
  ] as const)('a run left while %s resumes from the wave boundary and plays out the same', (_name, wave, during) => {
    const a = stage('easy', 9);
    script(a, wave);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    let guard = 0;
    while (!during(a) && guard++ < 60 * 120) a.step();
    expect(guard).toBeLessThan(60 * 120);
    // Quitting now leaves the boundary snapshot: nobody on the road, no blot, no mist, the wave to play again.
    const b = Sim.restore(snap, { world: ink, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(b.zones).toHaveLength(0);
    expect(b.towers.every((t) => t.rangeMulUntil <= b.tick)).toBe(true);
    expect(b.towers.map((t) => [t.def, t.x, t.z, t.tier])).toEqual(a.towers.map((t) => [t.def, t.x, t.z, t.tier]));
    b.apply({ type: 'StartWave' });
    expect(end(b, wave)).toBe(end(a, wave));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('ink', 'easy', 4), autoStart: false }, { world: ink, recordEvents: false });
      const bot = competentBot(4);
      let resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: ink, recordEvents: false });
          resumed = true;
        }
        if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
        sim.step();
      }
      return `${sim.phase}:${sim.lives}:${sim.stats.kills}:${sim.stats.bossKills}`;
    };
    const whole = play(null);
    expect(whole.startsWith('victory')).toBe(true);
    expect(play(null)).toBe(whole);
    expect(play(5).startsWith('victory')).toBe(true);
    // Both bosses fell.
    expect(Number(whole.split(':')[3])).toBeGreaterThanOrEqual(1);
  }, 60_000);
});

describe('nothing else has moved', () => {
  // The seven worlds and the Training Ground are pinned in paradox.test.ts by fingerprints taken on v1.1.0, and
  // those still pass. This is the same fingerprint for the Impossible Stair, taken on the commit this stage was
  // built from (b8369b1) with tests/sim/pins.ts, so that a second bonus stage is seen not to disturb the first.
  test('the Impossible Stair plays exactly as it did', () => {
    expect(pinnedRun('paradox', 5)).toBe('45629e4c:8802b249:30000');
  }, 30_000);

  test('the Ink Mountains are deterministic, and the bots can win them', () => {
    expect(pinnedRun('ink', 5)).toBe(pinnedRun('ink', 5));
    expect(pinnedRun('ink', 5)).not.toBe(pinnedRun('ink', 6));
    const r = runStage(makeConfig('ink', 'easy', 2), competentBot(2));
    expect([r.won, r.timedOut]).toEqual([true, false]);
    expect(r.minutes).toBeGreaterThan(7);
    expect(r.minutes).toBeLessThan(14);
  }, 60_000);
});
