// The Impossible Stair (v1.2): a bonus stage outside the campaign, with doors, a seam and an endless stair.
import { describe, expect, test } from 'vitest';
import { BONUS_BALANCE, WORLD_BALANCE, stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_AFTER, BONUS_LIST, BONUS_STAGES, isBonus, isWonder } from '../../src/data/bonus';
import { DOOR_MARKS } from '../../src/data/bonus/paradox';
import { DIFFICULTY } from '../../src/data/difficulty';
import { coinScale, startCoins } from '../../src/data/economy';
import { isPractice, stageWorld } from '../../src/data/practice';
import { TOWER_LIST } from '../../src/data/towers';
import { BONUS_IDS, MapDef, PRACTICE_IDS, WORLD_IDS, type DifficultyId, type UnitKind } from '../../src/data/types';
import { WORLD_LIST, WORLDS, world } from '../../src/data/worlds';
import { ABILITIES } from '../../src/sim/abilities';
import { DOOR_REACH, GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { Sim } from '../../src/sim/sim';
import type { Enemy, SimEvent, StageConfig } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig, runStage } from '../../tools/sim/runner';
import { build, run } from './helpers';
import { pinnedRun } from './pins';

const paradox = BONUS_STAGES.paradox;
const map = new GameMap(paradox.map);
const route = map.groundRoutes[0]!;
/** Distance along the route at which each jump is taken, by the order the portals are declared in. */
const jumpAt = map.portals.map((p) => route.portal.indexOf(p.index));
const [SUN, MOON, SEAM] = jumpAt as [number, number, number];

function stage(difficulty: DifficultyId = 'medium', seed = 1, over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'paradox', difficulty, seed, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: stageWorld('paradox'), devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}

function put(sim: Sim, kind: UnitKind, dist: number): Enemy {
  sim.phase = 'wave';
  return sim.spawnEnemy(kind, sim.map.routeIndex(undefined, kind === 'flyer'), dist);
}

/** A boss that has finished arriving, standing at `dist`. */
function arrive(sim: Sim, kind: 'boss' | 'miniBoss', dist: number): Enemy {
  const e = put(sim, kind, 0);
  run(sim, kind === 'boss' ? 3.1 : 1.6);
  e.dist = dist;
  sim.map.posAt(e.route, e.dist, e);
  return e;
}

const fx = (events: SimEvent[], name: string): SimEvent[] => events.filter((e) => e.type === 'fx' && e.s === name);
/** Where the fixed camera draws a point: it looks down (1, 1, 1), so these two numbers are all it sees. */
const screen = (p: { x: number; y: number; z: number }): [number, number] => [p.x - p.z, p.x + p.z - 2 * p.y];

