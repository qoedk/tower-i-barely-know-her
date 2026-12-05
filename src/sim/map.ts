import { AFLOAT } from '../data/mapUtil';
import type { MapDef } from '../data/types';

export type TileType = 'PATH' | 'BUILD' | 'HIGH' | 'WATER' | 'BLOCKED' | 'SCENERY' | 'ENTRANCE' | 'MONUMENT' | 'VOID';
const LEGEND: Record<string, TileType> = {
  P: 'PATH', '.': 'BUILD', H: 'HIGH', '~': 'WATER', '#': 'BLOCKED', s: 'SCENERY', E: 'ENTRANCE', M: 'MONUMENT', ' ': 'VOID',
};

export interface Tile { x: number; z: number; type: TileType; /** Height in world units (half-steps × 0.5). */ y: number; tide: boolean }

/** One waypoint of the path graph: a tile centre with its elevation. */
export interface Waypoint { x: number; y: number; z: number }
/** A directed edge between consecutive waypoints. `enabled` exists for the §23 backlog; v1 never clears it. */
export interface Edge { from: number; to: number; length: number; enabled: boolean }

export interface Route {
  name: string;
  air: boolean;
  points: Waypoint[];
  /** Per point: true where the route is on a bridge deck rather than on the tile's own ground. */
  deck: boolean[];
  edges: Edge[];
  /** Per point: index into `GameMap.portals` of the jump taken on leaving it, or -1 (always -1 on a map without portals). */
  portal: number[];
  /** Cumulative 2D length at each point. */
  cum: number[];
  length: number;
}

export interface Pos { x: number; y: number; z: number }

/** A bridge with its geometry resolved: the two end tiles and every deck tile between them, in order. */
export interface Bridge {
  index: number;
  style: string | undefined;
  ax: number; az: number; ay: number;
  bx: number; bz: number; by: number;
  /** Unit step from the `from` end towards the `to` end. */
  dx: number; dz: number;
  /** Deck tiles with the deck height over each. */
  tiles: { x: number; z: number; y: number }[];
}

/** A door or seam with its geometry resolved. `in` and `out` are the walking directions into and out of it. */
export interface Portal {
  index: number;
  kind: 'door' | 'seam';
  mark: string | undefined;
  ax: number; az: number; ay: number;
  bx: number; bz: number; by: number;
  in: { dx: number; dz: number };
  out: { dx: number; dz: number };
}

/** How far past the centre of a door tile a walker goes before it is gone, and how far short of the twin it appears. */
export const DOOR_REACH = 0.42;

/**
 * Least air between a deck and walkable path beneath it (a Brute stands 1.2 tall and carries a health bar),
 * and between a deck and any other ground.
 */
export const BRIDGE_CLEARANCE = { path: 1.5, ground: 0.5 } as const;
/** A span longer than this hides too much from the fixed camera. */
export const BRIDGE_MAX_DECK = 5;

/** Parsed, validated map with route geometry. Immutable during a stage. */
export class GameMap {
  readonly width: number;
  readonly depth: number;
  readonly tiles: Tile[];
  readonly routes: Route[] = [];
  readonly groundRoutes: Route[] = [];
  readonly monument: Tile;
  readonly entrances: Tile[];
  readonly bridges: Bridge[] = [];
  /** Doors and seams (MapDef.portals), in the order they were declared. Empty on every campaign map. */
  readonly portals: Portal[] = [];
  /** Per tile: index into `bridges` of the deck overhead, or -1. */
  private readonly over: Int16Array;
  /** Per tile: 1 where a prop stands in the water (a moored boat, a rock), so nothing can float there. */
  private readonly moored: Uint8Array;

