import * as THREE from 'three';
import { shadeModel, shadowTint } from '../lighting';
import { TOWERS } from '../../data/towers';
import type { PowerChoice, TowerId } from '../../data/types';
import { greatCranes } from '../../sim/towers/crane';
import type { SimEvent, Tower } from '../../sim/types';
import { shiftHex, SIGNAL } from '../color';
import { Geo } from '../geo';
import { towerModel } from '../towers';
import { WHEEL, wheelShape } from '../towers/water';
import { Batch, chunkOf, type Chunk } from './batch';
import { TINT, type Ctx } from './ctx';
import { K, type Effects } from './effects';
import { bump, clamp01, inCubic, outBack } from './ease';
import { lin } from './pool';
import { ARCS, FX, SOFT } from './shapes';

interface Model {
  body: Chunk;
  float: Chunk | null;
  h: number;
}
interface View {
  id: number;
  key: string;
  def: TowerId;
  power: PowerChoice | null;
  x: number;
  z: number;
  cx: number;
  cz: number;
  gy: number;
  fp: number;
  /** A water form (decision 39): it rides the swell. */
  water: boolean;
  /** A Water wheel's angle, in radians. */
  turn: number;
  /** The pose last given to the body: its scale across and up, and its lift. */
  sxz: number;
  sy: number;
  lift: number;
  h: number;
  model: Model;
  body: number;
  float: number;
  born: number;
  pulse: number;
  recoil: number;
  leaving: number;
}
/** Something tall enough to hide a tile behind it; the stage fades it while the pointer is there. */
export interface TallRef {
  batch: Batch;
  id: number;
  also: Batch | null;
  alsoId: number;
  x: number;
  z: number;
  y: number;
  h: number;
  w: number;
  faded: boolean;
}
/** How the tile under a tower is posed while the stage assembles or falls away. */
export interface TilePose {
  dy: number;
  s: number;
}

/** How fast a Water wheel turns, in radians a second: with nobody in reach, and with somebody. */
const WHEEL_SPEED = { idle: 0.45, busy: 1.9 };

/** How far the water's surface lies below a water tile's own level (the stage draws it there). */
export const WATER_DROP = 0.12;

const LEAVE = 0.22,
  POP = 0.34,
  PULSE = 0.45;

/**
 * Every tower on the island, drawn in two draw calls: one batch for the static bodies and one for the parts
 * that float and turn. Placing, upgrading, firing and selling are small eased poses of a tower's run of
 * vertices; rings, halos, sigils and the marks of ALWAYS-ON powers go through the shared pools (§5.6).
 */
export class Towers {
  readonly bodies: Batch;
  readonly floats: Batch;
  readonly tall: TallRef[] = [];
  private views = new Map<number, View>();
  private gone: View[] = [];
  private models = new Map<string, Model>();
  private pathTiles = new Map<number, { r: number; tiles: number[] }>();
  private d = new THREE.Object3D();
  private dirty = false;
  private tp: TilePose = { dy: 0, s: 1 };

  constructor(
    private ctx: Ctx,
    parent: THREE.Object3D,
    mat: THREE.Material,
    fadedMat: THREE.Material,
    private lineMat: THREE.LineBasicMaterial | null,
    private fxs: Effects,
  ) {
    this.bodies = new Batch(parent, mat, fadedMat, lineMat);
    this.floats = new Batch(parent, mat, fadedMat, lineMat);
  }

  /** The baked model of a tower at one tier, in local space, shared by every tower of that kind. */
  model(def: TowerId, tier: number, power: PowerChoice | null, water = false, bare = false): Model {
    const key = `${def}:${tier}:${power ?? ''}${water ? ':w' : ''}${bare ? ':b' : ''}`;
    let m = this.models.get(key);
    if (!m) {
      const body = new Geo(),
        float = new Geo();
      towerModel(def, water)({ body, float, tier, power, pal: this.ctx.pal, bare });
      const b = chunkOf(body, !!this.lineMat),
        f = float.count ? chunkOf(float, !!this.lineMat) : null;
      const tint = shadowTint(this.ctx.sim.world.id);
      shadeModel(b, tint);
      if (f) shadeModel(f, tint);
      m = { body: b, float: f, h: Math.max(b.maxY, 0.4) };
      this.models.set(key, m);
    }
    return m;
  }

