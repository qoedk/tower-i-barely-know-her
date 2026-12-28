import * as THREE from 'three';
import { shadeModel, shadowTint } from '../lighting';
import { ROLE_ORDER } from '../../data/enemies';
import type { Role } from '../../data/types';
import type { Enemy, SimEvent } from '../../sim/types';
import { practiceBoss } from '../../data/practice/bosses';
import { bossModel, type BossModel } from '../bosses';
import { shiftHex, SIGNAL } from '../color';
import { buildRole, defaultSkin, type Skin } from '../enemies';
import { inkHull } from '../geo';
import { flatMaterial } from '../geo';
import { QUALITY, TINT, type Ctx } from './ctx';
import { K, type Effects } from './effects';
import { clamp01, inCubic, inQuad, outBack, outCubic, smooth } from './ease';
import { lin } from './pool';
import { FX, SOFT } from './shapes';

const CAP = 220,
  CORPSES = 48;
/** Head height, health-bar height and girth of each role, in world units. */
const SIZE: Record<Role, { top: number; bar: number; girth: number }> = {
  runner: { top: 0.6, bar: 0.95, girth: 0.7 },
  soldier: { top: 0.8, bar: 1.2, girth: 0.8 },
  shieldbearer: { top: 0.8, bar: 0.95, girth: 1.1 },
  flyer: { top: 0.58, bar: 0.8, girth: 0.9 },
  brute: { top: 1.2, bar: 1.45, girth: 1.7 },
};
/** Seconds of role-specific theatre before the figure breaks apart (§5.7). */
const PRELUDE: Record<Role, number> = {
  runner: 0.12,
  soldier: 0.34,
  shieldbearer: 0.26,
  flyer: 0.5,
  brute: 0.46,
};

interface BossView {
  group: THREE.Group;
  model: BossModel;
  parts: Record<string, THREE.Mesh>;
  mat: THREE.MeshBasicMaterial;
  windup: number;
  big: boolean;
  dying: number;
  x: number;
  y: number;
  z: number;
  rest: Float32Array;
}
interface Corpse {
  role: Role;
  x: number;
  y: number;
  z: number;
  ang: number;
  t: number;
  live: boolean;
  flying: boolean;
}

/**
 * Everyone who walks the road: the five instanced role figurines, the articulated bosses, their shadows,
 * health bars and status marks, and the short death scenes of §5.7.
 */
export class Figures {
  private roleMesh = new Map<Role, THREE.InstancedMesh>();
  private hulls: { hull: THREE.InstancedMesh; of: THREE.InstancedMesh }[] = [];
  private skins = new Map<Role, Skin>();
  /** Kanagawa's key-line material; when set, boss parts are inked like the rest of the print. */
  lineMat: THREE.LineBasicMaterial | null = null;
  private bars: THREE.InstancedMesh;
  private bosses = new Map<number, BossView>();
  private corpses: Corpse[] = [];
  private counts = new Map<Role, number>();
  private angOf = new Float32Array(1024);
  private d = new THREE.Object3D();
  private color = new THREE.Color();
  private pos = { x: 0, y: 0, z: 0 };
  private right = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private nBar = 0;
  /** Set when a boss has just left the stage, so the sky can clear. */
  bossGone = false;