  constructor(readonly def: MapDef) {
    this.depth = def.terrain.length;
    this.width = Math.max(...def.terrain.map((r) => r.length));
    this.tiles = [];
    for (let z = 0; z < this.depth; z++) {
      for (let x = 0; x < this.width; x++) {
        const ch = def.terrain[z]?.[x] ?? ' ';
        const type = LEGEND[ch];
        if (!type) throw new Error(`map: unknown terrain char '${ch}' at ${x},${z}`);
        const e = def.elevation[z]?.[x] ?? ' ';
        const y = type === 'VOID' || e === ' ' ? 0 : Number(e) * 0.5;
        if (Number.isNaN(y)) throw new Error(`map: bad elevation '${e}' at ${x},${z}`);
        this.tiles.push({ x, z, type, y, tide: def.tide?.[z]?.[x] === 't' });
      }
    }
    const mon = this.tiles.find((t) => t.type === 'MONUMENT');
    if (!mon) throw new Error('map: no monument');
    this.monument = mon;
    this.entrances = this.tiles.filter((t) => t.type === 'ENTRANCE');
    this.over = new Int16Array(this.tiles.length).fill(-1);
    this.moored = new Uint8Array(this.tiles.length);
    for (const it of def.scenery) {
      if ((AFLOAT.soft as readonly string[]).includes(it.type)) continue;
      const ax = Math.round(it.x), az = Math.round(it.z), reach = (AFLOAT.reach[it.type] ?? 0) * (it.scale ?? 1);
      for (const t of this.tiles)
        if (t.type === 'WATER' && ((t.x === ax && t.z === az) || Math.hypot(t.x - it.x, t.z - it.z) <= reach)) this.moored[t.z * this.width + t.x] = 1;
    }
    for (const [x, z] of def.reefs ?? []) if (this.tile(x, z)?.type === 'WATER') this.moored[z * this.width + x] = 1;
    for (const b of def.bridges ?? []) this.addBridge(b.from, b.to, b.style);
    for (const p of def.portals ?? []) this.addPortal(p.from, p.to, p.kind ?? 'door', p.mark);
    for (const [name, corners] of Object.entries(def.routes)) {
      const r = this.buildGroundRoute(name, corners);
      this.routes.push(r);
      this.groundRoutes.push(r);
    }
    for (const [name, pts] of Object.entries(def.airRoutes)) this.routes.push(this.buildAirRoute(name, pts));
  }

  tile(x: number, z: number): Tile | undefined {
    if (x < 0 || z < 0 || x >= this.width || z >= this.depth) return undefined;
    return this.tiles[z * this.width + x];
  }

  /** Index into `routes` of the ground route with this name (or the first route). */
  routeIndex(name: string | undefined, air: boolean): number {
    const want = air ? `air:${name ?? this.groundRoutes[0]!.name}` : (name ?? this.groundRoutes[0]!.name);
    const i = this.routes.findIndex((r) => r.name === want);
    if (i >= 0) return i;
    const fallback = this.routes.findIndex((r) => r.air === air);
    return fallback >= 0 ? fallback : 0;
  }

  private addBridge(from: [number, number], to: [number, number], style: string | undefined): void {
    const [ax, az] = from, [bx, bz] = to;
    const a = this.tile(ax, az), b = this.tile(bx, bz);
    const at = `bridge ${ax},${az} to ${bx},${bz}`;
    if (!a || !b || !isRoad(a) || !isRoad(b)) throw new Error(`map: ${at} must start and end on path tiles`);
    if ((ax !== bx && az !== bz) || (ax === bx && az === bz)) throw new Error(`map: ${at} is not axis-aligned`);
    const n = Math.abs(bx - ax) + Math.abs(bz - az) - 1;
    if (n < 1) throw new Error(`map: ${at} has no deck (its ends are neighbours)`);
    if (n > BRIDGE_MAX_DECK) throw new Error(`map: ${at} is longer than ${BRIDGE_MAX_DECK} deck tiles`);
    const bridge: Bridge = {
      index: this.bridges.length, style, ax, az, ay: a.y, bx, bz, by: b.y,
      dx: Math.sign(bx - ax), dz: Math.sign(bz - az), tiles: [],
    };
    for (let s = 1; s <= n; s++) {
      const x = ax + bridge.dx * s, z = az + bridge.dz * s;
      const y = a.y + ((b.y - a.y) * s) / (n + 1);
      const t = this.tile(x, z)!;
      if (t.type === 'MONUMENT' || t.type === 'ENTRANCE') throw new Error(`map: ${at} passes over the ${t.type.toLowerCase()}`);
      if (this.over[z * this.width + x] !== -1) throw new Error(`map: ${at} shares tile ${x},${z} with another bridge`);
      const need = t.type === 'VOID' ? -Infinity : t.type === 'PATH' ? BRIDGE_CLEARANCE.path : BRIDGE_CLEARANCE.ground;
      if (y - t.y < need) throw new Error(`map: ${at} is only ${y - t.y} above ${t.type} tile ${x},${z} (needs ${need})`);
      this.over[z * this.width + x] = bridge.index;
      bridge.tiles.push({ x, z, y });
    }
    this.bridges.push(bridge);
  }

