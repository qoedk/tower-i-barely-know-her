import * as THREE from 'three';
import type { Geo } from '../geo';

/** A baked piece of geometry ready to be placed in a Batch: triangle soup, colours and optional key-lines. */
export interface Chunk {
  pos: Float32Array;
  col: Float32Array;
  /** Opacity per vertex where the chunk dissolves (an island's underside); null when it is solid throughout. */
  fade?: Float32Array | null;
  lines: Float32Array | null;
  minY: number;
  maxY: number;
  width: number;
  cx: number;
  cz: number;
}

/** Freeze a Geo into a Chunk. `edges` also extracts its hard edges (Kanagawa's key-lines). */
export function chunkOf(g: Geo, edges: boolean): Chunk {
  const raw = g.raw();
  const c = chunkFrom(new Float32Array(raw.pos), new Float32Array(raw.col), edges);
  if (raw.alpha) c.fade = new Float32Array(raw.alpha);
  return c;
}

export function chunkFrom(pos: Float32Array, col: Float32Array, edges: boolean): Chunk {
  let minY = Infinity,
    maxY = -Infinity,
    minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i]!,
      y = pos[i + 1]!,
      z = pos[i + 2]!;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return {
    pos,
    col,
    lines: edges ? edgesOf(pos) : null,
    minY,
    maxY,
    width: Math.max(maxX - minX, maxZ - minZ),
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
  };
}

/**
 * Split one Geo that holds many props into a chunk per prop. Triangles that share a corner are one solid;
 * solids whose footprints touch or overlap are one prop (a trunk and its crown, a base and its columns).
 * A world may therefore bake a whole list of props into a single scenery item and each still pops in,
 * fades and falls on its own.
 */
export function splitProps(g: Geo, edges: boolean): Chunk[] {
  const { pos, col, alpha } = g.raw(),
    nt = pos.length / 9;
  const parent = new Int32Array(nt);
  for (let i = 0; i < nt; i++) parent[i] = i;
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const corner = new Map<string, number>();
  for (let t = 0; t < nt; t++)
    for (let v = 0; v < 3; v++) {
      const j = t * 9 + v * 3,
        key = `${Math.round(pos[j]! * 500)},${Math.round(pos[j + 1]! * 500)},${Math.round(pos[j + 2]! * 500)}`;
      const o = corner.get(key);
      if (o === undefined) corner.set(key, t);
      else parent[find(t)] = find(o);
    }
  // Footprint of every solid.
  const box = new Map<number, [number, number, number, number]>();
  for (let t = 0; t < nt; t++) {
    const r = find(t);
    let b = box.get(r);
    if (!b) box.set(r, (b = [Infinity, -Infinity, Infinity, -Infinity]));
    for (let v = 0; v < 3; v++) {
      const x = pos[t * 9 + v * 3]!,
        z = pos[t * 9 + v * 3 + 2]!;
      if (x < b[0]) b[0] = x;
      if (x > b[1]) b[1] = x;
      if (z < b[2]) b[2] = z;
      if (z > b[3]) b[3] = z;
    }
  }
  const roots = [...box.keys()],
    m = 0.04;
  for (let i = 0; i < roots.length; i++) {
    const a = box.get(roots[i]!)!;
    for (let j = i + 1; j < roots.length; j++) {
      const b = box.get(roots[j]!)!;
      if (a[0] <= b[1] + m && b[0] <= a[1] + m && a[2] <= b[3] + m && b[2] <= a[3] + m)
        parent[find(roots[i]!)] = find(roots[j]!);
    }
  }
  const groups = new Map<number, number[]>();
  for (let t = 0; t < nt; t++) {
    const r = find(t);
    let list = groups.get(r);
    if (!list) groups.set(r, (list = []));
    list.push(t);
  }
  const out: Chunk[] = [];
  for (const tris of groups.values()) {
    const p = new Float32Array(tris.length * 9),
      c = new Float32Array(tris.length * 9);
    const f = alpha ? new Float32Array(tris.length * 3) : null;
    let solid = true;
    tris.forEach((t, k) => {
      for (let q = 0; q < 9; q++) {
        p[k * 9 + q] = pos[t * 9 + q]!;
        c[k * 9 + q] = col[t * 9 + q]!;
      }
      if (f)
        for (let q = 0; q < 3; q++) {
          const a = alpha![t * 3 + q] ?? 1;
          f[k * 3 + q] = a;
          if (a < 1) solid = false;
        }
    });
    const chunk = chunkFrom(p, c, edges);
    if (f && !solid) chunk.fade = f;
    out.push(chunk);
  }
  return out;
}