  constructor(
    private ctx: Ctx,
    private scene: THREE.Scene,
    skins: Partial<Record<Role, Skin>>,
    private fxs: Effects,
  ) {
    for (const role of ROLE_ORDER) {
      const skin = skins[role] ?? defaultSkin(ctx.pal);
      this.skins.set(role, skin);
      const geo = buildRole(role, skin);
      shadeModel(geo, shadowTint(ctx.sim.world.id));
      const m = new THREE.InstancedMesh(geo.build(), flatMaterial(), CAP);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      this.roleMesh.set(role, m);
    }
    this.bars = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }),
      440,
    );
    this.bars.count = 0;
    this.bars.frustumCulled = false;
    this.bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bars.renderOrder = 5;
    scene.add(this.bars);
    for (let i = 0; i < CORPSES; i++)
      this.corpses.push({ role: 'runner', x: 0, y: 0, z: 0, ang: 0, t: 0, live: false, flying: false });
    this.d.rotation.order = 'YXZ';
  }

  /** Kanagawa: give every figurine a dark rim (an inverted hull sharing the role's instance matrices). */
  ink(colour: string): void {
    if (this.hulls.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide });
    for (const role of ROLE_ORDER) {
      const m = this.roleMesh.get(role)!;
      const hull = new THREE.InstancedMesh(inkHull(m.geometry, 0.016), mat, CAP);
      hull.instanceMatrix = m.instanceMatrix;
      hull.count = 0;
      hull.frustumCulled = false;
      this.scene.add(hull);
      this.hulls.push({ hull, of: m });
    }
  }

  handle(events: SimEvent[]): void {
    const { ctx, fxs } = this,
      minimal = ctx.settings.theatre === 'minimal';
    for (const e of events) {
      if (e.type === 'enemyDied') {
        // Swept enemies are carried off by the water; the splash is their whole exit.
        if (e.v === 1) continue;
        const role = e.s as Role;
        if (!(role in SIZE)) continue;
        const c = this.corpses.find((q) => !q.live) ?? this.corpses[0]!;
        const gy = ctx.groundY(e.x, e.z);
        c.role = role;
        c.x = e.x;
        c.z = e.z;
        c.y = role === 'flyer' ? gy + 0.9 : gy;
        c.ang = this.angOf[e.id & 1023]!;
        c.t = 0;
        c.live = true;
        c.flying = role === 'flyer';
        if (role === 'shieldbearer' && !ctx.settings.reducedMotion) {
          // The shield spins away from the middle of the island and clatters off its edge.
          const cx = ctx.map.width / 2,
            cz = ctx.map.depth / 2,
            dx = e.x - cx,
            dz = e.z - cz,
            l = Math.hypot(dx, dz) || 1;
          fxs.spawn(
            e.x,
            gy + 0.4,
            e.z,
            (dx / l) * 3.2,
            3.4,
            (dz / l) * 3.2,
            1.5,
            1,
            lin(this.skins.get(role)!.prop),
            K.shield,
          );
        }
        if (ctx.settings.reducedMotion) c.t = PRELUDE[role];
      } else if (e.type === 'bossDied') {
        const b = this.bosses.get(e.id);
        if (b) b.dying = 0.0001;
        else if (!minimal)
          fxs.burst(e.x, ctx.groundY(e.x, e.z) + 1, e.z, 30, fxs.blood, 4, 1.4, 1.4, K.ribbon);
      }
    }
  }

  /** The figure comes apart into its primitives, with ribbons and a stain unless Theatre is Minimal. */
  private breakUp(c: Corpse): void {
    const { ctx, fxs } = this,
      skin = this.skins.get(c.role)!,
      big = c.role === 'brute',
      minimal = ctx.settings.theatre === 'minimal';
    const gy = ctx.groundY(c.x, c.z),
      y = c.flying ? gy + 0.15 : gy + 0.3;
    if (c.role === 'runner') fxs.burst(c.x, y, c.z, 7, skin.body, 2.4, 0.6, 0.9, K.paper, 0.9);
    else fxs.burst(c.x, y, c.z, big ? 9 : 5, skin.body, 2.2, 0.6, big ? 1.5 : 1, K.chunk);
    fxs.burst(c.x, y + 0.1, c.z, big ? 4 : 2, skin.trim, 2, 0.6, big ? 1.3 : 0.9, K.chunk);
    if (!minimal)
      fxs.burst(
        c.x,
        y + 0.1,
        c.z,
        6 + Math.floor(Math.random() * 9),
        fxs.blood,
        2.6,
        0.7,
        1,
        ctx.settings.theatre === 'petals' ? K.petal : K.ribbon,
      );
    fxs.stain(c.x, gy, c.z, big ? 1.5 : 0.8);
    if (big) {
      ctx.kick(0.02);
      fxs.ring(c.x, gy, c.z, 0.3, 1.2, 0.4, TINT.dust, 0.5);
    }
  }

  private put(role: Role, tint: THREE.Color): void {
    const mesh = this.roleMesh.get(role)!,
      i = this.counts.get(role) ?? 0;
    if (i >= CAP) return;
    this.d.updateMatrix();
    mesh.setMatrixAt(i, this.d.matrix);
    mesh.setColorAt(i, tint);
    this.counts.set(role, i + 1);
  }

  private bar(e: Enemy, top: number, width: number): void {
    if (e.hp >= e.maxHp || this.nBar >= 438) return;
    const { ctx, d } = this;
    const px = (ctx.camera.right - ctx.camera.left) / Math.max(1, ctx.camera.userData.widthPx as number);
    const f = Math.max(0, e.hp / e.maxHp),
      hgt = 3.5 * px;
    d.quaternion.copy(ctx.camera.quaternion);
    d.position.set(e.x, e.y + top, e.z);
    d.scale.set(width, hgt, 1);
    d.updateMatrix();
    this.bars.setMatrixAt(this.nBar, d.matrix);
    this.bars.setColorAt(this.nBar++, this.color.set(SIGNAL.ink));
    d.position.addScaledVector(this.right, (-width * (1 - f)) / 2).addScaledVector(this.fwd, -0.01);
    d.scale.set(width * f, hgt, 1);
    d.updateMatrix();
    this.bars.setMatrixAt(this.nBar, d.matrix);
    this.bars.setColorAt(this.nBar++, this.color.set(SIGNAL.vermilion));
  }

  /**
   * Status marks (§6.6). Each status has its own shape and place on the figure so that none relies on colour:
   * slow is a frost ring at the feet, frozen a block of ice, stun three circling stars, burn rising flames,
   * soak falling drops, sunder a broken plate at the shoulder, mark a reticle over the body, bleed a trailing
   * ribbon, hex a turning cube overhead and amplify a chevron pointing down at the head.
   */
  private status(e: Enemy, top: number, slot: number, girth: number, ang: number): void {
    const { ctx, d } = this,
      fx = ctx.fx,
      soft = ctx.soft,
      tick = ctx.sim.tick,
      time = ctx.time,
      k = ctx.dyn * (ctx.settings.colourBlind ? 1.35 : 1);
    const still = ctx.settings.reducedMotion,
      many = QUALITY[ctx.settings.quality].glyphs;
    const gy = e.flying ? e.y - 0.05 : e.y;
    let slow = tick < e.chillUntil;
    for (let i = 0; !slow && i < e.slows.length; i++) slow = e.slows[i]!.until > tick;
    const frozen = tick < e.frozenUntil;
    d.rotation.set(0, 0, 0);
    if (slow && !frozen) {
      d.position.set(e.x, gy + 0.03, e.z);
      d.scale.setScalar(girth * 0.36 * k);
      d.updateMatrix();
      soft.put(SOFT.ring, d.matrix, lin(TINT.ice), 0.8);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + (still ? 0 : time * 0.6);
        d.position.set(e.x + Math.cos(a) * girth * 0.33, gy + 0.03, e.z + Math.sin(a) * girth * 0.33);
        d.scale.setScalar(0.9 * k);
        d.updateMatrix();
        fx.put(FX.shard, d.matrix, lin(TINT.icePale));
      }
    }
    if (frozen) {
      d.position.set(e.x, gy, e.z);
      d.rotation.set(0, ang, 0);
      d.scale.set(girth * 0.62 * k, (top + 0.12) * k, girth * 0.62 * k);
      d.updateMatrix();
      soft.put(SOFT.box, d.matrix, lin(TINT.icePale), 0.5);
      d.rotation.set(0, 0, 0);
    }
    if (tick < e.burnUntil) {
      for (let i = 0; i < many; i++) {
        const ph = still ? 0.4 : (time * 1.4 + e.id * 0.37 + i * 0.5) % 1,
          side = i ? -1 : 1;
        d.position.set(
          e.x + Math.cos(ang) * 0.12 * side * girth,
          e.y + top * 0.55 + ph * 0.3,
          e.z - Math.sin(ang) * 0.12 * side * girth,
        );
        d.scale.setScalar((1 + 0.9 * Math.sin(ph * Math.PI)) * k);
        d.updateMatrix();
        fx.put(FX.flame, d.matrix, lin(TINT.ember));
      }
    }
    if (tick < e.soakedUntil) {
      for (let i = 0; i < many; i++) {
        const ph = still ? 0.4 : (time * 1.1 + e.id * 0.61 + i * 0.5) % 1,
          a = e.id + i * 2.6;
        d.position.set(
          e.x + Math.cos(a) * girth * 0.24,
          e.y + top * 0.85 * (1 - inQuad(ph)),
          e.z + Math.sin(a) * girth * 0.24,
        );
        d.scale.setScalar(1.6 * Math.min(1, (1 - ph) * 4) * k);
        d.updateMatrix();
        fx.put(FX.drop, d.matrix, lin(shiftHex(ctx.pal.water, 0.16)));
      }
    }
    if (tick < e.bleedUntil) {
      const back = ang + Math.PI + (still ? 0 : Math.sin(time * 4 + e.id) * 0.5);
      d.position.set(e.x + Math.sin(back) * girth * 0.3, e.y + top * 0.5, e.z + Math.cos(back) * girth * 0.3);
      d.rotation.set(0, back + Math.PI / 2, still ? 0.3 : 0.3 + Math.sin(time * 5 + e.id) * 0.25);
      d.scale.setScalar(1.2 * k);
      d.updateMatrix();
      fx.put(FX.ribbon, d.matrix, lin(ctx.settings.theatre === 'full' ? SIGNAL.vermilion : '#F7CAD0'));
      d.rotation.set(0, 0, 0);
    }
    // Cards face the camera.
    if (tick < e.markedUntil) {
      d.quaternion.copy(ctx.camera.quaternion);
      d.position.set(e.x, e.y + top * 0.5, e.z).addScaledVector(this.fwd, -0.5);
      d.scale.setScalar(girth * 1.25 * (still ? 1 : 1 + Math.sin(time * 3 + e.id) * 0.05) * k);
      d.updateMatrix();
      fx.put(FX.reticle, d.matrix, lin(TINT.paper));
    }
    if (tick < e.sunderUntil) {
      d.quaternion.copy(ctx.camera.quaternion);
      d.position
        .set(e.x, e.y + top * 0.72, e.z)
        .addScaledVector(this.right, -girth * 0.42)
        .addScaledVector(this.fwd, -0.4);
      d.scale.setScalar(Math.max(0.9, girth * 0.9) * k);
      d.updateMatrix();
      fx.put(FX.broken, d.matrix, lin(TINT.arcanePale));
    }
    let y = e.y + slot;
    if (tick < e.stunUntil) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + (still ? 0 : time * 2.2);
        d.position.set(e.x + Math.cos(a) * 0.24 * girth, y, e.z + Math.sin(a) * 0.24 * girth);
        d.rotation.set(0, a, 0);
        d.scale.setScalar(1.25 * k);
        d.updateMatrix();
        fx.put(FX.star, d.matrix, lin(TINT.sunCore));
      }
      y += 0.2;
    }
    if (tick < e.hexUntil) {
      d.position.set(e.x, y + 0.04, e.z);
      d.rotation.set(0.6, still ? 0.6 : time * 1.6 + e.id, 0.6);
      d.scale.setScalar(1.25 * k);
      d.updateMatrix();
      fx.put(FX.cube, d.matrix, lin(TINT.arcane));
      y += 0.24;
    }
    if (tick < e.ampUntil || tick < e.vulnUntil) {
      d.quaternion.copy(ctx.camera.quaternion);
      d.position
        .set(e.x, y + 0.06 + (still ? 0 : Math.sin(time * 3 + e.id) * 0.03), e.z)
        .addScaledVector(this.fwd, -0.3);
      d.scale.setScalar(1.5 * k);
      d.updateMatrix();
      fx.put(FX.chevron, d.matrix, lin(TINT.arcanePale));
    }
    d.rotation.set(0, 0, 0);
  }

  /** Draw everyone for this frame. Shadows and status marks go into the shared pools. */
  sync(dt: number): void {
    const { ctx, d } = this,
      sim = ctx.sim,
      soft = ctx.soft,
      time = ctx.time,
      still = ctx.settings.reducedMotion;
    this.counts.clear();
    this.nBar = 0;
    this.right.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
    ctx.camera.getWorldDirection(this.fwd);
    const lit = !!shadowTint(sim.world.id),
      ink = lin(SIGNAL.ink),
      pos = this.pos;
    const seen = new Set<number>();
    for (const e of sim.enemies) {
      if (e.dead) continue;
      sim.map.posAt(e.route, e.dist + 0.08, pos);
      // Half-way through a door the look-ahead is at the twin, a jump and not a direction: keep the heading.
      const jump = (pos.x - e.x) ** 2 + (pos.z - e.z) ** 2 > 1;
      const ang = jump ? (this.angOf[e.id & 1023] ?? 0) : Math.atan2(pos.x - e.x, pos.z - e.z);
      this.angOf[e.id & 1023] = ang;
      // Going in at one door and out of its twin: the walker dwindles to nothing and grows back.
      const door = e.flying ? 1 : sim.map.doorScale(e.route, e.dist);
      const frozen = sim.tick < e.frozenUntil,
        stunned = sim.tick < e.stunUntil;
      const walk = frozen || stunned ? 0 : e.dist * Math.PI * 2;
      // Newcomers ease in over a fifth of a second rather than blinking into being.
      const born = still ? 1 : outBack(clamp01((sim.tick - e.spawnTick) / 12), 1.2);
      let top: number, slot: number, girth: number;
      if (e.boss) {
        seen.add(e.id);
        const big = e.kind === 'boss';
        let b = this.bosses.get(e.id);
        if (!b) b = this.makeBoss(e, big);
        const winding = e.abilities.some((a) => a.windupUntil > sim.tick) ? 1 : 0;
        b.windup += (winding - b.windup) * (1 - Math.pow(0.0001, dt));
        b.x = e.x;
        b.y = e.y;
        b.z = e.z;
        b.group.position.set(e.x, e.y + (still ? 0 : Math.abs(Math.sin(walk * 0.5)) * 0.05), e.z);
        b.group.rotation.y = ang;
        // A boss module may make its body smaller or larger (`c.scale`): the Vanishing Point's two halves do.
        b.group.scale.setScalar(born * door * (e.c.scale || 1) * ctx.dyn);
        b.model.pose?.(b.parts, frozen ? 0 : (time * 0.5) % 1, b.windup);
        b.mat.color.set(frozen ? 0xbfe9ff : 0xffffff);
        top = big ? 2.3 : 1.4;
        slot = top + 0.35;
        girth = big ? 2.4 : 1.6;
      } else {
        const role = e.kind as Role,
          sz = SIZE[role];
        const bob = still
          ? 0
          : e.flying
            ? Math.sin(time * 3 + e.id) * 0.08
            : Math.abs(Math.sin(walk)) * (role === 'brute' ? 0.04 : 0.06);
        d.position.set(e.x, e.y + bob, e.z);
        d.rotation.set(0, ang, e.flying || frozen ? 0 : Math.sin(walk) * 0.08);
        d.scale.setScalar(born * door * ctx.dyn);
        this.put(
          role,
          frozen
            ? this.color.setRGB(0.75, 0.92, 1.25)
            : sim.tick < e.burnUntil
              ? this.color.setRGB(1.25, 0.85, 0.7)
              : sim.tick < e.soakedUntil
                ? this.color.setRGB(0.8, 0.9, 1.1)
                : this.color.setRGB(1, 1, 1),
        );
        this.bar(e, sz.bar, role === 'brute' ? 0.7 : 0.44);
        top = sz.top;
        slot = sz.bar + 0.14;
        girth = sz.girth;
      }
      this.status(e, top, slot, girth, ang);
      const gy = e.flying ? ctx.groundY(e.x, e.z) : e.y;
      d.position.set(e.x + (lit ? 0.08 : 0), gy + 0.02, e.z - (lit ? 0.04 : 0));
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(
        (lit ? 0.36 : 0.22) *
          (e.boss ? (e.kind === 'boss' ? 4 : 2.6) : e.kind === 'brute' ? 2 : e.flying ? 0.8 : 1) *
          born *
          door *
          ctx.dyn,
      );
      d.updateMatrix();
      if (lit) soft.shadow(d.matrix, ink, 0.256);
      else soft.put(SOFT.disc, d.matrix, ink, 0.16);
    }
    this.syncCorpses(dt);
    this.syncBosses(dt, seen);
    for (const role of ROLE_ORDER) {
      const m = this.roleMesh.get(role)!;
      m.count = this.counts.get(role) ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const h of this.hulls) h.hull.count = h.of.count;
    this.bars.count = this.nBar;
    this.bars.instanceMatrix.needsUpdate = true;
    if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
  }

  private syncCorpses(dt: number): void {
    const { ctx, d, fxs } = this,
      white = this.color.setRGB(1, 1, 1);
    for (const c of this.corpses) {
      if (!c.live) continue;
      const pre = PRELUDE[c.role];
      c.t += dt;
      if (c.t >= pre) {
        c.live = false;
        this.breakUp(c);
        continue;
      }
      const u = c.t / pre;
      d.position.set(c.x, c.y, c.z);
      d.rotation.set(0, c.ang, 0);
      d.scale.setScalar(ctx.dyn);
      switch (c.role) {
        case 'runner':
          // Puffs up like a paper bag before it pops.
          d.scale.setScalar((1 + 0.3 * outCubic(u)) * ctx.dyn);
          break;
        case 'soldier':
          // Sinks to its knees and bows.
          d.position.y -= 0.16 * smooth(u);
          d.rotation.x = 0.55 * smooth(u);
          break;
        case 'shieldbearer':
          d.rotation.x = -0.4 * smooth(u);
          break;
        case 'flyer': {
          // Spirals down to the ground trailing a ribbon.
          const a = u * Math.PI * 3,
            r = 0.28 * (1 - u * 0.5);
          d.position.set(c.x + Math.cos(a) * r, c.y - 0.75 * inQuad(u), c.z + Math.sin(a) * r);
          d.rotation.set(0.5 * u, c.ang + a, 0.9 * u);
          if (ctx.settings.theatre !== 'minimal' && Math.random() < 0.6)
            fxs.spawn(
              d.position.x,
              d.position.y + 0.4,
              d.position.z,
              0,
              0.1,
              0,
              0.45,
              0.7,
              lin(fxs.blood),
              K.ribbon,
            );
          break;
        }
        case 'brute':
          // Topples forward like a felled block.
          d.rotation.x = (Math.PI / 2) * inCubic(u);
          break;
      }
      this.put(c.role, white);
    }
  }

  private makeBoss(e: Enemy, big: boolean): BossView {
    // A boss on a practice stage is a visitor: it is built in the colours of the island it comes from.
    const pal = this.ctx.sim.practice ? (practiceBoss(e.boss!.id)?.palette ?? this.ctx.pal) : this.ctx.pal;
    const model = bossModel(e.boss!.id, pal, big);
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const parts: Record<string, THREE.Mesh> = {};
    const names = Object.keys(model.parts),
      rest = new Float32Array(names.length * 3);
    names.forEach((name, i) => {
      const p = model.parts[name]!;
      shadeModel(p.geo, shadowTint(this.ctx.sim.world.id));
      const m = new THREE.Mesh(p.geo.build(), mat);
      m.position.set(p.x, p.y, p.z);
      rest.set([p.x, p.y, p.z], i * 3);
      group.add(m);
      if (this.lineMat) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), this.lineMat));
      parts[name] = m;
    });
    this.scene.add(group);
    const b: BossView = { group, model, parts, mat, windup: 0, big, dying: 0, x: e.x, y: e.y, z: e.z, rest };
    this.bosses.set(e.id, b);
    return b;
  }

  private syncBosses(dt: number, seen: Set<number>): void {
    const { ctx, fxs } = this,
      minimal = ctx.settings.theatre === 'minimal';
    for (const [id, b] of this.bosses) {
      if (seen.has(id)) continue;
      const span = ctx.settings.reducedMotion ? 0.25 : 1.1;
      if (b.dying > 0 && b.dying < span) {
        // Seams glow and the parts drift apart before the body gives way.
        b.dying += dt;
        const u = clamp01(b.dying / span),
          glow = 1 + 0.9 * smooth(u);
        b.mat.color.setRGB(glow, glow, glow);
        if (!ctx.settings.reducedMotion) {
          let i = 0;
          for (const m of Object.values(b.parts)) {
            const rx = b.rest[i * 3]!,
              ry = b.rest[i * 3 + 1]!,
              rz = b.rest[i * 3 + 2]!,
              l = Math.hypot(rx, ry - 0.8, rz) || 1;
            m.position.set(
              rx + (rx / l) * 0.3 * inQuad(u),
              ry + ((ry - 0.8) / l) * 0.3 * inQuad(u) + 0.12 * u,
              rz + (rz / l) * 0.3 * inQuad(u),
            );
            i++;
          }
        }
        b.group.scale.setScalar(ctx.dyn);
        continue;
      }
      if (b.dying > 0) {
        const k = b.big ? 1 : 0.6,
          y = b.y + (b.big ? 1.2 : 0.8);
        fxs.burst(b.x, y, b.z, Math.round(40 * k), ctx.pal.enemy, 4, 1.7, 2.6, K.chunk);
        fxs.burst(b.x, y, b.z, Math.round(14 * k), ctx.pal.enemyTrim, 3.4, 1.6, 2, K.chunk);
        if (!minimal)
          fxs.burst(
            b.x,
            y,
            b.z,
            Math.round(30 * k),
            fxs.blood,
            4,
            1.4,
            1.4,
            ctx.settings.theatre === 'petals' ? K.petal : K.ribbon,
          );
        fxs.ring(b.x, b.y, b.z, 0.5, 4.5 * k, 0.8, ctx.pal.accent, 0.6);
        ctx.kick(0.035);
      }
      this.scene.remove(b.group);
      for (const m of Object.values(b.parts)) {
        m.geometry.dispose();
        for (const l of m.children) if (l instanceof THREE.LineSegments) l.geometry.dispose();
      }
      b.mat.dispose();
      this.bosses.delete(id);
      this.bossGone = true;
    }
  }

  /** Hide the bosses at once (the stage is falling away). */
  hideBosses(): void {
    for (const b of this.bosses.values()) b.group.visible = false;
  }

  dispose(): void {
    for (const b of this.bosses.values()) b.mat.dispose();
  }
}