describe('the Impossible Stair is not a campaign world', () => {
  test('the campaign is still seven worlds and the bonus stage is beside it, not in it', () => {
    expect(WORLD_IDS.slice(0, 7)).toEqual(['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']);
    // The campaign goes on past the seven (decision 44): whatever is built is in campaign order, the seven first. The
    // second cities (decision 55) are built side by side, so one may land before the one ahead of it.
    expect(WORLD_LIST.length).toBeGreaterThanOrEqual(7);
    expect(WORLD_LIST.map((w) => w.id)).toEqual(WORLD_IDS.filter((id) => WORLD_LIST.some((w) => w.id === id)));
    expect(Object.keys(WORLDS)).not.toContain('paradox');
    expect(Object.keys(WORLD_BALANCE)).toEqual([...WORLD_IDS]);
    // The ancient wonders (decision 56) are bonus stages too, in a chapter of their own.
    expect(BONUS_IDS.filter((id) => !isWonder(id))).toEqual(['paradox', 'ink']);
    expect(BONUS_LIST.map((w) => w.id)).toEqual([...BONUS_IDS]);
    expect(isBonus('paradox')).toBe(true);
    expect(isPractice('paradox')).toBe(false);
    for (const id of [...WORLD_IDS, ...PRACTICE_IDS]) expect(isBonus(id)).toBe(false);
    expect(stageWorld('paradox')).toBe(paradox);
    expect(() => world('paradox' as never)).toThrow();
    expect(BONUS_AFTER.paradox).toBe('kanagawa');
  });

  test('it scales as Japan does, with knobs of its own, and no campaign number has moved', () => {
    expect(stageTier('paradox')).toBe(WORLD_IDS.indexOf('japan'));
    expect(stageBalance('paradox')).toBe(BONUS_BALANCE.paradox);
    expect(stageBalance('training')).toBeUndefined();
    WORLD_IDS.forEach((id, i) => {
      expect(stageTier(id)).toBe(i);
      for (const source of ['startCoins', 'bounty', 'waveBonus'] as const) expect(coinScale(source, i, id)).toBe(coinScale(source, i));
      expect(startCoins(DIFFICULTY.medium, i, id)).toBe(startCoins(DIFFICULTY.medium, i));
    });
    const sim = stage();
    expect(sim.worldIndex).toBe(5);
    expect(new Sim({ ...sim.config }, { world: paradox }).coins).toBe(startCoins(DIFFICULTY.medium, 5, 'paradox'));
    // A Soldier here is as tough and as fast as one in Japan on the same wave.
    const here = put(stage(), 'soldier', 3), there = (() => { const j = new Sim({ ...sim.config, world: 'japan' }, { world: world('japan') }); j.phase = 'wave'; return j.spawnEnemy('soldier', 0, 3); })();
    expect([here.maxHp, here.baseSpeed, here.bounty]).toEqual([there.maxHp, there.baseSpeed, there.bounty]);
  });

  test('ten waves, two bosses, three curiosities, and a wave list in the shape of every other', () => {
    expect(paradox.waves).toHaveLength(10);
    expect(paradox.waves[4]!.groups[0]!.unit).toBe('miniBoss');
    expect(paradox.waves[9]!.groups[0]!.unit).toBe('boss');
    expect(paradox.eggs).toHaveLength(3);
    for (const b of [paradox.miniBoss, paradox.boss]) for (const a of b.abilities) expect(ABILITIES[a.type], a.type).toBeDefined();
    // Anything active is telegraphed for at least a second (§8.3).
    for (const b of [paradox.miniBoss, paradox.boss]) for (const a of b.abilities) expect(a.telegraph).toBeGreaterThanOrEqual(1);
  });
});

describe('the map', () => {
  test("within the owner's limits: one tile wide, three levels, no bridges, about Japan's size", () => {
    const stats = mapStats(map), japan = mapStats(new GameMap(world('japan').map));
    expect(map.groundRoutes).toHaveLength(1);
    expect(wideRoad(map)).toEqual([]);
    expect(stats.bridges).toBeLessThanOrEqual(2);
    expect(stats.relief).toBeLessThanOrEqual(3.5);
    expect(Math.abs(stats.routes.stair! - japan.routes.spiral!)).toBeLessThanOrEqual(4);
    expect(Math.abs(stats.build - japan.build)).toBeLessThanOrEqual(6);
    expect(stats.high).toBeGreaterThanOrEqual(6);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
    // Every edge is one tile of walking, a door or seam included, so the length is the tile count.
    expect(route.length).toBe(route.points.length - 1);
    for (let i = 1; i < route.cum.length; i++) expect(route.cum[i]! - route.cum[i - 1]!).toBe(1);
  });

  test('no straight is longer than seven tiles and no step on the road is more than half a unit', () => {
    let straight = 1;
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!;
      if (route.portal[i - 1]! >= 0) { straight = 1; continue; }
      expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z)).toBe(1);
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5);
      const p = route.points[i - 2];
      straight = p && route.portal[i - 2] === -1 && b.x - a.x === a.x - p.x && b.z - a.z === a.z - p.z ? straight + 1 : 1;
      expect(straight).toBeLessThanOrEqual(7);
    }
  });

  test('props stand on scenery, water or nothing; curiosities are off the build ground and the road', () => {
    const paint = ['door', 'gate', 'treads', 'arcade'];
    for (const it of paradox.map.scenery) {
      if (paint.includes(it.type)) continue;
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type), `${it.type} at ${it.x},${it.z}`).toBe(true);
    }
    for (const egg of paradox.eggs)
      for (const s of egg.spots) {
        const t = map.tile(Math.round(s.x), Math.round(s.z));
        expect(!t || ['SCENERY', 'WATER', 'BLOCKED', 'VOID'].includes(t.type), egg.id).toBe(true);
      }
    // Treads are painted on road tiles of the endless stair and nowhere else.
    for (const it of paradox.map.scenery.filter((s) => s.type === 'treads')) expect(map.tile(it.x, it.z)!.type).toBe('PATH');
  });

  test('other maps have no portals and their routes carry none', () => {
    for (const w of WORLD_LIST) {
      const m = new GameMap(w.map);
      expect(m.portals).toEqual([]);
      for (const r of m.routes) expect(r.portal.every((p) => p === -1)).toBe(true);
      expect(m.doorScale(0, 3.5)).toBe(1);
      expect(m.doorAt(m.monument.x, m.monument.z)).toBeUndefined();
    }
  });
});