/** Line segments along every hard edge of a triangle soup. */
export function edgesOf(pos: Float32Array): Float32Array {
  const tmp = new THREE.BufferGeometry();
  tmp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const e = new THREE.EdgesGeometry(tmp, 28);
  const out = new Float32Array(e.getAttribute('position').array);
  e.dispose();
  tmp.dispose();
  return out;
}

interface Obj {
  chunk: Chunk;
  ox: number;
  oy: number;
  oz: number;
  v0: number;
  vn: number;
  l0: number;
  ln: number;
  px: number;
  py: number;
  pz: number;
  dy: number;
  sxz: number;
  sy: number;
  spin: number;
  faded: boolean;
  tr: number;
  tg: number;
  tb: number;
  ta: number;
  dirty: boolean;
  colDirty: boolean;
  extraLines: number[] | null;
}

/** Above this many moved objects in a frame the whole buffer is re-uploaded rather than many small ranges. */
const RANGE_LIMIT = 24;

/**
 * Many separately posable objects in one draw call. Each object is a contiguous run of vertices with a pivot;
 * posing one (lift, scale about the pivot, turn about the vertical) rewrites just its run on the CPU, so the
 * whole island, every prop and every tower stay on stock materials and a single mesh. Objects that should let
 * the player see behind them are moved to a translucent twin mesh by swapping index ranges, never by a second
 * copy of the vertices.
 */
export class Batch {
  private objs: Obj[] = [];
  private base = new Float32Array(0);
  private baseCol = new Float32Array(0);
  private lineBase = new Float32Array(0);
  private posAttr: THREE.BufferAttribute | null = null;
  private colAttr: THREE.BufferAttribute | null = null;
  private lineAttr: THREE.BufferAttribute | null = null;
  private fadeDirty = false;
  private nFaded = 0;
  readonly mesh: THREE.Mesh;
  readonly fadedMesh: THREE.Mesh | null;
  readonly lines: THREE.LineSegments | null;