  private addPortal(from: [number, number], to: [number, number], kind: 'door' | 'seam', mark: string | undefined): void {
    const [ax, az] = from, [bx, bz] = to;
    const a = this.tile(ax, az), b = this.tile(bx, bz);
    const at = `${kind} ${ax},${az} to ${bx},${bz}`;
    if (!a || !b || a.type !== 'PATH' || b.type !== 'PATH') throw new Error(`map: ${at} must start and end on path tiles`);
    if (a === b) throw new Error(`map: ${at} leads to itself`);
    if (this.bridgeOver(ax, az) || this.bridgeOver(bx, bz)) throw new Error(`map: ${at} stands under a bridge deck`);
    if (kind === 'seam') {
      // The far end must be drawn one tile from the near end: on the camera's diagonal (1, 1, 1) below or above
      // it, plus a single step on the plan. Anything else would show as a jump.
      const d = b.y - a.y, sx = bx - ax - d, sz = bz - az - d;
      if (Math.abs(sx) + Math.abs(sz) !== 1) throw new Error(`map: ${at} is not one step apart on screen`);
    }
    this.portals.push({ index: this.portals.length, kind, mark, ax, az, ay: a.y, bx, bz, by: b.y, in: { dx: 0, dz: 0 }, out: { dx: 0, dz: 0 } });
  }

  /** The door (not seam) with an end on this tile, if any: `end` is 'from' where walkers go in, 'to' where they come out. */
  doorAt(x: number, z: number): { portal: Portal; end: 'from' | 'to' } | undefined {
    for (const p of this.portals) {
      if (p.kind !== 'door') continue;
      if (p.ax === x && p.az === z) return { portal: p, end: 'from' };
      if (p.bx === x && p.bz === z) return { portal: p, end: 'to' };
    }
    return undefined;
  }

  /**
   * How much of a walker shows at this distance along a route: 1 everywhere except on a door step, where it
   * shrinks to nothing at the half-way point (in at one door) and grows back (out of the twin).
   */
  doorScale(routeIndex: number, dist: number): number {
    const r = this.routes[routeIndex]!;
    if (r.air || !this.portals.length || dist < 0 || dist >= r.length) return 1;
    const i = Math.floor(dist), p = r.portal[i]!;
    if (p < 0 || this.portals[p]!.kind !== 'door') return 1;
    return Math.abs(2 * (dist - i) - 1);
  }

  /** The bridge whose deck passes over a tile, if any. */
  bridgeOver(x: number, z: number): Bridge | undefined {
    if (x < 0 || z < 0 || x >= this.width || z >= this.depth) return undefined;
    const i = this.over[z * this.width + x]!;
    return i < 0 ? undefined : this.bridges[i];
  }

  /** Height of the deck over a tile, or NaN where there is none. */
  deckY(x: number, z: number): number {
    const b = this.bridgeOver(x, z);
    if (!b) return NaN;
    return b.tiles[Math.abs(x - b.ax) + Math.abs(z - b.az) - 1]!.y;
  }

  /** True while an enemy at this distance along a route is on a bridge deck. */
  onDeck(routeIndex: number, dist: number): boolean {
    const r = this.routes[routeIndex]!;
    if (r.air) return false;
    return r.deck[Math.max(0, Math.min(r.points.length - 1, Math.round(dist)))]!;
  }