describe('doors', () => {
  test('two pairs, each end a road tile nobody can build on, each with a frame bearing its mark', () => {
    const doors = map.portals.filter((p) => p.kind === 'door');
    expect(doors).toHaveLength(2);
    expect(doors.map((p) => p.mark)).toEqual([...DOOR_MARKS]);
    expect(new Set(doors.map((p) => p.mark)).size).toBe(2);
    const sim = stage();
    for (const p of doors) {
      for (const [x, z, end, dir] of [[p.ax, p.az, 'from', p.in], [p.bx, p.bz, 'to', p.out]] as const) {
        expect(map.tile(x, z)!.type).toBe('PATH');
        expect(map.buildable(x, z, 1)).toBe(false);
        for (const t of TOWER_LIST) expect(sim.canPlace(t.id, x, z)).toBe(false);
        expect(map.doorAt(x, z)).toEqual({ portal: p, end });
        // The frame stands at the edge of the tile the walker crosses: where it goes in, or where it comes out.
        const s = end === 'from' ? 1 : -1;
        const frame = paradox.map.scenery.find((it) => it.type === 'door' && Math.abs(it.x - (x + s * dir.dx * 0.45)) < 0.01 && Math.abs(it.z - (z + s * dir.dz * 0.45)) < 0.01);
        expect(frame, `frame for ${p.mark} at ${x},${z}`).toBeDefined();
        expect(DOOR_MARKS[frame!.n ?? -1]).toBe(p.mark);
      }
      expect(Math.abs(p.in.dx) + Math.abs(p.in.dz)).toBe(1);
      expect(Math.abs(p.out.dx) + Math.abs(p.out.dz)).toBe(1);
    }
    expect(paradox.map.scenery.filter((it) => it.type === 'door')).toHaveLength(4);
    expect(map.doorAt(5, 4)).toBeUndefined();
  });

  test('a walker goes in at one door and out of its twin, and is never anywhere in between', () => {
    const p = map.portals[0]!, o = { x: 0, y: 0, z: 0 };
    for (let d = SUN; d <= SUN + 1; d += 0.01) {
      map.posAt(0, d, o);
      const nearA = Math.hypot(o.x - p.ax, o.z - p.az), nearB = Math.hypot(o.x - p.bx, o.z - p.bz);
      expect(Math.min(nearA, nearB)).toBeLessThanOrEqual(DOOR_REACH + 1e-9);
      if (Math.abs(d - SUN - 0.5) > 0.006) expect(nearA < nearB).toBe(d - SUN < 0.5);
    }
    expect(map.doorScale(0, SUN)).toBe(1);
    expect(map.doorScale(0, SUN + 0.25)).toBeCloseTo(0.5);
    expect(map.doorScale(0, SUN + 0.5)).toBeCloseTo(0);
    expect(map.doorScale(0, SUN + 0.9)).toBeCloseTo(0.8);
    expect(map.doorScale(0, SEAM + 0.5)).toBe(1);
    expect(map.doorScale(map.routeIndex(undefined, true), 4.5)).toBe(1);
    // In the sim: one `door` effect as it passes, from the door it entered to the twin, and one tile's worth of time.
    const sim = stage(), e = put(sim, 'soldier', SUN - 0.2);
    sim.drainEvents();
    let ticks = 0;
    while (e.dist < SUN + 1.2 && ticks++ < 600) sim.step();
    const through = fx(sim.drainEvents(), 'door');
    expect(through).toHaveLength(1);
    expect(through[0]).toMatchObject({ id: e.id, x: p.ax, z: p.az, x2: p.bx, z2: p.bz });
    expect(ticks).toBe(Math.ceil(1.4 / (e.baseSpeed / 60)));
    expect(Math.hypot(e.x - p.bx, e.z - p.bz)).toBeLessThan(1);
  });

  test('ranges stay 2D: each door is covered by the towers that stand beside it', () => {
    const sim = stage(), p = map.portals[1]!, e = put(sim, 'soldier', MOON + 0.3), out: Enemy[] = [];
    e.baseSpeed = 0;
    expect(sim.inRange(p.ax, p.az, 1, false, out)).toContain(e);
    expect(sim.inRange(p.bx, p.bz, 1, false, out)).not.toContain(e);
    e.dist = MOON + 0.7;
    sim.map.posAt(e.route, e.dist, e);
    expect(sim.inRange(p.ax, p.az, 1, false, out)).not.toContain(e);
    expect(sim.inRange(p.bx, p.bz, 1, false, out)).toContain(e);
    // A shove takes it back through the door.
    sim.knockback(e, 0.6, false, true);
    expect(sim.inRange(p.ax, p.az, 1, false, out)).toContain(e);
    // An Archer by the way in shoots it there and not after it has gone.
    const sim2 = stage(), a = map.portals[0]!;
    const spot = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([dx, dz]) => [a.ax + dx!, a.az + dz!] as const).find(([x, z]) => sim2.canPlace('archer', x, z))!;
    const t = build(sim2, 'archer', spot[0], spot[1]);
    const w = put(sim2, 'brute', SUN + 0.1);
    w.baseSpeed = 0;
    run(sim2, 3);
    expect(t.dealt).toBeGreaterThan(0);
    const before = t.dealt;
    w.dist = SUN + 0.9;
    sim2.map.posAt(w.route, w.dist, w);
    run(sim2, 0.5);
    const settled = t.dealt;
    run(sim2, 3);
    expect(t.dealt).toBe(settled);
    expect(settled).toBeGreaterThanOrEqual(before);
  });

  test('a map may declare doors only between road tiles, and seams only where the camera hides the join', () => {
    const bad = (portals: MapDef['portals']): (() => GameMap) => () => new GameMap(MapDef.parse({ ...paradox.map, portals }));
    expect(bad([{ from: [16, 6], to: [3, 9], kind: 'door' }])).toThrow(/path tiles/);
    expect(bad([{ from: [16, 6], to: [16, 6], kind: 'door' }])).toThrow(/itself/);
    expect(bad([{ from: [7, 7], to: [5, 3], kind: 'seam' }])).toThrow(/one step apart on screen/);
    expect(bad([{ from: [7, 7], to: [5, 4], kind: 'seam' }])).toThrow(/not axis-aligned/);
    // Without the declaration the same corners are simply a broken route.
    expect(bad(undefined)).toThrow(/not axis-aligned/);
  });
});