  /** A translucent stand-in for the tower being placed. */
  ghost(def: TowerId, mat: THREE.Material, water = false): THREE.Group {
    const m = this.model(def, 0, null, water),
      group = new THREE.Group();
    for (const c of [m.body, m.float]) {
      if (!c) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(c.col, 3));
      group.add(new THREE.Mesh(g, mat));
    }
    return group;
  }

  top(id: number): number {
    const v = this.views.get(id);
    return v ? v.gy + v.h : NaN;
  }

  handle(events: SimEvent[]): void {
    for (const e of events) {
      const v = this.views.get(e.id);
      if (!v) continue;
      if (e.type === 'fire' && e.s === v.def) v.recoil = 1;
      else if (
        e.type === 'towerUpgraded' ||
        e.type === 'powerChosen' ||
        e.type === 'powerUsed' ||
        e.type === 'powerReady'
      )
        v.pulse = this.ctx.time;
    }
  }

  private rebuild(): void {
    this.dirty = false;
    this.bodies.reset();
    this.floats.reset();
    this.tall.length = 0;
    const all = [...this.views.values(), ...this.gone];
    for (const v of all) {
      v.body = this.bodies.add(v.model.body, v.cx, v.gy, v.cz, v.cx, v.gy, v.cz);
      v.float = v.model.float ? this.floats.add(v.model.float, v.cx, v.gy, v.cz, v.cx, v.gy, v.cz) : -1;
      if (v.h > 1.5 && !v.leaving)
        this.tall.push({
          batch: this.bodies,
          id: v.body,
          also: v.float >= 0 ? this.floats : null,
          alsoId: v.float,
          x: v.cx,
          z: v.cz,
          y: v.gy,
          h: v.h,
          w: v.fp,
          faded: false,
        });
    }
    this.bodies.build();
    this.floats.build();
  }

  /** Path tiles within a tower's reach, for powers that change the road itself. */
  private road(t: Tower, r: number): number[] {
    let c = this.pathTiles.get(t.id);
    if (!c || c.r !== r) {
      const tiles: number[] = [];
      for (const tile of this.ctx.map.tiles)
        if (
          (tile.type === 'PATH' || tile.type === 'ENTRANCE') &&
          (tile.x - t.cx) ** 2 + (tile.z - t.cz) ** 2 <= r * r
        )
          tiles.push(tile.x, tile.y, tile.z);
      // The road also runs over bridge decks.
      for (const b of this.ctx.map.bridges)
        for (const d of b.tiles)
          if ((d.x - t.cx) ** 2 + (d.z - t.cz) ** 2 <= r * r) tiles.push(d.x, d.y, d.z);
      c = { r, tiles };
      this.pathTiles.set(t.id, c);
    }
    return c.tiles;
  }

  /** Match the simulation's towers, pose them and draw their rings and auras. */
  sync(dt: number, tilePose: (x: number, z: number, out: TilePose) => void): void {
    const { ctx, d, fxs } = this,
      sim = ctx.sim,
      soft = ctx.soft,
      time = ctx.time,
      still = ctx.settings.reducedMotion;
    for (const t of sim.towers) {
      const key = `${t.def}:${t.tier}:${t.power ?? ''}`;
      let v = this.views.get(t.id);
      if (!v || v.key !== key) {
        // A water form floats: its base is the water's surface, a little under the tile's own level.
        const model = this.model(t.def, t.tier, t.power, !!t.water, !!t.water && t.def === 'tide'),
          gy = ctx.groundY(t.x, t.z) - (t.water ? WATER_DROP : 0);
        // A tower that changes tier keeps its place in time: only a new tower pops in.
        v = {
          id: t.id,
          key,
          def: t.def,
          power: t.power,
          x: t.x,
          z: t.z,
          cx: t.cx,
          cz: t.cz,
          gy,
          fp: TOWERS[t.def].footprint,
          water: !!t.water,
          turn: v ? v.turn : t.id * 0.7,
          sxz: 1,
          sy: 1,
          lift: 0,
          h: model.h,
          model,
          body: -1,
          float: -1,
          born: v ? v.born : time,
          pulse: v ? time : -9,
          recoil: 0,
          leaving: 0,
        };
        this.views.set(t.id, v);
        this.dirty = true;
      }
    }
    for (const [id, v] of this.views) {
      if (sim.tower(id)) continue;
      this.views.delete(id);
      this.pathTiles.delete(id);
      v.leaving = 0.0001;
      this.gone.push(v);
      this.dirty = true;
    }
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const v = this.gone[i]!;
      v.leaving += dt;
      if (v.leaving >= LEAVE || still) {
        this.gone.splice(i, 1);
        this.dirty = true;
      }
    }
    if (this.dirty) this.rebuild();

    const lit = !!shadowTint(sim.world.id),
      gold = lin(SIGNAL.gold),
      star = lin(SIGNAL.starlight),
      tp = this.tp;
    const pose = (v: View, t: Tower | undefined): void => {
      tilePose(v.x, v.z, tp);
      const pop = still ? 1 : outBack(clamp01((time - v.born) / POP), 1.6);
      const pu = still ? 0 : bump((time - v.pulse) / PULSE);
      const out = v.leaving ? 1 - inCubic(clamp01(v.leaving / LEAVE)) : 1;
      v.recoil *= Math.pow(0.0008, dt);
      const rc = still ? 0 : v.recoil;
      const sxz = tp.s * pop * out * (1 - 0.05 * pu + 0.035 * rc),
        sy = tp.s * pop * out * (1 + 0.09 * pu - 0.06 * rc);
      // Whatever floats rides the swell: a slow rise and fall and the slightest turn at its mooring. Held still
      // under reduced motion.
      // (The wheel is moored fore and aft: it rises and falls but does not turn at its mooring.)
      const swell = v.water && !still ? Math.sin(time * 1.1 + v.id * 1.7) * 0.035 : 0,
        sway = v.water && !still && v.def !== 'tide' ? Math.sin(time * 0.6 + v.id) * 0.05 : 0;
      v.sxz = sxz;
      v.sy = sy;
      v.lift = tp.dy + swell;
      this.bodies.pose(v.body, tp.dy + swell, sxz, sy, sway);
      if (v.float >= 0)
        this.floats.pose(
          v.float,
          tp.dy + swell + (still ? 0 : Math.sin(time * 1.3 + v.id) * (v.water ? 0.015 : 0.04)),
          sxz,
          sy,
          v.water ? sway + (still ? 0 : Math.sin(time * 0.9 + v.id) * 0.5) : time * 0.5 + v.id,
        );
      if (lit && !v.water) {
        const radius = v.fp * sxz;
        d.position.set(v.cx + 0.09 * radius, v.gy + tp.dy + 0.012, v.cz - 0.045 * radius);
        d.rotation.set(0, 0, 0);
        d.scale.set(0.44 * radius, 1, 0.4 * radius);
        d.updateMatrix();
        soft.shadow(d.matrix, lin(SIGNAL.ink), 0.32);
      }
      if (!t) return;
      // Tints: a disabled tower takes the colour of what holds it; a ready ACTIVE power breathes gold.
      const disabled = sim.tick < t.disabledUntil;
      const ready = t.power === 'active' && t.powerCd <= 0;
      if (disabled) {
        const c = lin(
          t.disabledKind === 'frozen'
            ? TINT.icePale
            : t.disabledKind === 'tide'
              ? shiftHex(ctx.pal.water, 0.1)
              : TINT.sand,
        );
        this.bodies.tint(v.body, c[0], c[1], c[2], 0.5);
        if (v.float >= 0) this.floats.tint(v.float, c[0], c[1], c[2], 0.5);
      } else {
        // A glint crosses an ACTIVE tower every few seconds; a ready one also breathes.
        const glint = t.power === 'active' && !still ? bump(((time + v.id * 1.3) % 5) / 0.6) * 0.3 : 0;
        const a = Math.max(glint, ready ? 0.1 + 0.12 * fxs.pulse(1.8, v.id) : 0);
        this.bodies.tint(
          v.body,
          glint > 0.1 ? 1 : gold[0],
          glint > 0.1 ? 0.98 : gold[1],
          glint > 0.1 ? 0.9 : gold[2],
          a,
        );
        if (v.float >= 0) this.floats.tint(v.float, 0, 0, 0, 0);
      }
    };
    for (const v of this.gone) pose(v, undefined);
    for (const v of this.views.values()) {
      const t = sim.tower(v.id);
      pose(v, t);
      if (t && v.water && v.def === 'tide') this.paddles(t, v, dt);
      if (!t || tp.s < 0.99) continue;
      const k = ctx.dyn,
        r = 0.5 * v.fp + 0.1;
      d.rotation.set(0, 0, 0);
      if (sim.tick < t.disabledUntil && (t.disabledKind === 'silence' || t.disabledKind === 'frozen')) {
        // A held tower can be tapped free: a ring and a chevron bob over it, pointing at where to tap.
        const bob = still ? 0 : Math.sin(time * 3.2 + v.id) * 0.07;
        fxs.card(
          FX.reticle,
          v.cx,
          v.gy + v.h + 0.75 + bob,
          v.cz,
          1.5 + 0.15 * fxs.pulse(1.2, v.id),
          TINT.paper,
        );
        fxs.card(FX.chevron, v.cx, v.gy + v.h + 0.3 + bob, v.cz, 2, TINT.paper);
      }
      if (sim.tick < t.disabledUntil && t.disabledKind === 'silence') {
        // Silenced: bands of sand wind round the tower and hold it.
        for (let i = 0; i < 3; i++) {
          const a = (still ? 0 : time * 1.2) * (i % 2 ? -1 : 1) + i * 2.094 + v.id,
            rr = v.fp * 0.42;
          d.position.set(v.cx + Math.cos(a) * rr, v.gy + v.h * (0.25 + i * 0.25), v.cz + Math.sin(a) * rr);
          d.rotation.set(0, -a + Math.PI / 2, 0.2);
          d.scale.set(2.4 * v.fp * k, 1.5 * k, 1.2 * k);
          d.updateMatrix();
          ctx.fx.put(FX.ribbon, d.matrix, lin(TINT.sand));
        }
        d.rotation.set(0, 0, 0);
      } else if (sim.tick < t.disabledUntil) {
        d.position.set(v.cx, v.gy, v.cz);
        d.scale.set(v.fp * 0.92 * k, (v.h + 0.2) * k, v.fp * 0.92 * k);
        d.updateMatrix();
        soft.put(SOFT.box, d.matrix, lin(t.disabledKind === 'frozen' ? TINT.icePale : TINT.sand), 0.4);
      }
      if (t.power === 'active') {
        // The gold ring fills clockwise as the cooldown recharges.
        const f = t.powerMax > 0 ? 1 - t.powerCd / t.powerMax : 1,
          n = Math.floor(clamp01(f) * ARCS + 0.001);
        d.position.set(v.cx, v.gy + 0.035, v.cz);
        d.scale.setScalar(r * k);
        for (let i = 0; i < ARCS; i++) {
          d.rotation.set(0, (-i * Math.PI * 2) / ARCS + Math.PI / 4, 0);
          d.updateMatrix();
          soft.put(SOFT.arc, d.matrix, gold, i < n ? 1 : 0.18);
        }
        d.rotation.set(0, 0, 0);
        if (!still && Math.random() < 0.03)
          fxs.spawn(
            v.cx + (Math.random() - 0.5) * 0.6,
            v.gy + v.h + 0.2,
            v.cz + (Math.random() - 0.5) * 0.6,
            0,
            -0.25,
            0,
            1.8,
            0.6,
            gold,
            K.mote,
          );
      } else if (t.power === 'alwaysOn') {
        d.position.set(v.cx, v.gy + 0.035, v.cz);
        d.rotation.set(0, still ? 0 : time * 0.25, 0);
        d.scale.setScalar((r + 0.02) * k);
        d.updateMatrix();
        soft.put(SOFT.sigil, d.matrix, star, 0.85);
        d.rotation.set(0, 0, 0);
        d.position.set(v.cx, v.gy + v.h * 0.6, v.cz);
        d.scale.set((r + 0.15) * k, (r + 0.15) * 1.4 * k, (r + 0.15) * k);
        d.updateMatrix();
        soft.put(SOFT.glow, d.matrix, star, 0.13 + 0.03 * fxs.pulse(3, v.id));
        for (let i = 0; i < 3; i++) {
          const a = (still ? 0 : time * 0.9) + v.id + i * 2.094;
          d.position.set(
            v.cx + Math.cos(a) * (r + 0.05),
            v.gy + v.h * (0.45 + i * 0.15),
            v.cz + Math.sin(a) * (r + 0.05),
          );
          d.scale.setScalar(0.45 * k);
          d.updateMatrix();
          ctx.fx.put(FX.star, d.matrix, star);
        }
        this.aura(t, v);
      }
    }
    const great = greatCranes(ctx.sim);
    if (great > 0) {
      // Paper Wards: two great cranes for the first loft with the power, one more for each further loft.
      const m = ctx.map.monument,
        paper = lin(TINT.paper);
      for (let i = 0; i < great; i++) {
        const a = (still ? 0.6 : time * 0.7) + (i * 2 * Math.PI) / great;
        fxs.crane(
          m.x + Math.cos(a) * 1.7,
          m.y + 1.5 + Math.sin(time * 1.1 + i) * 0.15,
          m.z + Math.sin(a) * 1.7,
          -a,
          2.4,
          time * 5 + i,
          paper,
        );
      }
    }
    this.bodies.flush();
    this.floats.flush();
  }

  /**
   * A Water wheel's paddles (decision 39), drawn from the shared pool so that the wheel can turn: slowly when the
   * road is empty, faster while anybody on the ground is within its reach, not at all while it is held or under
   * reduced motion.
   */
  private paddles(t: Tower, v: View, dt: number): void {
    const { ctx, d } = this,
      sim = ctx.sim,
      still = ctx.settings.reducedMotion;
    if (!still && sim.tick >= t.disabledUntil) {
      const r = sim.towerRange(t);
      let busy = false;
      for (const e of sim.enemies)
        if (!e.dead && !e.flying && (e.x - t.cx) ** 2 + (e.z - t.cz) ** 2 <= r * r) {
          busy = true;
          break;
        }
      v.turn += dt * (busy ? WHEEL_SPEED.busy : WHEEL_SPEED.idle);
    }
    const { R, cy } = wheelShape(t.tier),
      mid = R - WHEEL.long / 2,
      c = lin(WHEEL.hex);
    // They take the body's own pose (its pop, its pulse, the swell), so the wheel is one thing. The pool's cube is
    // 0.12 on a side.
    d.scale.set((WHEEL.long / 0.12) * v.sxz, (WHEEL.thick / 0.12) * v.sxz, (WHEEL.wide / 0.12) * v.sxz);
    for (let i = 0; i < WHEEL.paddles; i++) {
      const a = v.turn + (i * Math.PI * 2) / WHEEL.paddles;
      d.position.set(v.cx + Math.cos(a) * mid * v.sxz, v.gy + v.lift + (cy + Math.sin(a) * mid) * v.sy, v.cz);
      d.rotation.set(0, 0, a);
      d.updateMatrix();
      ctx.fx.put(FX.cube, d.matrix, c);
    }
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(1);
  }

  /** The standing mark of an ALWAYS-ON power on the ground around its tower. */
  private aura(t: Tower, v: View): void {
    const { ctx, d, fxs } = this,
      soft = ctx.soft,
      sim = ctx.sim;
    const range = sim.towerRange(t, t.stats.range ?? t.stats.aura ?? 0);
    if (range <= 0) return;
    const breathe = fxs.pulse(4, v.id);
    d.rotation.set(0, 0, 0);
    if (t.def === 'frost' || t.def === 'tide') {
      // Permafrost and High Tide change the road: every path tile in reach is iced or flooded.
      const tiles = this.road(t, range),
        ice = t.def === 'frost';
      const c = lin(ice ? TINT.icePale : shiftHex(ctx.pal.water, 0.08));
      d.scale.set(0.96 * ctx.dyn, 1, 0.96 * ctx.dyn);
      for (let i = 0; i < tiles.length; i += 3) {
        d.position.set(tiles[i]!, tiles[i + 1]! + 0.024, tiles[i + 2]!);
        d.updateMatrix();
        soft.put(SOFT.quad, d.matrix, c, (ice ? 0.5 : 0.42) + 0.1 * fxs.pulse(3, tiles[i]! + tiles[i + 2]!));
      }
      return;
    }
    d.position.set(v.cx, v.gy + 0.04, v.cz);
    d.scale.setScalar(range * ctx.dyn);
    d.updateMatrix();
    soft.put(SOFT.ringThin, d.matrix, lin(SIGNAL.starlight), 0.22 + 0.16 * breathe);
  }

  dispose(): void {
    this.bodies.dispose();
    this.floats.dispose();
  }
}