  private buildGroundRoute(name: string, corners: [number, number][]): Route {
    // Unit steps first, so that bridges can be recognised along the way.
    const cells: [number, number][] = [corners[0]!];
    /** Index of the cell a jump leaves from, to the portal taken. */
    const jumps = new Map<number, number>();
    for (let i = 1; i < corners.length; i++) {
      const [cx, cz] = corners[i]!;
      const [px, pz] = corners[i - 1]!;
      const jump = this.portals.find((p) => p.ax === px && p.az === pz && p.bx === cx && p.bz === cz);
      if (jump) {
        jumps.set(cells.length - 1, jump.index);
        cells.push([cx, cz]);
        continue;
      }
      if (px !== cx && pz !== cz) throw new Error(`map: route ${name} segment ${i} is not axis-aligned`);
      const steps = Math.abs(cx - px) + Math.abs(cz - pz);
      const dx = Math.sign(cx - px);
      const dz = Math.sign(cz - pz);
      for (let s = 1; s <= steps; s++) cells.push([px + dx * s, pz + dz * s]);
    }
    const points: Waypoint[] = [];
    const deck: boolean[] = [];
    for (let i = 0; i < cells.length; i++) {
      const [x, z] = cells[i]!;
      points.push(this.waypoint(name, x, z));
      deck.push(false);
      const next = cells[i + 1];
      if (!next) break;
      if (jumps.has(i)) continue;
      // Stepping from one end of a bridge towards its other end always takes the bridge. A route may visit
      // a tile any number of times otherwise: loops and level crossings need no declaration.
      const b = this.bridges.find(
        (c) =>
          (c.ax === x && c.az === z && next[0] === x + c.dx && next[1] === z + c.dz) ||
          (c.bx === x && c.bz === z && next[0] === x - c.dx && next[1] === z - c.dz),
      );
      if (!b) continue;
      const forward = b.ax === x && b.az === z;
      const order = forward ? b.tiles : [...b.tiles].reverse();
      for (const t of order) {
        const c = cells[++i];
        if (!c || c[0] !== t.x || c[1] !== t.z) throw new Error(`map: route ${name} leaves the bridge at ${t.x},${t.z} part-way across`);
        points.push({ x: t.x, y: t.y, z: t.z });
        deck.push(true);
      }
    }
    const first = this.tile(points[0]!.x, points[0]!.z)!;
    const last = this.tile(points[points.length - 1]!.x, points[points.length - 1]!.z)!;
    if (first.type !== 'ENTRANCE') throw new Error(`map: route ${name} does not start at an entrance`);
    if (last.type !== 'MONUMENT' || deck[deck.length - 1]) throw new Error(`map: route ${name} does not end at the monument`);
    const portal = points.map((_, i) => jumps.get(i) ?? -1);
    for (const [i, pi] of jumps) {
      const p = this.portals[pi]!, a = points[i]!, b = points[i + 1]!, before = points[i - 1], after = points[i + 2];
      if (deck[i] || deck[i + 1]) throw new Error(`map: route ${name} takes a ${p.kind} from a bridge deck`);
      if (before && portal[i - 1] === -1) p.in = { dx: Math.sign(a.x - before.x), dz: Math.sign(a.z - before.z) };
      if (after && portal[i + 1] === -1) p.out = { dx: Math.sign(after.x - b.x), dz: Math.sign(after.z - b.z) };
    }
    return finishRoute(name, false, points, deck, portal);
  }

  private waypoint(name: string, x: number, z: number): Waypoint {
    const t = this.tile(x, z);
    if (!t || !isRoad(t))
      throw new Error(`map: route ${name} crosses non-path tile ${x},${z}`);
    return { x, y: t.y, z };
  }