describe('the endless stair', () => {
  const o = { x: 0, y: 0, z: 0 };
  const first = SEAM - 15, last = SEAM + 3;

  test('sixteen tiles in four legs with a flight on each, and the road never goes down again', () => {
    const lap = route.points.slice(first, SEAM + 1);
    expect(lap).toHaveLength(16);
    expect(lap[15]!.y - lap[0]!.y).toBe(2);
    // The corners of the four legs: each leg climbs exactly half a unit.
    const corners = [0, 2, 5, 10, 15].map((i) => lap[i]!);
    for (let i = 1; i < corners.length; i++) expect(corners[i]!.y - corners[i - 1]!.y).toBe(0.5);
    for (let i = 1; i < route.points.length; i++) if (route.portal[i - 1] === -1) expect(route.points[i]!.y).toBeGreaterThanOrEqual(route.points[i - 1]!.y);
  });

  test('the top landing is drawn where the first step begins, so the walk round is unbroken on the page', () => {
    const seam = map.portals[2]!;
    expect(seam.kind).toBe('seam');
    // Two units up and two tiles towards the camera, then one step: the same place on screen but for that step.
    const top = route.points[SEAM]!, again = route.points[SEAM + 1]!;
    const [u0, v0] = screen(top), [u1, v1] = screen(again);
    expect([Math.abs(u1 - u0), Math.abs(v1 - v0)]).toEqual([1, 1]);
    expect(again).toEqual(route.points[first]);
    // Walk the whole stair, the seam included, in small steps: the picture never jumps, though the plan does once.
    let jumps = 0, prev = screen(map.posAt(0, first, o)), was = { ...o };
    for (let d = first + 0.01; d <= last; d += 0.01) {
      map.posAt(0, d, o);
      const now = screen(o);
      expect(Math.hypot(now[0] - prev[0], now[1] - prev[1])).toBeLessThan(0.08);
      if (Math.hypot(o.x - was.x, o.z - was.z) > 0.5) jumps++;
      prev = now;
      was = { ...o };
    }
    expect(jumps).toBe(1);
  });

  test('walkers climb it, come round to the first step and climb that again, with no door effect at the seam', () => {
    const sim = stage(), e = put(sim, 'runner', first - 0.5);
    sim.drainEvents();
    let low = e.y, drops = 0, visits = 0, on = false;
    for (let i = 0; i < 60 * 60 && e.dist < last; i++) {
      sim.step();
      if (e.y < low - 1e-9) drops++;
      low = e.y;
      const here = Math.round(e.x) === 5 && Math.round(e.z) === 4;
      if (here && !on) visits++;
      on = here;
    }
    // Once, at the seam, the honest height falls by the two units the camera hides.
    expect(drops).toBe(1);
    expect(visits).toBe(2);
    expect(fx(sim.drainEvents(), 'door')).toHaveLength(0);
  });
});