  constructor(
    parent: THREE.Object3D,
    mat: THREE.Material,
    fadedMat: THREE.Material | null,
    lineMat: THREE.LineBasicMaterial | null,
    /** True when `mat` is `fadeMaterial()`: the batch then carries each chunk's `fade` as an attribute. */
    private fades = false,
  ) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
    this.fadedMesh = fadedMat ? new THREE.Mesh(new THREE.BufferGeometry(), fadedMat) : null;
    if (this.fadedMesh) {
      this.fadedMesh.frustumCulled = false;
      this.fadedMesh.matrixAutoUpdate = false;
      this.fadedMesh.visible = false;
      this.fadedMesh.renderOrder = 2;
      parent.add(this.fadedMesh);
    }
    this.lines = lineMat ? new THREE.LineSegments(new THREE.BufferGeometry(), lineMat) : null;
    if (this.lines) {
      this.lines.frustumCulled = false;
      this.lines.matrixAutoUpdate = false;
      this.lines.visible = false;
      parent.add(this.lines);
    }
  }

  get size(): number {
    return this.objs.length;
  }

  /** Queue an object: the chunk moved by (ox, oy, oz), posed about the world-space pivot. Call build() after. */
  add(chunk: Chunk, ox: number, oy: number, oz: number, px: number, py: number, pz: number): number {
    this.objs.push({
      chunk,
      ox,
      oy,
      oz,
      v0: 0,
      vn: chunk.pos.length / 3,
      l0: 0,
      ln: 0,
      px,
      py,
      pz,
      dy: 0,
      sxz: 1,
      sy: 1,
      spin: 0,
      faded: false,
      tr: 0,
      tg: 0,
      tb: 0,
      ta: 0,
      dirty: true,
      colDirty: false,
      extraLines: null,
    });
    return this.objs.length - 1;
  }

  /** Give an object key-lines that were worked out elsewhere (terrain edges are found on the merged island). */
  addLine(id: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const o = this.objs[id]!;
    (o.extraLines ??= []).push(ax, ay, az, bx, by, bz);
  }

  /** Forget every object. Poses are the caller's to re-apply after the next build(). */
  reset(): void {
    this.objs.length = 0;
  }

  /** (Re)create the buffers from the queued objects. */
  build(): void {
    let nv = 0,
      nl = 0;
    for (const o of this.objs) {
      o.v0 = nv;
      nv += o.vn;
      o.l0 = nl;
      o.ln = this.lines ? ((o.chunk.lines?.length ?? 0) + (o.extraLines?.length ?? 0)) / 3 : 0;
      nl += o.ln;
    }
    this.base = new Float32Array(nv * 3);
    this.baseCol = new Float32Array(nv * 3);
    this.lineBase = new Float32Array(nl * 3);
    for (const o of this.objs) {
      const p = o.chunk.pos;
      for (let i = 0, j = o.v0 * 3; i < p.length; i += 3, j += 3) {
        this.base[j] = p[i]! + o.ox;
        this.base[j + 1] = p[i + 1]! + o.oy;
        this.base[j + 2] = p[i + 2]! + o.oz;
      }
      this.baseCol.set(o.chunk.col, o.v0 * 3);
      if (o.ln) {
        let j = o.l0 * 3;
        const l = o.chunk.lines;
        if (l)
          for (let i = 0; i < l.length; i += 3, j += 3) {
            this.lineBase[j] = l[i]! + o.ox;
            this.lineBase[j + 1] = l[i + 1]! + o.oy;
            this.lineBase[j + 2] = l[i + 2]! + o.oz;
          }
        if (o.extraLines) this.lineBase.set(o.extraLines, j);
      }
      o.dirty = true;
      o.colDirty = o.ta > 0;
    }
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(this.base), 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(this.baseCol), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('color', this.colAttr);
    if (this.fades) {
      const fade = new Float32Array(nv).fill(1);
      for (const o of this.objs) if (o.chunk.fade) fade.set(o.chunk.fade, o.v0);
      geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1));
    }
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(nv), 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh.geometry.dispose();
    this.mesh.geometry = geo;
    this.mesh.visible = nv > 0;
    if (this.fadedMesh) {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', this.posAttr);
      fg.setAttribute('color', this.colAttr);
      fg.setIndex(new THREE.BufferAttribute(new Uint32Array(nv), 1).setUsage(THREE.DynamicDrawUsage));
      this.fadedMesh.geometry.dispose();
      this.fadedMesh.geometry = fg;
    }
    if (this.lines) {
      const lg = new THREE.BufferGeometry();
      this.lineAttr = new THREE.BufferAttribute(new Float32Array(this.lineBase), 3).setUsage(
        THREE.DynamicDrawUsage,
      );
      lg.setAttribute('position', this.lineAttr);
      this.lines.geometry.dispose();
      this.lines.geometry = lg;
      this.lines.visible = nl > 0;
    }
    this.fadeDirty = true;
    this.flush();
  }

  /** Lift by `dy`, scale about the pivot (`sxz` across, `sy` up) and turn by `spin` about the vertical. */
  pose(id: number, dy: number, sxz: number, sy: number, spin = 0): void {
    const o = this.objs[id];
    if (!o || (o.dy === dy && o.sxz === sxz && o.sy === sy && o.spin === spin)) return;
    o.dy = dy;
    o.sxz = sxz;
    o.sy = sy;
    o.spin = spin;
    o.dirty = true;
  }

  /** Draw the object translucent so that what stands behind it can be seen. */
  fade(id: number, on: boolean): void {
    const o = this.objs[id];
    if (!o || !this.fadedMesh || o.faded === on) return;
    o.faded = on;
    this.fadeDirty = true;
  }

  /** Blend the object's baked colours towards a linear RGB colour by `amount` (0 restores them). */
  tint(id: number, r: number, g: number, b: number, amount: number): void {
    const o = this.objs[id];
    if (!o) return;
    const a = amount < 0.004 ? 0 : amount;
    if (o.ta === a && (a === 0 || (o.tr === r && o.tg === g && o.tb === b))) return;
    o.tr = r;
    o.tg = g;
    o.tb = b;
    o.ta = a;
    o.colDirty = true;
  }

  /** Push pending poses, tints and fades to the GPU. Cheap when nothing changed. */
  flush(): void {
    const pa = this.posAttr,
      ca = this.colAttr;
    if (!pa || !ca) return;
    const out = pa.array as Float32Array,
      base = this.base,
      lout = this.lineAttr?.array as Float32Array | undefined;
    let moved = 0,
      coloured = 0;
    for (const o of this.objs) {
      if (o.dirty) {
        o.dirty = false;
        this.transform(base, out, o.v0, o.vn, o);
        if (lout && o.ln) this.transform(this.lineBase, lout, o.l0, o.ln, o);
        if (++moved <= RANGE_LIMIT) {
          pa.addUpdateRange(o.v0 * 3, o.vn * 3);
          if (o.ln) this.lineAttr!.addUpdateRange(o.l0 * 3, o.ln * 3);
        }
      }
      if (o.colDirty) {
        o.colDirty = false;
        const col = ca.array as Float32Array,
          k = 1 - o.ta;
        for (let i = o.v0 * 3, n = (o.v0 + o.vn) * 3; i < n; i += 3) {
          col[i] = this.baseCol[i]! * k + o.tr * o.ta;
          col[i + 1] = this.baseCol[i + 1]! * k + o.tg * o.ta;
          col[i + 2] = this.baseCol[i + 2]! * k + o.tb * o.ta;
        }
        if (++coloured <= RANGE_LIMIT) ca.addUpdateRange(o.v0 * 3, o.vn * 3);
      }
    }
    if (moved) {
      if (moved > RANGE_LIMIT) {
        pa.clearUpdateRanges();
        this.lineAttr?.clearUpdateRanges();
      }
      pa.needsUpdate = true;
      if (this.lineAttr) this.lineAttr.needsUpdate = true;
    }
    if (coloured) {
      if (coloured > RANGE_LIMIT) ca.clearUpdateRanges();
      ca.needsUpdate = true;
    }
    if (this.fadeDirty) this.reindex();
  }

  private transform(src: Float32Array, dst: Float32Array, first: number, count: number, o: Obj): void {
    const c = Math.cos(o.spin),
      s = Math.sin(o.spin),
      turn = o.spin !== 0;
    for (let i = first * 3, n = (first + count) * 3; i < n; i += 3) {
      let x = (src[i]! - o.px) * o.sxz;
      let z = (src[i + 2]! - o.pz) * o.sxz;
      if (turn) {
        const rx = x * c + z * s;
        z = z * c - x * s;
        x = rx;
      }
      dst[i] = o.px + x;
      dst[i + 1] = o.py + (src[i + 1]! - o.py) * o.sy + o.dy;
      dst[i + 2] = o.pz + z;
    }
  }

  private reindex(): void {
    this.fadeDirty = false;
    const solid = this.mesh.geometry.getIndex()!,
      ghost = this.fadedMesh?.geometry.getIndex() ?? null;
    const a = solid.array as Uint32Array,
      b = ghost ? (ghost.array as Uint32Array) : null;
    let na = 0,
      nb = 0;
    for (const o of this.objs) {
      if (o.faded && b) for (let i = o.v0, n = o.v0 + o.vn; i < n; i++) b[nb++] = i;
      else for (let i = o.v0, n = o.v0 + o.vn; i < n; i++) a[na++] = i;
    }
    this.mesh.geometry.setDrawRange(0, na);
    solid.needsUpdate = true;
    this.nFaded = nb;
    if (this.fadedMesh && ghost) {
      this.fadedMesh.geometry.setDrawRange(0, nb);
      ghost.needsUpdate = true;
      this.fadedMesh.visible = nb > 0;
    }
  }

  get fadedVertices(): number {
    return this.nFaded;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.fadedMesh?.geometry.dispose();
    this.lines?.geometry.dispose();
  }
}