  /** Catmull-Rom through the control points, flying a little above the highest ground. */
  private buildAirRoute(name: string, ctrl: [number, number][]): Route {
    const top = Math.max(...this.tiles.map((t) => t.y)) + 1.2;
    const pts: Waypoint[] = [];
    const P = (i: number) => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))]!;
    for (let i = 0; i < ctrl.length - 1; i++) {
      for (let s = 0; s < 8; s++) {
        const t = s / 8;
        const [x0, z0] = P(i - 1), [x1, z1] = P(i), [x2, z2] = P(i + 1), [x3, z3] = P(i + 2);
        const cr = (a: number, b: number, c: number, d: number) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
        pts.push({ x: cr(x0, x1, x2, x3), y: top, z: cr(z0, z1, z2, z3) });
      }
    }
    const [lx, lz] = ctrl[ctrl.length - 1]!;
    pts.push({ x: lx, y: top, z: lz });
    return finishRoute(`air:${name}`, true, pts);
  }

  /** Position at a distance along a route, clamped to its ends. Writes into `out`. */
  posAt(routeIndex: number, dist: number, out: Pos): Pos {
    const r = this.routes[routeIndex]!;
    const d = dist <= 0 ? 0 : dist >= r.length ? r.length : dist;
    // Ground routes have unit-length edges, so the segment index is direct; air routes binary-search.
    let i: number;
    if (!r.air) i = Math.min(r.points.length - 2, Math.floor(d));
    else {
      let lo = 0, hi = r.cum.length - 2;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (r.cum[mid]! <= d) lo = mid;
        else hi = mid - 1;
      }
      i = lo;
    }
    const a = r.points[i]!, b = r.points[i + 1]!;
    const seg = r.cum[i + 1]! - r.cum[i]!;
    const t = seg > 0 ? (d - r.cum[i]!) / seg : 0;
    if (!r.air && r.portal[i]! >= 0) {
      const p = this.portals[r.portal[i]!]!, near = t < 0.5;
      if (p.kind === 'door') {
        // In through one frame, out of the other: a short walk past the centre of each tile, never between them.
        const k = near ? t * 2 * DOOR_REACH : (t - 1) * 2 * DOOR_REACH, dir = near ? p.in : p.out, at = near ? a : b;
        out.x = at.x + dir.dx * k;
        out.z = at.z + dir.dz * k;
        out.y = at.y;
      } else {
        // A seam: the two ends are drawn a tile apart, so the step is walked in a straight line on screen. The
        // first half is measured from the near end, the second from the far end; `s` is the camera's diagonal.
        const s = b.y - a.y, sx = b.x - a.x - s, sz = b.z - a.z - s;
        out.x = near ? a.x + sx * t : b.x - sx * (1 - t);
        out.z = near ? a.z + sz * t : b.z - sz * (1 - t);
        out.y = near ? a.y : b.y;
      }
      return out;
    }
    out.x = a.x + (b.x - a.x) * t;
    out.z = a.z + (b.z - a.z) * t;
    // Height. In the air and on a deck it follows the line. On the ground the whole change of level happens
    // on the lower tile's half of the step, where the stairs are, so nobody wades through the upper tile.
    let k = t;
    if (!r.air && a.y !== b.y && !r.deck[i] && !r.deck[i + 1]) k = b.y > a.y ? Math.min(1, t * 2) : Math.max(0, t * 2 - 1);
    out.y = a.y + (b.y - a.y) * k;
    return out;
  }

  /**
   * Whether a tower with this footprint may stand with its anchor on (x, z). Occupancy is checked by the sim.
   * Nothing is built under a bridge deck: there is too little headroom and the tower would hide the crossing.
   */
  buildable(x: number, z: number, footprint: number): boolean {
    let y: number | undefined;
    for (let dz = 0; dz < footprint; dz++)
      for (let dx = 0; dx < footprint; dx++) {
        const t = this.tile(x + dx, z + dz);
        if (!t || (t.type !== 'BUILD' && t.type !== 'HIGH')) return false;
        if (this.over[t.z * this.width + t.x] !== -1) return false;
        if (y === undefined) y = t.y;
        else if (t.y !== y) return false;
      }
    return true;
  }

  /**
   * Whether a water form with this footprint may float with its anchor on (x, z): open water all the way across,
   * at one level, with no deck overhead and no prop moored in it. Water marked as tide (it comes and goes) carries
   * nothing (decision 39).
   */
  floatable(x: number, z: number, footprint: number): boolean {
    let y: number | undefined;
    for (let dz = 0; dz < footprint; dz++)
      for (let dx = 0; dx < footprint; dx++) {
        const t = this.tile(x + dx, z + dz);
        if (!t || t.type !== 'WATER' || t.tide) return false;
        if (this.over[t.z * this.width + t.x] !== -1 || this.moored[t.z * this.width + t.x]) return false;
        if (y === undefined) y = t.y;
        else if (t.y !== y) return false;
      }
    return true;
  }

  /** Whether a prop standing in the water keeps this tile (see `AFLOAT`). */
  mooredAt(x: number, z: number): boolean {
    return x >= 0 && z >= 0 && x < this.width && z < this.depth && this.moored[z * this.width + x] === 1;
  }

  /** True if any tile orthogonally adjacent to the footprint is water. */
  besideWater(x: number, z: number, footprint: number): boolean {
    for (let dz = -1; dz <= footprint; dz++)
      for (let dx = -1; dx <= footprint; dx++) {
        const edge = dx === -1 || dz === -1 || dx === footprint || dz === footprint;
        if (edge && this.tile(x + dx, z + dz)?.type === 'WATER') return true;
      }
    return false;
  }

  /**
   * Nearest distance-along-route for a world point on a ground route, or -1 if farther than `maxOff`.
   * Measured in 2D like every range; where a route passes a point twice the later pass wins.
   */
  nearestDist(routeIndex: number, x: number, z: number, maxOff: number): number {
    const r = this.routes[routeIndex]!;
    let best = -1, bestD = maxOff * maxOff;
    for (let i = 0; i < r.points.length; i++) {
      const p = r.points[i]!;
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d <= bestD) { bestD = d; best = r.cum[i]!; }
    }
    return best;
  }
}