describe('saving', () => {
  test('a run left while walkers are in a doorway resumes from the wave boundary and plays out the same', () => {
    const script = (sim: Sim): void => {
      for (const [id, x, z] of [['archer', 15, 9], ['archer', 17, 7], ['catapult', 13, 9], ['frost', 10, 6]] as const) build(sim, id, x, z);
      sim.apply({ type: 'StartWave' });
    };
    const a = stage('medium', 9);
    script(a);
    const snap = JSON.parse(JSON.stringify(a.lastSnapshot)) as typeof a.lastSnapshot;
    // Play on until somebody is half-way through the Sun door.
    let guard = 0;
    while (!a.enemies.some((e) => !e.flying && Math.floor(e.dist) === SUN && e.dist - SUN > 0.3 && e.dist - SUN < 0.7) && guard++ < 60 * 60) a.step();
    expect(guard).toBeLessThan(60 * 60);
    // The save a player would get by quitting now is the boundary snapshot: nobody on the road, the wave to replay.
    const b = Sim.restore(snap, { world: paradox, devEnabled: true });
    expect(b.enemies).toHaveLength(0);
    expect(b.phase).toBe('prepare');
    expect(b.towers.map((t) => [t.def, t.x, t.z])).toEqual(a.towers.map((t) => [t.def, t.x, t.z]));
    b.apply({ type: 'StartWave' });
    const end = (sim: Sim): string => {
      for (let i = 0; i < 60 * 240 && sim.waveIndex < 2; i++) {
        if (sim.phase === 'between') sim.apply({ type: 'StartWave' });
        sim.step();
      }
      return `${sim.waveIndex}:${sim.hash()}`;
    };
    expect(end(b)).toBe(end(a));
  });

  test('a bot plays the whole stage twice from one seed and from a mid-stage save, to the same end', () => {
    const play = (resumeAt: number | null): string => {
      let sim = new Sim({ ...makeConfig('paradox', 'easy', 4), autoStart: false }, { world: paradox, recordEvents: false });
      let bot = competentBot(4), resumed = false;
      for (let guard = 0; sim.phase !== 'victory' && sim.phase !== 'defeat' && guard < 40 * 3600 * 2; guard++) {
        if (!resumed && resumeAt !== null && sim.phase === 'between' && sim.waveIndex === resumeAt) {
          sim = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())) as typeof sim.lastSnapshot, { world: paradox, recordEvents: false });
          resumed = true;
        }
        if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
        sim.step();
      }
      void (bot = competentBot(4));
      return `${sim.phase}:${sim.lives}:${sim.stats.kills}:${sim.stats.bossKills}`;
    };
    const whole = play(null);
    expect(whole.startsWith('victory')).toBe(true);
    expect(play(null)).toBe(whole);
    // The bot draws on its own random stream as it goes, so a resumed game is compared on its outcome.
    expect(play(5).startsWith('victory')).toBe(true);
    // Both bosses fell, the second of them twice.
    expect(whole.endsWith(':2')).toBe(true);
  });
});

