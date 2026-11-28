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
  edges: Edge[];
  /** Cumulative 2D length at each point. */
  cum: number[];
  length: number;
}

export interface Pos { x: number; y: number; z: number }

/** Parsed, validated map with route geometry. Immutable during a stage. */
export class GameMap {
  readonly width: number;
  readonly depth: number;
  readonly tiles: Tile[];
  readonly routes: Route[] = [];
  readonly groundRoutes: Route[] = [];
  readonly monument: Tile;
  readonly entrances: Tile[];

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

  private buildGroundRoute(name: string, corners: [number, number][]): Route {
    const points: Waypoint[] = [];
    for (let i = 0; i < corners.length; i++) {
      const [cx, cz] = corners[i]!;
      if (i === 0) {
        points.push(this.waypoint(name, cx, cz));
        continue;
      }
      const [px, pz] = corners[i - 1]!;
      if (px !== cx && pz !== cz) throw new Error(`map: route ${name} segment ${i} is not axis-aligned`);
      const steps = Math.abs(cx - px) + Math.abs(cz - pz);
      const dx = Math.sign(cx - px);
      const dz = Math.sign(cz - pz);
      for (let s = 1; s <= steps; s++) points.push(this.waypoint(name, px + dx * s, pz + dz * s));
    }
    const first = this.tile(points[0]!.x, points[0]!.z)!;
    const last = this.tile(points[points.length - 1]!.x, points[points.length - 1]!.z)!;
    if (first.type !== 'ENTRANCE') throw new Error(`map: route ${name} does not start at an entrance`);
    if (last.type !== 'MONUMENT') throw new Error(`map: route ${name} does not end at the monument`);
    return finishRoute(name, false, points);
  }

  private waypoint(name: string, x: number, z: number): Waypoint {
    const t = this.tile(x, z);
    if (!t || (t.type !== 'PATH' && t.type !== 'ENTRANCE' && t.type !== 'MONUMENT'))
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
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    out.z = a.z + (b.z - a.z) * t;
    return out;
  }

  /** Whether a tower with this footprint may stand with its anchor on (x, z). Occupancy is checked by the sim. */
  buildable(x: number, z: number, footprint: number): boolean {
    let y: number | undefined;
    for (let dz = 0; dz < footprint; dz++)
      for (let dx = 0; dx < footprint; dx++) {
        const t = this.tile(x + dx, z + dz);
        if (!t || (t.type !== 'BUILD' && t.type !== 'HIGH')) return false;
        if (y === undefined) y = t.y;
        else if (t.y !== y) return false;
      }
    return true;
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

  /** Nearest distance-along-route for a world point on a ground route, or -1 if farther than `maxOff`. */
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

function finishRoute(name: string, air: boolean, points: Waypoint[]): Route {
  const cum = [0];
  const edges: Edge[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    edges.push({ from: i - 1, to: i, length, enabled: true });
    cum.push(cum[i - 1]! + length);
  }
  return { name, air, points, edges, cum, length: cum[cum.length - 1]! };
}

