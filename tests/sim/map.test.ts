import { describe, expect, test } from 'vitest';
import type { MapDef } from '../../src/data/types';
import { WORLD_LIST, world } from '../../src/data/worlds';
import { GREECE_PROPS } from '../../src/data/worlds/greece';
import { BRIDGE_CLEARANCE, GameMap, mapStats, wideRoad } from '../../src/sim/map';
import { build, run, sandbox, spawn } from './helpers';

// A small island for the engine tests. The road enters at the left on the low ground (level 2), turns up
// column 9, climbs two tall steps to the high ground (level 6), runs back west along row 2 and south down
// column 5, where a three-tile deck carries it over its own first pass at (5, 6), and on to Her.
//
//   x: 0123456789012
const TERRAIN = [
  '             ',
  ' sssssssssss ',
  ' ....PPPPP.. ', //  2  high leg, heading west
  ' ....P...P.. ',
  ' ....P...P.. ', //  4  (5, 4) is the north end of the bridge
  ' ....~...P.. ', //  5  water under the deck; column 9 climbs
  ' EPPPPPPPP.. ', //  6  first pass
  ' ........... ', //  7  (5, 7) is build ground under the deck
  ' ....P...... ', //  8  (5, 8) is the south end of the bridge
  ' ....PPPM... ',
  ' sssssssssss ',
  '             ',
];
const ELEVATION = [
  '             ',
  ' 66666666666 ',
  ' 66666666666 ',
  ' 66666666666 ',
  ' 66666666466 ', //  (9, 4) is a landing half-way up the tall stair
  ' 22220222222 ',
  ' 22222222222 ',
  ' 22222222222 ',
  ' 22226222222 ', //  (5, 8) is a pier head at the height of the far bank
  ' 22226668222 ',
  ' 22222222222 ',
  '             ',
];
const ROUTE: [number, number][] = [[1, 6], [9, 6], [9, 2], [5, 2], [5, 9], [8, 9]];
const def = (over: Partial<MapDef> = {}): MapDef => ({
  terrain: TERRAIN,
  elevation: ELEVATION,
  routes: { main: ROUTE },
  airRoutes: { main: [[1, 6], [8, 9]] },
  bridges: [{ from: [5, 4], to: [5, 8] }],
  scenery: [],
  shiftSite: { x: 0, z: 0, kind: 'none', note: '' },
  ...over,
});
const swap = (rows: string[], x: number, z: number, ch: string): string[] =>
  rows.map((r, i) => (i === z ? r.slice(0, x) + ch + r.slice(x + 1) : r));