describe('The Doorman: the pocket door', () => {
  const a = paradox.miniBoss.abilities[0]!;

  test('at 70% and 40% health he opens a door of his own and steps out five tiles on', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 10);
    e.baseSpeed = 0;
    sim.drainEvents();
    e.hp = e.maxHp * 0.69;
    run(sim, 0.1);
    expect(sim.drainEvents().some((v) => v.type === 'bossTelegraph' && v.s === 'pocketDoor')).toBe(true);
    expect(e.dist).toBe(10);
    run(sim, a.telegraph + 0.05);
    expect(e.dist).toBe(10 + a.params.tiles!);
    const ev = fx(sim.drainEvents(), 'pocketDoor');
    expect(ev).toHaveLength(1);
    expect([ev[0]!.x, ev[0]!.z, ev[0]!.x2, ev[0]!.z2]).toEqual([route.points[10]!.x, route.points[10]!.z, route.points[15]!.x, route.points[15]!.z]);
    // Not again until the next threshold.
    run(sim, 5);
    expect(e.dist).toBe(15);
    e.hp = e.maxHp * 0.39;
    run(sim, a.telegraph + 0.2);
    expect(e.dist).toBe(20);
    run(sim, 5);
    expect(e.dist).toBe(20);
  });

  test('a stun while it is opening shuts it, a rewind brings him back through, and it never opens onto Her', () => {
    const sim = stage(), e = arrive(sim, 'miniBoss', 10);
    e.baseSpeed = 0;
    e.hp = e.maxHp * 0.69;
    run(sim, 0.5);
    sim.drainEvents();
    sim.stun(e, 0.2, true);
    expect(sim.drainEvents().some((v) => v.type === 'bossAbility' && v.s === 'cancel:pocketDoor')).toBe(true);
    run(sim, 3);
    expect(e.dist).toBe(10);
    // The second door opens; the Hourglass undoes it.
    e.hp = e.maxHp * 0.39;
    run(sim, a.telegraph + 0.1);
    expect(e.dist).toBe(15);
    sim.rewindTo(e, 3);
    expect(e.dist).toBe(10);
    // Close to Her the door opens short of her by `keep` tiles, or not at all.
    const near = stage(), n = arrive(near, 'miniBoss', route.length - 6);
    n.baseSpeed = 0;
    n.hp = n.maxHp * 0.69;
    run(near, a.telegraph + 0.2);
    expect(n.dist).toBe(route.length - a.params.keep!);
    n.hp = n.maxHp * 0.39;
    run(near, a.telegraph + 0.2);
    expect(n.dist).toBe(route.length - a.params.keep!);
    expect(near.lives).toBe(near.maxLives);
  });
});