function isRoad(t: Tile): boolean {
  return t.type === 'PATH' || t.type === 'ENTRANCE' || t.type === 'MONUMENT';
}

/**
 * Where the road is wider than one tile: the top-left corner of every 2×2 block of road tiles. The enemy
 * path is one tile wide along its whole course (.claude/rules/worlds-and-maps.md), so this should be empty. A crossing, where
 * two legs meet in a plus, never forms such a block.
 */
export function wideRoad(map: GameMap): [number, number][] {
  const out: [number, number][] = [];
  const road = (x: number, z: number): boolean => {
    const t = map.tile(x, z);
    return !!t && isRoad(t);
  };
  for (let z = 0; z < map.depth - 1; z++)
    for (let x = 0; x < map.width - 1; x++)
      if (road(x, z) && road(x + 1, z) && road(x, z + 1) && road(x + 1, z + 1)) out.push([x, z]);
  return out;
}

/** What a map amounts to, for the map rules in .claude/rules/worlds-and-maps.md and the map tests. */
export function mapStats(map: GameMap): { routes: Record<string, number>; build: number; high: number; relief: number; bridges: number } {
  const land = map.tiles.filter((t) => t.type !== 'VOID' && t.type !== 'WATER');
  const routes: Record<string, number> = {};
  for (const r of map.groundRoutes) routes[r.name] = r.length;
  return {
    routes,
    build: map.tiles.filter((t) => map.buildable(t.x, t.z, 1)).length,
    high: map.tiles.filter((t) => t.type === 'HIGH').length,
    relief: Math.max(...land.map((t) => t.y)) - Math.min(...land.map((t) => t.y)),
    bridges: map.bridges.length,
  };
}

function finishRoute(
  name: string, air: boolean, points: Waypoint[], deck: boolean[] = points.map(() => false), portal: number[] = points.map(() => -1),
): Route {
  const cum = [0];
  const edges: Edge[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    // A door or seam is one step long wherever it leads, so every ground edge is a unit.
    const length = portal[i - 1]! >= 0 ? 1 : Math.hypot(b.x - a.x, b.z - a.z);
    edges.push({ from: i - 1, to: i, length, enabled: true });
    cum.push(cum[i - 1]! + length);
  }
  return { name, air, points, deck, edges, portal, cum, length: cum[cum.length - 1]! };
}