describe('bridges', () => {
  const map = new GameMap(def());
  const r = map.routes[0]!;

  test('the deck carries the route over tiles that keep their own ground', () => {
    expect(map.bridges).toHaveLength(1);
    expect(map.bridges[0]!.tiles.map((t) => [t.x, t.z, t.y])).toEqual([[5, 5, 3], [5, 6, 3], [5, 7, 3]]);
    expect(map.tile(5, 5)!.type).toBe('WATER');
    expect(map.tile(5, 6)!.type).toBe('PATH');
    expect(map.tile(5, 7)!.type).toBe('BUILD');
    expect(map.deckY(5, 6)).toBe(3);
    expect(map.deckY(4, 6)).toBeNaN();
    expect(map.bridgeOver(5, 7)).toBe(map.bridges[0]);
    // Every step is one tile long, bridge or not, so distance along the route is still a tile count.
    expect(r.length).toBe(8 + 4 + 4 + 7 + 3);
    expect(r.edges.every((e) => e.length === 1)).toBe(true);
    expect(r.deck.filter(Boolean)).toHaveLength(3);
  });

  test('the same tile is passed twice, once beneath and once above, at different distances', () => {
    const under = map.posAt(0, 4, { x: 0, y: 0, z: 0 });
    const over = map.posAt(0, 20, { x: 0, y: 0, z: 0 });
    expect([under.x, under.z, over.x, over.z]).toEqual([5, 6, 5, 6]);
    expect(under.y).toBe(1);
    expect(over.y).toBe(3);
    expect(over.y - under.y).toBeGreaterThanOrEqual(BRIDGE_CLEARANCE.path);
    expect(map.onDeck(0, 4)).toBe(false);
    expect(map.onDeck(0, 20)).toBe(true);
    expect(map.onDeck(0, 18)).toBe(false);
  });

  test('nothing is built under a deck, and the rest of the build ground is untouched', () => {
    expect(map.buildable(5, 7, 1)).toBe(false);
    expect(map.buildable(4, 7, 1)).toBe(true);
    expect(map.buildable(4, 7, 2)).toBe(false); // (5, 7) and (5, 8) are in the footprint
    expect(map.buildable(2, 7, 2)).toBe(true);
    expect(map.buildable(2, 7, 1)).toBe(true);
    expect(mapStats(map).build).toBe(map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').length - 1);
  });

  test('validation: ends, alignment, length, clearance and what a deck may pass over', () => {
    const bad = (over: Partial<MapDef>): (() => GameMap) => () => new GameMap(def(over));
    expect(bad({ bridges: [{ from: [5, 4], to: [6, 8] }] })).toThrow(/path tiles/);
    expect(bad({ bridges: [{ from: [5, 4], to: [9, 3] }] })).toThrow(/axis-aligned/);
    expect(bad({ bridges: [{ from: [5, 3], to: [5, 4] }] })).toThrow(/no deck/);
    expect(bad({ bridges: [{ from: [5, 2], to: [5, 9] }] })).toThrow(/longer than/);
    // A deck one unit over the road is too low for a Brute to pass beneath.
    expect(bad({ elevation: swap(swap(ELEVATION, 5, 8, '4'), 5, 4, '4') })).toThrow(/above PATH tile 5,6/);
    expect(bad({ bridges: [{ from: [5, 4], to: [5, 8] }, { from: [5, 8], to: [5, 4] }] })).toThrow(/shares tile/);
    // Without the bridge the same corners are simply an invalid route: (5, 5) is water.
    expect(bad({ bridges: [] })).toThrow(/non-path tile 5,5/);
    // A route may not step off a deck part-way across.
    expect(bad({ routes: { main: [[1, 6], [9, 6], [9, 2], [5, 2], [5, 6], [8, 6], [8, 9]] } })).toThrow(/part-way/);
  });

  test('a sloping deck rises evenly between ends of different height', () => {
    const m = new GameMap(def({ elevation: swap(ELEVATION, 5, 8, '8') }));
    expect(m.bridges[0]!.tiles.map((t) => t.y)).toEqual([3.25, 3.5, 3.75]);
    expect(m.posAt(0, 20.5, { x: 0, y: 0, z: 0 }).y).toBeCloseTo(3.625);
  });
});

describe('tall steps', () => {
  const map = new GameMap(def());
  const y = (d: number): number => map.posAt(0, d, { x: 0, y: 0, z: 0 }).y;

  test('a climb happens on the lower tile, so nobody wades through the upper one', () => {
    // (9, 5) at level 2 → (9, 4) at level 4: a full unit in one step, between distances 9 and 10.
    expect([y(9), y(9.25), y(9.5), y(9.75), y(10)]).toEqual([1, 1.5, 2, 2, 2]);
    // (9, 4) at level 4 → (9, 3) at level 6.
    expect([y(10), y(10.5), y(11)]).toEqual([2, 3, 3]);
  });

  test('a descent happens on the lower tile too', () => {
    const down = new GameMap(def({ elevation: swap(ELEVATION, 6, 9, '4') }));
    const yd = (d: number): number => down.posAt(0, d, { x: 0, y: 0, z: 0 }).y;
    // (5, 9) level 6 → (6, 9) level 4: flat across the upper tile's half, then down.
    expect([yd(23), yd(23.5), yd(23.75), yd(24)]).toEqual([3, 3, 2.5, 2]);
  });

  test('relief is measured over land, in world units', () => {
    expect(mapStats(map).relief).toBe(3);
    expect(map.monument.y).toBe(4);
  });
});

describe('loops and level crossings', () => {
  // The same island with the bridge taken out: the road comes back down to the low ground first and
  // crosses its own first pass on the level, like the old Norse map.
  const terrain = swap(swap(swap(TERRAIN, 5, 5, 'P'), 5, 7, 'P'), 5, 3, 'P');
  const flat = ELEVATION.map((r) => r.replace(/[0-9]/g, '2')).map((r, z) => (z === 9 ? r.slice(0, 8) + '3' + r.slice(9) : r));
  const map = new GameMap(def({ terrain, elevation: flat, bridges: undefined }));

  test('a route may visit a tile twice without a bridge', () => {
    const r = map.routes[0]!;
    const visits = r.points.filter((p) => p.x === 5 && p.z === 6);
    expect(visits).toHaveLength(2);
    expect(r.length).toBe(26);
    expect(map.bridges).toHaveLength(0);
    expect(r.deck.some(Boolean)).toBe(false);
  });

  test('nearestDist is 2D and the later pass wins where the route crosses itself', () => {
    expect(map.nearestDist(0, 5, 6, 0.8)).toBe(20);
    expect(map.nearestDist(0, 3, 6, 0.8)).toBe(2);
    expect(map.nearestDist(0, 3, 4, 0.8)).toBe(-1);
  });

  test('a crossing is the one place where road tiles may form a block; a plaza is not allowed', () => {
    expect(wideRoad(map)).toEqual([]);
    const plaza = new GameMap(def({ terrain: swap(terrain, 6, 3, 'P'), elevation: flat, bridges: undefined }));
    expect(wideRoad(plaza)).toEqual([[5, 2]]);
  });
});

describe('gameplay over and under a bridge', () => {
  test('ranges are 2D: one Archer hits a soldier on the deck and one beneath it', () => {
    const sim = sandbox('greece');
    const r = sim.map.routes[0]!;
    const cross = r.points.map((p, i) => (p.x === 13 && p.z === 6 ? i : -1)).filter((i) => i >= 0);
    expect(cross).toHaveLength(2);
    expect(r.deck[cross[0]!]).toBe(false);
    expect(r.deck[cross[1]!]).toBe(true);
    build(sim, 'archer', 12, 7, 4);
    const under = spawn(sim, 'soldier', cross[0]!), over = spawn(sim, 'soldier', cross[1]!);
    for (const e of [under, over]) { e.hp = e.maxHp = 1e6; e.baseSpeed = 0; }
    expect([under.x, under.z, under.y, over.x, over.z, over.y]).toEqual([13, 6, 1.5, 13, 6, 3]);
    run(sim, 3);
    // "First" picks whoever is further along the route, which is the one on the deck.
    expect(over.maxHp - over.hp).toBeGreaterThan(0);
    sim.kill(over, null);
    run(sim, 3);
    expect(under.maxHp - under.hp).toBeGreaterThan(0);
  });

  test('knockback and rewind move along the route, back across the deck and round the corner', () => {
    const sim = sandbox('greece');
    const e = spawn(sim, 'soldier', 36);
    expect(sim.map.onDeck(e.route, e.dist)).toBe(true);
    sim.knockback(e, 5, false, true);
    expect(e.dist).toBe(31);
    expect([e.x, e.z, e.y]).toEqual([17, 5, 3]);
    expect(sim.map.onDeck(e.route, e.dist)).toBe(false);
  });

  test('towers cannot be placed under the Greek bridges, and the sunken court inside the loop is a real spot', () => {
    const sim = sandbox('greece');
    expect(sim.canPlace('archer', 14, 6)).toBe(false);
    expect(sim.canPlace('archer', 16, 6)).toBe(false);
    expect(sim.canPlace('archer', 5, 12)).toBe(false);
    expect(sim.canPlace('archer', 14, 3)).toBe(true);
    expect(sim.canPlace('catapult', 14, 3)).toBe(true);
    const court = build(sim, 'archer', 14, 3);
    expect(court.high).toBe(false);
    expect(build(sim, 'archer', 8, 3).high).toBe(true);
  });
});

describe('every world', () => {
  // Maps still waiting for their rework (DECISIONS 16) whose road widens into a plaza. Remove a world from
  // this list when its map is redone; the list must end up empty.
  const WIDE_ROAD_PENDING: string[] = [];
  test.each(WORLD_LIST.map((w) => [w.id, w] as const))('%s: a valid map whose road is one tile wide', (_id, w) => {
    const map = new GameMap(w.map);
    const s = mapStats(map);
    expect(s.relief).toBeLessThanOrEqual(4);
    if (!WIDE_ROAD_PENDING.includes(w.id)) expect(wideRoad(map)).toEqual([]);
    for (const b of map.bridges) expect(b.tiles.length).toBeLessThanOrEqual(5);
  });
});

describe('Greece, the exemplar (.claude/rules/worlds-and-maps.md)', () => {
  const w = world('greece');
  const map = new GameMap(w.map);
  const s = mapStats(map);

  test('length, build ground and relief stay near the flat map it replaced (54 tiles, 159 build tiles)', () => {
    expect(s.routes.pier).toBe(51);
    expect(s.build).toBeGreaterThanOrEqual(159 * 0.93);
    expect(s.build).toBeLessThanOrEqual(159 * 1.07);
    expect(s.high).toBeGreaterThanOrEqual(8);
    expect(s.relief).toBe(3);
    expect(s.bridges).toBe(2);
    expect(map.monument.y).toBe(Math.max(...map.tiles.map((t) => t.y)));
  });

  test('the road climbs all the way: it never steps down, and never by more than half a unit at once', () => {
    const r = map.routes[0]!;
    for (let i = 1; i < r.points.length; i++) {
      const d = r.points[i]!.y - r.points[i - 1]!.y;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(0.5);
    }
  });

  test('strong and weak spots: the sunken court sees three times the road a quay corner does', () => {
    const r = map.routes[0]!;
    const reach = (x: number, z: number): number => r.points.filter((p) => Math.hypot(p.x - x, p.z - z) <= 3.5).length;
    expect(map.buildable(14, 3, 1) && map.buildable(2, 11, 1)).toBe(true);
    expect(reach(14, 3)).toBeGreaterThanOrEqual(reach(2, 11) * 3);
    // The perch inside the hairpin is HIGH ground over both of its legs, and so is the shelf inside the first bend.
    expect(map.tile(8, 3)!.type).toBe('HIGH');
    expect(map.tile(9, 9)!.type).toBe('HIGH');
    expect(reach(9, 9)).toBeGreaterThanOrEqual(8);
  });

  test('calm and readable: three terraces and Her mound, two bridges, no straight longer than seven tiles', () => {
    // Ground levels off the road (the road adds single stair tiles between them).
    const levels = new Set(map.tiles.filter((t) => ['BUILD', 'HIGH', 'SCENERY', 'BLOCKED'].includes(t.type)).map((t) => t.y));
    expect([...levels].sort()).toEqual([0.5, 1.5, 3, 3.5]);
    expect(map.bridges.length).toBeLessThanOrEqual(2);
    const p = map.routes[0]!.points;
    let run = 1;
    for (let i = 2; i < p.length; i++) {
      run = p[i]!.x - p[i - 1]!.x === p[i - 1]!.x - p[i - 2]!.x && p[i]!.z - p[i - 1]!.z === p[i - 1]!.z - p[i - 2]!.z ? run + 1 : 1;
      expect(run).toBeLessThanOrEqual(7);
    }
  });

  test('props and eggs keep off build ground and off the road, and some stand inside the island', () => {
    const all = [...w.map.scenery.filter((i) => i.type !== 'props'), ...GREECE_PROPS];
    let interior = 0;
    for (const it of all) {
      const t = map.tile(Math.round(it.x), Math.round(it.z));
      expect(['SCENERY', 'BLOCKED', 'WATER'], `${it.type} at ${it.x},${it.z}`).toContain(t?.type);
      if (it.x > 4 && it.x < 18 && it.z > 1.5 && it.z < 12) interior++;
    }
    expect(interior).toBeGreaterThanOrEqual(8);
    for (const egg of w.eggs)
      for (const spot of egg.spots) {
        const t = map.tile(Math.round(spot.x), Math.round(spot.z));
        expect(['SCENERY', 'BLOCKED', 'WATER']).toContain(t?.type);
        expect(spot.y).toBeGreaterThanOrEqual(t!.y);
      }
  });
});