describe('The Vanishing Point', () => {
  const split = paradox.boss.abilities[0]!, flip = paradox.boss.abilities[1]!;

  test('two places: at half health it is two, each with a share of what was left, and neither divides again', () => {
    const sim = stage(), e = arrive(sim, 'boss', 20);
    e.baseSpeed = 0;
    const bounty = e.bounty;
    e.hp = e.maxHp * 0.5;
    sim.drainEvents();
    run(sim, split.telegraph + 0.1);
    const bodies = sim.enemies.filter((b) => b.kind === 'boss');
    expect(bodies).toHaveLength(2);
    const twin = bodies.find((b) => b !== e)!;
    for (const b of bodies) expect(b.hp).toBeCloseTo(e.maxHp * 0.5 * split.params.share!, 6);
    expect(twin.dist).toBeCloseTo(20 - split.params.gap!, 6);
    expect(twin.maxHp).toBe(e.maxHp);
    expect(e.bounty + twin.bounty).toBe(bounty);
    expect(fx(sim.drainEvents(), 'twoPlaces')).toHaveLength(1);
    // Neither splits again, however low it gets, and the second body never casts.
    twin.baseSpeed = 0;
    for (const b of bodies) b.hp = 10;
    sim.drainEvents();
    run(sim, 30);
    expect(sim.enemies.filter((b) => b.kind === 'boss')).toHaveLength(2);
    const told = sim.drainEvents().filter((v) => v.type === 'bossTelegraph');
    expect(told.length).toBeGreaterThan(0);
    expect(told.every((v) => v.id === e.id && v.s === 'upsideDown')).toBe(true);
    // The boss bar follows whichever is left, and the stage is won when both are gone.
    sim.kill(e, null);
    run(sim, 0.1);
    expect(sim.bossId).toBe(twin.id);
    sim.kill(twin, null);
    run(sim, 0.1);
    expect(sim.stats.bossKills).toBe(2);
    expect(sim.enemies).toHaveLength(0);
  });

  test('up is down: towers on high ground see half as far for four seconds, and the rest are left alone', () => {
    const sim = stage();
    const highTile = map.tiles.find((t) => t.type === 'HIGH' && sim.canPlace('archer', t.x, t.z))!;
    const lowTile = map.tiles.find((t) => t.type === 'BUILD' && sim.canPlace('archer', t.x, t.z))!;
    const high = build(sim, 'archer', highTile.x, highTile.z), low = build(sim, 'archer', lowTile.x, lowTile.z);
    const [h0, l0] = [sim.towerRange(high), sim.towerRange(low)];
    expect(h0).toBeCloseTo(l0 * 1.15, 6);
    const e = arrive(sim, 'boss', 5);
    e.baseSpeed = 0;
    sim.drainEvents();
    // Nothing happens for 13 s from the moment it appeared; then two seconds of warning; then the flip.
    let ticks = 0;
    while (!sim.drainEvents().some((v) => v.type === 'bossTelegraph' && v.s === 'upsideDown') && ticks++ < 60 * 20) sim.step();
    expect(sim.towerRange(high)).toBe(h0);
    run(sim, flip.telegraph + 0.05);
    expect(sim.towerRange(high)).toBeCloseTo(h0 * flip.params.rangeMul!, 6);
    expect(sim.towerRange(low)).toBe(l0);
    expect(fx(sim.drainEvents(), 'upsideDown')).toHaveLength(1);
    run(sim, flip.params.duration!);
    expect(sim.towerRange(high)).toBe(h0);
  });
});

describe('the campaign and the Training Ground are untouched', () => {
  // Recorded on v1.1.0, before any of this existed (`bun tools/sim/pin.ts`): a fixed, bot-free playthrough of
  // every stage, fingerprinted at the hundred-second mark and at the end.
  const PINS = {
    greece: '7a53a8c9:c36cbacb:11322',
    egypt: '3784fb9f:0c74cb90:25998',
    aztec: '1a597ab5:38841691:26937',
    norse: 'c387629c:c825e853:30000',
    china: '0fe175d5:ea31384d:30000',
    japan: '7ae7f5b5:779d1a8d:30000',
    kanagawa: '17bbaaef:2db141f7:30000',
    training: '6aa15c89:02d914ab:9000',
  } as const;

  test.each(Object.entries(PINS))('%s plays exactly as it did', (id, pin) => {
    expect(pinnedRun(id as keyof typeof PINS, 5, id === 'training' ? 9000 : 30000)).toBe(pin);
  });

  test('the stair itself is deterministic, and the bots can win it', () => {
    expect(pinnedRun('paradox', 5)).toBe(pinnedRun('paradox', 5));
    expect(pinnedRun('paradox', 5)).not.toBe(pinnedRun('paradox', 6));
    const r = runStage(makeConfig('paradox', 'easy', 2), competentBot(2));
    expect([r.won, r.timedOut]).toEqual([true, false]);
    expect(r.minutes).toBeGreaterThan(7);
    expect(r.minutes).toBeLessThan(14);
  });
});
