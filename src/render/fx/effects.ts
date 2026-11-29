import * as THREE from 'three';
import { mixHex, shiftHex, SIGNAL, type RGB } from '../color';
import type { Projectile, SimEvent } from '../../sim/types';
import { PETALS, QUALITY, TINT, type Ctx } from './ctx';
import { bump, clamp01, hash2, outCubic, outQuad, smooth } from './ease';
import { lin } from './pool';
import { FX, SOFT } from './shapes';

/** Particle kinds. Each has a shape, a gravity and a way of turning. */
export const K = {
  shard: 0,
  chunk: 1,
  ribbon: 2,
  mote: 3,
  petal: 4,
  coin: 5,
  drop: 6,
  paper: 7,
  spark: 8,
  flame: 9,
  arrow: 10,
  shield: 11,
} as const;
const K_SHAPE = [
  FX.shard,
  FX.chunk,
  FX.ribbon,
  FX.star,
  FX.petal,
  FX.coin,
  FX.drop,
  FX.wedge,
  FX.star,
  FX.flame,
  FX.arrow,
  FX.shield,
];
const K_GRAV = [9, 9, 5, 0, 1.3, 0, 9, 2.4, 0, -0.5, 0, 7];

const RINGS = 64,
  STAINS = 60,
  BOLTS = 40,
  BOLT_PTS = 9,
  BEAMS = 48,
  SWEEPS = 6,
  TELEGRAPHS = 6;

interface Ring {
  x: number;
  y: number;
  z: number;
  r0: number;
  r1: number;
  t: number;
  life: number;
  delay: number;
  op: number;
  c: RGB;
  shape: number;
}
interface Bolt {
  pts: Float32Array;
  n: number;
  t: number;
  life: number;
  thick: number;
  c: RGB;
}
interface Beam {
  tower: number;
  x: number;
  z: number;
  sx: number;
  sz: number;
  ramp: number;
  t: number;
  split: boolean;
}
interface Sweep {
  kind: 'nova' | 'tsunami';
  tower: number;
  start: number;
  ticks: number;
}
interface Telegraph {
  id: number;
  t: number;
  life: number;
}
interface Running {
  id: number;
  x: number;
  z: number;
  t: number;
  life: number;
  draw: Lasting;
}

/** Draws something for a while at a point (which follows enemy `id` when one was given); `u` runs 0..1. */
export type Lasting = (fx: Effects, ctx: Ctx, x: number, y: number, z: number, u: number, dt: number) => void;
/** Reacts to one named `fx` event. `y` is the ground height at the event. */
export type FxHandler = (fx: Effects, ctx: Ctx, e: SimEvent, y: number) => void;

const REGISTRY = new Map<string, FxHandler>();
/**
 * Give a named `fx` event its own picture. Other event types use a prefixed name: `telegraph:<ability>` and
 * `ability:<ability>` replace the stock boss wind-up and release, and `stageEventWarn:<name>` and
 * `stageEvent:<name>` draw a world's stage event. World-specific effects (boss abilities, stage events) register
 * here from their own module (see ./bosses.ts) instead of growing the switch below; an fx nobody has
 * registered still draws a plain ring when it carries a radius.
 */
export function registerFx(name: string, handler: FxHandler): void {
  REGISTRY.set(name, handler);
}

/**
 * Everything short-lived on the stage: sparks, ribbons, rings, ink stains, lightning, beams and the sweeps
 * of the great powers. It turns simulation events into pictures and never reaches back into the simulation.
 * Nothing here owns a mesh; it all goes through the two shared instanced pools.
 */
export class Effects {
  private max: number;
  private pp: Float32Array;
  private pv: Float32Array;
  private pc: Float32Array;
  private pl: Float32Array;
  private pm: Float32Array;
  private ps: Float32Array;
  private pk: Uint8Array;
  private pHead = 0;
  private rings: Ring[] = [];
  private stainT = new Float32Array(STAINS);
  private stainP = new Float32Array(STAINS * 4);
  private stainHead = 0;
  private bolts: Bolt[] = [];
  private boltHead = 0;
  private beams: Beam[] = [];
  private sweeps: Sweep[] = [];
  private telegraphs: Telegraph[] = [];
  private running: Running[] = [];
  private hits = 0;
  private petalsUntil = 0;
  private petalX = 0;
  private petalZ = 0;
  private swarmUntil = 0;
  private stormUntil = 0;
  private d = new THREE.Object3D();
  /** A spare transform for registered effects to compose matrices with. */
  get scratch(): THREE.Object3D {
    return this.d;
  }
  private tmp: RGB = [0, 0, 0];
  private pos = { x: 0, y: 0, z: 0 };
  private shotStart = new Map<number, number>();

  constructor(private ctx: Ctx) {
    this.max = QUALITY[ctx.settings.quality].particles;
    this.pp = new Float32Array(this.max * 3);
    this.pv = new Float32Array(this.max * 3);
    this.pc = new Float32Array(this.max * 3);
    this.pl = new Float32Array(this.max);
    this.pm = new Float32Array(this.max);
    this.ps = new Float32Array(this.max);
    this.pk = new Uint8Array(this.max);
    for (let i = 0; i < RINGS; i++)
      this.rings.push({
        x: 0,
        y: 0,
        z: 0,
        r0: 0,
        r1: 0,
        t: 1,
        life: 0,
        delay: 0,
        op: 0,
        c: [1, 1, 1],
        shape: 0,
      });
    for (let i = 0; i < BOLTS; i++)
      this.bolts.push({ pts: new Float32Array(BOLT_PTS * 3), n: 0, t: 1, life: 0, thick: 0, c: [1, 1, 1] });
    for (let i = 0; i < BEAMS; i++)
      this.beams.push({ tower: -1, x: 0, z: 0, sx: 0, sz: 0, ramp: 0, t: 1, split: false });
    this.d.rotation.order = 'YXZ';
  }

  // ───────────────────────────── emitters ─────────────────────────────

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    c: RGB,
    kind: number,
  ): void {
    const i = this.pHead,
      j = i * 3;
    this.pHead = (this.pHead + 1) % this.max;
    this.pp[j] = x;
    this.pp[j + 1] = y;
    this.pp[j + 2] = z;
    this.pv[j] = vx;
    this.pv[j + 1] = vy;
    this.pv[j + 2] = vz;
    this.pc[j] = c[0];
    this.pc[j + 1] = c[1];
    this.pc[j + 2] = c[2];
    this.pl[i] = life;
    this.pm[i] = life;
    this.ps[i] = size;
    this.pk[i] = kind;
  }

  /** `n` particles thrown outward and upward from a point. `up` scales the vertical throw. */
  burst(
    x: number,
    y: number,
    z: number,
    n: number,
    hex: string,
    speed: number,
    life: number,
    size: number,
    kind: number = K.shard,
    up = 1,
  ): void {
    const c = lin(hex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        s = speed * (0.4 + Math.random() * 0.8);
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * s,
        (0.6 + Math.random()) * speed * up,
        Math.sin(a) * s,
        life * (0.7 + Math.random() * 0.6),
        size * (0.7 + Math.random() * 0.6),
        c,
        kind,
      );
    }
  }

  /** Motes that drift gently upward inside a column: upgrades, powers, things that glow. */
  rise(
    x: number,
    y: number,
    z: number,
    n: number,
    hex: string,
    radius: number,
    height: number,
    life = 1,
  ): void {
    const c = lin(hex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        r = radius * Math.sqrt(Math.random());
      this.spawn(
        x + Math.cos(a) * r,
        y + Math.random() * height * 0.5,
        z + Math.sin(a) * r,
        0,
        (height / life) * (0.5 + Math.random() * 0.5),
        0,
        life * (0.7 + Math.random() * 0.5),
        0.5 + Math.random() * 0.4,
        c,
        K.mote,
      );
    }
  }

  /** A flat ring on the ground easing from radius r0 to r1 while it fades. */
  ring(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    life: number,
    hex: string,
    opacity = 0.5,
    delay = 0,
    shape: number = SOFT.ring,
  ): void {
    let r = this.rings[0]!;
    for (const q of this.rings) {
      if (q.t >= q.life + q.delay) {
        r = q;
        break;
      }
      if (q.life + q.delay - q.t < r.life + r.delay - r.t) r = q;
    }
    r.x = x;
    r.y = y + 0.06;
    r.z = z;
    r.r0 = r0;
    r.r1 = r1;
    r.t = 0;
    r.life = life;
    r.delay = delay;
    r.op = opacity;
    r.c = lin(hex);
    r.shape = shape;
  }

  /** An ink stain (or a scatter of petals) that soaks into the tile and fades over 8 s (§5.7). */
  stain(x: number, y: number, z: number, size: number): void {
    if (this.ctx.settings.theatre === 'minimal') return;
    const i = this.stainHead;
    this.stainHead = (this.stainHead + 1) % STAINS;
    this.stainT[i] = 8;
    this.stainP.set([x, y + 0.02, z, size], i * 4);
  }

  /** A jagged bolt between two points that thins away. */
  bolt(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    thick: number,
    life: number,
    hex: string,
  ): void {
    const b = this.bolts[this.boltHead]!;
    this.boltHead = (this.boltHead + 1) % BOLTS;
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const n = Math.max(3, Math.min(BOLT_PTS - 1, Math.ceil(len * 2.4)));
    const jag = this.ctx.settings.reducedMotion ? 0 : Math.min(0.2, len * 0.09);
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        j = i === 0 || i === n ? 0 : jag;
      b.pts[i * 3] = x0 + (x1 - x0) * f + (Math.random() - 0.5) * 2 * j;
      b.pts[i * 3 + 1] = y0 + (y1 - y0) * f + (Math.random() - 0.5) * 2 * j;
      b.pts[i * 3 + 2] = z0 + (z1 - z0) * f + (Math.random() - 0.5) * 2 * j;
    }
    b.n = n;
    b.t = 0;
    b.life = life;
    b.thick = thick;
    b.c = lin(hex);
  }

  /** Keep drawing `draw` for `seconds`, at a fixed point or following enemy `id` (pass -1 for none). */
  during(seconds: number, id: number, x: number, z: number, draw: Lasting): void {
    if (this.running.length >= 24) this.running.shift();
    this.running.push({ id, x, z, t: 0, life: Math.max(0.05, seconds), draw });
  }

  /** A glyph from the solid shapes turned to face the camera. */
  card(shape: number, x: number, y: number, z: number, scale: number, hex: string): void {
    const d = this.d;
    d.quaternion.copy(this.ctx.camera.quaternion);
    d.position.set(x, y, z);
    d.scale.setScalar(scale * this.ctx.dyn);
    d.updateMatrix();
    this.ctx.fx.put(shape, d.matrix, lin(hex));
    d.rotation.set(0, 0, 0);
  }

  /** The colour blood is drawn in under the current Theatre setting. */
  get blood(): string {
    return this.ctx.settings.theatre === 'full'
      ? SIGNAL.vermilion
      : PETALS[Math.floor(Math.random() * PETALS.length)]!;
  }

  /** Petals in the world's accent colour drifting down around a point for a while. */
  petals(x: number, z: number, seconds: number): void {
    this.petalsUntil = this.ctx.time + seconds;
    this.petalX = x;
    this.petalZ = z;
  }

  // ───────────────────────────── events ─────────────────────────────

  handle(events: SimEvent[]): void {
    const { ctx } = this,
      pal = ctx.pal,
      minimal = ctx.settings.theatre === 'minimal';
    for (const e of events) {
      const y = ctx.groundY(e.x, e.z);
      switch (e.type) {
        case 'hit':
          if (!minimal && this.hits++ < 6) this.burst(e.x, y + 0.4, e.z, 2, this.blood, 1.6, 0.35, 0.5);
          break;
        case 'bossDied':
          this.stain(e.x, y, e.z, 3.4);
          this.petals(e.x, e.z, 5);
          break;
        case 'bossTelegraph': {
          const own = REGISTRY.get('telegraph:' + e.s);
          if (own) {
            own(this, ctx, e, y);
            break;
          }
          const t =
            this.telegraphs.find((q) => q.t >= q.life) ??
            (this.telegraphs.length < TELEGRAPHS
              ? this.telegraphs[this.telegraphs.push({ id: 0, t: 0, life: 0 }) - 1]!
              : this.telegraphs[0]!);
          t.id = e.id;
          t.t = 0;
          t.life = Math.max(0.3, e.v);
          break;
        }
        case 'bossAbility': {
          const tg = this.telegraphs.find((q) => q.id === e.id && q.t < q.life);
          if (tg) tg.t = tg.life;
          const own = REGISTRY.get('ability:' + e.s);
          if (own) {
            own(this, ctx, e, y);
            break;
          }
          if (e.s.startsWith('cancel:')) this.burst(e.x, y + 1.2, e.z, 8, TINT.icePale, 2, 0.5, 0.8, K.paper);
          else this.ring(e.x, y, e.z, 0.6, 2.6, 0.55, SIGNAL.vermilion, 0.55);
          break;
        }
        case 'leak':
          this.ring(
            ctx.map.monument.x,
            ctx.map.monument.y,
            ctx.map.monument.z,
            0.4,
            1.7,
            0.6,
            SIGNAL.vermilion,
            0.6,
          );
          this.ring(
            ctx.map.monument.x,
            ctx.map.monument.y,
            ctx.map.monument.z,
            0.4,
            1.2,
            0.6,
            SIGNAL.vermilion,
            0.4,
            0.12,
            SOFT.ringThin,
          );
          break;
        case 'towerPlaced':
          this.ring(e.x, y, e.z, 0.25, 0.95, 0.45, TINT.dust, 0.55);
          this.burst(e.x, y + 0.05, e.z, 6, TINT.dust, 1.1, 0.45, 0.7, K.chunk, 0.5);
          break;
        case 'towerUpgraded':
          this.ring(e.x, y, e.z, 0.3, 0.9, 0.5, pal.accent, 0.5);
          this.rise(e.x, y + 0.2, e.z, 9, pal.accent, 0.35, 1.5, 0.9);
          break;
        case 'powerChosen': {
          const hex = e.s === 'active' ? SIGNAL.gold : SIGNAL.starlight;
          this.ring(e.x, y, e.z, 0.3, 1.5, 0.7, hex, 0.7);
          this.ring(e.x, y, e.z, 0.3, 1.1, 0.7, hex, 0.5, 0.15, SOFT.ringThin);
          this.rise(e.x, y + 0.2, e.z, 16, hex, 0.45, 2, 1.2);
          break;
        }
        case 'towerSold':
          this.ring(e.x, y, e.z, 0.8, 0.2, 0.4, TINT.dust, 0.5);
          this.burst(e.x, y + 0.2, e.z, 7, TINT.dust, 1.3, 0.5, 0.8, K.chunk, 0.6);
          for (let i = 0; i < 3; i++)
            this.spawn(
              e.x + (i - 1) * 0.16,
              y + 0.5 + i * 0.1,
              e.z,
              0,
              1.1,
              0,
              0.8 + i * 0.1,
              0.9,
              lin(SIGNAL.gold),
              K.coin,
            );
          break;
        case 'powerUsed':
          this.ring(e.x, y, e.z, 0.5, 2.4, 0.8, SIGNAL.gold, 0.7);
          this.rise(e.x, y + 0.3, e.z, 12, SIGNAL.gold, 0.5, 2.2, 1.1);
          break;
        case 'powerReady':
          this.ring(e.x, y, e.z, 1.3, 0.6, 0.7, SIGNAL.gold, 0.45, 0, SOFT.ringThin);
          break;
        case 'towerDisabled':
          this.ring(e.x, y, e.z, 1.2, 0.5, 0.5, e.s === 'frozen' ? TINT.icePale : TINT.sand, 0.6);
          break;
        case 'towerFreed':
          this.burst(e.x, y + 0.6, e.z, 9, TINT.icePale, 1.8, 0.5, 0.8);
          break;
        case 'coins':
          if (e.x || e.z) this.spawn(e.x, y + 0.7, e.z, 0, 0.9, 0, 0.95, 1, lin(SIGNAL.gold), K.coin);
          break;
        case 'egg':
          this.burst(e.x, y + 0.4, e.z, 14, SIGNAL.starlight, 1.2, 1, 0.6, K.spark);
          this.ring(e.x, y, e.z, 0.1, 0.8, 0.6, SIGNAL.starlight, 0.6, 0, SOFT.ringThin);
          break;
        case 'spell':
          this.ring(
            e.x,
            y,
            e.z,
            0.3,
            e.s === 'gust' ? 2.5 : e.s === 'fallingStar' ? 1.8 : 9,
            0.7,
            SIGNAL.starlight,
            0.7,
          );
          if (e.s === 'fallingStar') {
            this.bolt(e.x + 1.5, y + 7, e.z + 1.5, e.x, y + 0.1, e.z, 0.1, 0.35, SIGNAL.starlight);
            this.burst(e.x, y + 0.2, e.z, 12, SIGNAL.starlight, 2.4, 0.6, 0.8, K.spark);
            ctx.kick(0.02);
          } else if (e.s === 'gust')
            this.burst(e.x, y + 0.4, e.z, 12, TINT.paper, 2.6, 0.8, 0.9, K.paper, 0.4);
          break;
        case 'champion':
          this.ring(e.x, y, e.z, 0.2, 1.4, 0.7, pal.accent, 0.6);
          this.rise(e.x, y, e.z, 10, pal.accent, 0.4, 1.6, 0.9);
          break;
        case 'championEnd':
          this.burst(e.x, y + 0.6, e.z, 10, pal.accent, 1.2, 0.7, 0.7, K.petal, 0.6);
          break;
        case 'secondWind': {
          const m = ctx.map.monument;
          this.ring(m.x, m.y, m.z, 0.5, 6, 1.2, SIGNAL.starlight, 0.7);
          this.rise(m.x, m.y + 0.5, m.z, 20, SIGNAL.starlight, 0.8, 3, 1.4);
          break;
        }
        case 'victory': {
          const m = ctx.map.monument;
          this.petals(m.x, m.z, 4);
          break;
        }
        case 'fire':
          this.fire(e, y);
          break;
        case 'stageEventWarn':
        case 'stageEvent':
          REGISTRY.get(e.type + ':' + e.s)?.(this, ctx, e, y);
          break;
        case 'fx':
          this.fxEvent(e, y);
          break;
      }
    }
  }

  /** The muzzle side of an attack: what the tower itself does when it fires. */
  private fire(e: SimEvent, y: number): void {
    const { ctx } = this,
      t = ctx.sim.tower(e.id);
    switch (e.s) {
      case 'frost': {
        if (e.v >= 2) {
          // A Fishing boat's net (decision 39): it lands wide and draws tight, pale as rope; an iced one glitters.
          // Rope-coloured, so it shows on pale ground and dark alike: a rim and the rounds of mesh inside it.
          this.ring(e.x, y, e.z, e.x2, e.x2 * 0.4, 0.8, TINT.rope, 0.85);
          for (let i = 1; i <= 3; i++)
            this.ring(e.x, y, e.z, (e.x2 * i) / 4, (e.x2 * i) / 10, 0.8, TINT.rope, 0.7, 0, SOFT.ringThin);
          if (t) this.rise(t.cx, ctx.towerTop(e.id) - 0.3, t.cz, 2, TINT.rope, 0.2, 0.5, 0.5);
          if (e.v === 3) this.burst(e.x, y + 0.6, e.z, 8, TINT.icePale, 1.8, 0.5, 0.7, K.spark, 0.3);
          break;
        }
        this.ring(e.x, y, e.z, 0.3, e.x2, 0.55, TINT.ice, e.v ? 0.8 : 0.4);
        if (e.v) {
          this.ring(e.x, y, e.z, 0.2, e.x2 * 0.8, 0.6, TINT.icePale, 0.7, 0.08, SOFT.ringThin);
          this.burst(e.x, y + 0.9, e.z, 10, TINT.icePale, 2.2, 0.55, 0.8, K.spark, 0.3);
        } else this.rise(e.x, y + 0.1, e.z, 3, TINT.icePale, e.x2 * 0.7, 0.5, 0.7);
        break;
      }
      case 'catapult':
        if (t)
          this.burst(t.cx, ctx.groundY(t.x, t.z) + 0.5, t.cz, 3, TINT.dust, 0.8, 0.35, 0.6, K.chunk, 0.5);
        break;
      case 'sun': {
        if (!t) break;
        this.beam(e.id, e.x, e.z, e.v, false);
        break;
      }
      case 'storm': {
        const top = ctx.towerTop(e.id);
        if (t && !Number.isNaN(top))
          this.burst(t.cx, top, t.cz, 3, TINT.stormCore, 1.1, 0.25, 0.5, K.spark, 0.2);
        break;
      }
      case 'bell':
        if (t) this.rise(t.cx, ctx.towerTop(e.id) - 0.3, t.cz, 3, ctx.pal.accent, 0.25, 0.6, 0.6);
        break;
      case 'tide': {
        const w = shiftHex(ctx.pal.water, 0.12);
        this.ring(e.x, y, e.z, 0.9, e.x2, 0.9, w, 0.55);
        this.ring(e.x, y, e.z, 0.7, e.x2 * 0.92, 0.9, TINT.foam, 0.6, 0.1, SOFT.ringThin);
        this.splashPath(e.x, e.z, e.x2, 10);
        break;
      }
      case 'hourglass': {
        const top = ctx.towerTop(e.id);
        if (t && !Number.isNaN(top)) this.rise(t.cx, top - 0.5, t.cz, 5, TINT.sand, 0.2, 0.7, 0.6);
        break;
      }
    }
  }

  private fxEvent(e: SimEvent, y: number): void {
    const { ctx } = this,
      pal = ctx.pal;
    const custom = REGISTRY.get(e.s);
    if (custom) {
      custom(this, ctx, e, y);
      return;
    }
    switch (e.s) {
      case 'stoneImpact':
        this.ring(e.x, y, e.z, 0.2, e.v, 0.45, pal.cliff, 0.6);
        this.burst(e.x, y + 0.1, e.z, 8, pal.cliff, 2, 0.5, 1, K.chunk);
        this.burst(e.x, y + 0.1, e.z, 4, TINT.dust, 0.9, 0.6, 0.9, K.mote, 0.4);
        ctx.kick(0.012);
        break;
      case 'fragment':
        this.burst(e.x, y + 0.1, e.z, 3, pal.cliff, 1.4, 0.4, 0.8, K.chunk);
        break;
      case 'arrowstorm':
        this.ring(e.x, y, e.z, e.v * 0.92, e.v, 6, SIGNAL.gold, 0.5, 0, SOFT.ringThin);
        this.ring(e.x, y, e.z, 0.3, e.v, 0.7, SIGNAL.gold, 0.6);
        break;
      case 'arrowstormHit':
        // An arrow drops in from the sky and lands on the spot a moment later.
        this.spawn(
          e.x + 0.5,
          y + 3.2,
          e.z + 0.5,
          -0.5 / 0.2,
          -3.1 / 0.2,
          -0.5 / 0.2,
          0.2,
          1,
          lin(shiftHex(pal.cliff, -0.3)),
          K.arrow,
        );
        this.burst(e.x, y + 0.08, e.z, 1, TINT.dust, 0.6, 0.3, 0.6, K.chunk, 0.5);
        break;
      case 'absoluteZero':
        // Island-wide powers sweep one thin pale ring across the island. A ring's band grows with its radius,
        // so the old 30-unit ones laid a stripe several tiles wide over the whole fight.
        this.ring(e.x, y, e.z, 0.5, 13, 1.3, TINT.icePale, 0.45, 0, SOFT.ringThin);
        this.ring(e.x, y, e.z, 0.5, 9, 1.3, TINT.ice, 0.3, 0.15, SOFT.ringThin);
        this.rise(e.x, y + 0.5, e.z, 24, TINT.icePale, 6, 2.5, 1.6);
        break;
      case 'mountainfall':
        this.ring(e.x, y, e.z, 0.3, 2.2, 0.6, pal.cliff, 0.7);
        this.burst(e.x, y + 0.1, e.z, 14, pal.cliff, 2.6, 0.7, 1.3, K.chunk);
        ctx.kick(0.03);
        break;
      case 'hexBurst':
        this.ring(e.x, y, e.z, 0.1, 1, 0.45, TINT.arcane, 0.7);
        this.burst(e.x, y + 0.4, e.z, 8, TINT.arcanePale, 1.8, 0.5, 0.8, K.spark, 0.5);
        break;
      case 'championHit':
        this.ring(e.x, y, e.z, 0.1, 1.2, 0.3, pal.accent, 0.6);
        break;
      case 'swept':
        this.burst(e.x, y + 0.2, e.z, 9, shiftHex(pal.water, 0.1), 2, 0.6, 1, K.drop);
        this.ring(e.x, y, e.z, 0.15, 0.7, 0.5, TINT.foam, 0.6, 0, SOFT.ringThin);
        break;
      case 'parry':
        this.burst(e.x, y + 0.6, e.z, 3, '#DFE3E6', 2, 0.3, 0.6, K.spark);
        break;
      case 'chain':
      case 'zap': {
        // The first link leaves the spire's tip; later links run from chest to chest.
        const first = e.s === 'zap' || e.v === 0;
        const top = first ? this.spireTop(e.x, e.z) : y + 0.55;
        const y2 = ctx.groundY(e.x2, e.z2) + 0.5;
        this.bolt(e.x, top, e.z, e.x2, y2, e.z2, e.s === 'zap' ? 0.04 : 0.06, 0.26, TINT.stormCore);
        this.bolt(e.x, top, e.z, e.x2, y2, e.z2, e.s === 'zap' ? 0.09 : 0.13, 0.2, TINT.storm);
        this.burst(e.x2, y2, e.z2, 2, TINT.storm, 1.4, 0.25, 0.5, K.spark, 0.4);
        break;
      }
      case 'heavensVerdict':
        this.ring(e.x, y, e.z, 0.5, 10, 1.4, SIGNAL.gold, 0.35, 0, SOFT.ringThin);
        this.stormUntil = ctx.time + e.v;
        break;
      case 'verdictBolt':
        this.bolt(e.x + 0.6, y + 9, e.z + 0.6, e.x, y + 0.2, e.z, 0.09, 0.4, TINT.stormCore);
        this.bolt(e.x + 0.6, y + 9, e.z + 0.6, e.x, y + 0.2, e.z, 0.2, 0.3, TINT.storm);
        this.ring(e.x, y, e.z, 0.15, 1.1, 0.45, TINT.storm, 0.7);
        this.burst(e.x, y + 0.3, e.z, 6, TINT.stormCore, 2.2, 0.35, 0.7, K.spark, 0.5);
        ctx.kick(0.012);
        break;
      case 'beamSplit':
        this.beam(e.id, e.x, e.z, e.v, true);
        break;
      case 'supernova':
        this.sweep('nova', e.id, e.v);
        this.ring(e.x, y, e.z, 0.4, 2.2, 0.8, TINT.sun, 0.7);
        break;
      case 'supernovaHit':
        this.burst(e.x, y + 0.4, e.z, 5, TINT.ember, 1.5, 0.5, 0.8, K.flame, 0.6);
        this.ring(e.x, y, e.z, 0.1, 0.7, 0.35, TINT.sun, 0.7);
        break;
      case 'rewind':
        this.ring(e.x, y, e.z, 1, 0.15, 0.5, TINT.sand, 0.7);
        this.ring(e.x, y, e.z, 0.7, 0.1, 0.5, TINT.sand, 0.5, 0.1, SOFT.ringThin);
        this.rise(e.x, y + 0.1, e.z, 5, TINT.sand, 0.3, 0.9, 0.6);
        break;
      case 'yesterday':
        this.ring(e.x, y, e.z, 10, 0.6, 1.1, SIGNAL.gold, 0.35, 0, SOFT.ringThin);
        this.ring(e.x, y, e.z, 12, 0.6, 1.1, TINT.sand, 0.5, 0.15);
        for (const o of ctx.sim.enemies)
          if (!o.dead) this.ring(o.x, ctx.groundY(o.x, o.z), o.z, 0.9, 0.15, 0.6, TINT.sand, 0.6);
        break;
      case 'orbHit':
        this.ring(e.x, y, e.z, 0.1, 0.55, 0.35, TINT.arcane, 0.7, 0, SOFT.ringThin);
        this.burst(e.x, y + 0.5, e.z, 3, TINT.arcanePale, 1.2, 0.35, 0.6, K.spark, 0.5);
        break;
      case 'unmaking':
        this.ring(e.x, y, e.z, e.x2 || 4, 0.4, 0.8, TINT.arcane, 0.7);
        this.ring(e.x, y, e.z, 0.5, 2, 0.6, SIGNAL.gold, 0.5, 0, SOFT.ringThin);
        break;
      case 'unmade':
        // The enemy comes apart upward, as if erased from the page.
        this.rise(e.x, y + 0.1, e.z, e.v ? 22 : 12, TINT.arcanePale, e.v ? 0.6 : 0.25, e.v ? 2.4 : 1.4, 0.9);
        this.ring(e.x, y, e.z, e.v ? 1.4 : 0.6, 0.1, 0.5, TINT.arcane, 0.7, 0, SOFT.ringThin);
        break;
      case 'toll':
        for (let i = 0; i < 3; i++)
          this.ring(e.x, y, e.z, 0.4, e.x2 || 2.5, 0.9, pal.accent, 0.5 - i * 0.1, i * 0.16, SOFT.ringThin);
        break;
      case 'grandPeal':
        for (let i = 0; i < 3; i++)
          this.ring(e.x, y, e.z, 0.5, 11, 1.8, SIGNAL.gold, 0.4 - i * 0.08, i * 0.22, SOFT.ringThin);
        break;
      case 'tsunami':
        this.sweep('tsunami', e.id, 1.5);
        this.ring(e.x, y, e.z, 0.6, 3, 0.8, shiftHex(pal.water, 0.12), 0.6);
        break;
      case 'craneHit':
        this.burst(e.x, y + 0.5, e.z, 3, TINT.paper, 1.3, 0.45, 0.8, K.paper, 0.6);
        break;
      case 'murmuration':
        this.swarmUntil = ctx.time + e.v;
        this.ring(e.x, y, e.z, 0.5, 2.4, 0.8, SIGNAL.gold, 0.5, 0, SOFT.ringThin);
        break;
      default:
        if (e.x2 > 0) this.ring(e.x, y, e.z, 0.2, e.x2, 0.5, pal.accent, 0.5);
    }
  }

  /** Height of whatever tower stands at a point, for bolts that leave its tip. */
  private spireTop(x: number, z: number): number {
    const sim = this.ctx.sim,
      id = sim.towerAt(Math.round(x), Math.round(z));
    const top = id >= 0 ? this.ctx.towerTop(id) : NaN;
    return Number.isNaN(top) ? this.ctx.groundY(x, z) + 1.4 : top;
  }

  private beam(tower: number, x: number, z: number, ramp: number, split: boolean): void {
    let b = this.beams.find((q) => q.tower === tower && q.split === split && q.t < 0.3);
    if (!b) {
      b = this.beams.find((q) => q.t >= 0.3) ?? this.beams[0]!;
      b.tower = tower;
      b.split = split;
      b.sx = x;
      b.sz = z;
    }
    b.x = x;
    b.z = z;
    b.ramp = ramp;
    b.t = 0;
  }

  private sweep(kind: Sweep['kind'], tower: number, seconds: number): void {
    if (this.sweeps.length >= SWEEPS) this.sweeps.shift();
    this.sweeps.push({ kind, tower, start: this.ctx.sim.tick, ticks: Math.max(1, Math.round(seconds * 60)) });
  }

  /** Droplets thrown up from the path tiles inside a circle. */
  private splashPath(x: number, z: number, r: number, n: number): void {
    const { ctx } = this,
      c = lin(shiftHex(ctx.pal.water, 0.14));
    for (let i = 0, made = 0; i < n * 4 && made < n; i++) {
      const a = Math.random() * Math.PI * 2,
        d = r * Math.sqrt(Math.random());
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d,
        t = ctx.map.tile(Math.round(px), Math.round(pz));
      if (!t || (t.type !== 'PATH' && t.type !== 'ENTRANCE')) continue;
      made++;
      this.spawn(
        px,
        t.y + 0.05,
        pz,
        (Math.random() - 0.5) * 0.6,
        1.6 + Math.random(),
        (Math.random() - 0.5) * 0.6,
        0.55,
        0.9,
        c,
        K.drop,
      );
    }
  }

  // ───────────────────────────── drawing ─────────────────────────────

  /** Things that lie on the ground under everything else: stains. Call before shadows are drawn. */
  drawDecals(dt: number): void {
    const { ctx, d } = this,
      soft = ctx.soft;
    const full = ctx.settings.theatre === 'full';
    const ink = lin(full ? mixHex(SIGNAL.vermilion, SIGNAL.ink, 0.5) : PETALS[0]);
    d.rotation.set(0, 0, 0);
    for (let i = 0; i < STAINS; i++) {
      if (this.stainT[i]! <= 0) continue;
      this.stainT[i]! -= dt;
      const left = this.stainT[i]!,
        f = Math.max(0, left / 8),
        grow = outCubic(clamp01((8 - left) * 2.2));
      const x = this.stainP[i * 4]!,
        y = this.stainP[i * 4 + 1]!,
        z = this.stainP[i * 4 + 2]!,
        s = this.stainP[i * 4 + 3]! * 0.3 * grow * (0.7 + f * 0.3);
      const a = 0.42 * smooth(clamp01(f * 1.6)) * ctx.dyn;
      // One blot and two smaller lobes, so no two stains are the same circle.
      for (let k = 0; k < 3; k++) {
        const ang = hash2(i, k) * Math.PI * 2,
          off = k ? s * 0.75 : 0,
          sz = k ? s * (0.35 + hash2(k, i) * 0.3) : s;
        d.position.set(x + Math.cos(ang) * off, y + k * 0.001, z + Math.sin(ang) * off);
        d.scale.setScalar(sz);
        d.updateMatrix();
        soft.put(SOFT.disc, d.matrix, ink, a);
      }
    }
  }

  /** Projectiles in flight, each with its own model. */
  drawShots(): void {
    const { ctx, d } = this,
      fx = ctx.fx,
      time = ctx.time;
    const dark = lin(shiftHex(ctx.pal.cliff, -0.3)),
      stone = lin(ctx.pal.cliff),
      paper = lin(TINT.paper),
      orb = lin(TINT.arcane),
      orbPale = lin(TINT.arcanePale);
    for (const p of ctx.sim.projectiles) {
      if (p.dead) continue;
      const left = Math.hypot(p.tx - p.x, p.tz - p.z);
      let start = this.shotStart.get(p.id);
      if (start === undefined) {
        start = Math.max(left, 0.01);
        this.shotStart.set(p.id, start);
      }
      const f = 1 - Math.min(1, left / start);
      const lob = p.kind === 'stone' ? 2.2 : p.kind === 'crane' ? 0.5 : 0.3;
      const y = ctx.groundY(p.tx, p.tz) + 0.5 + (1 - f) * 0.9 + Math.sin(f * Math.PI) * lob;
      const slope = (-0.9 + Math.cos(f * Math.PI) * Math.PI * lob) / start;
      const yaw = Math.atan2(p.tx - p.x, p.tz - p.z);
      d.position.set(p.x, y, p.z);
      d.scale.setScalar(ctx.dyn);
      switch (p.kind) {
        case 'stone':
          d.rotation.set(time * 5 + p.id, yaw, 0);
          d.updateMatrix();
          fx.put(FX.stone, d.matrix, stone);
          break;
        case 'orb':
          d.rotation.set(time * 2 + p.id, time * 3, 0);
          d.updateMatrix();
          fx.put(FX.orb, d.matrix, orb);
          d.scale.setScalar(0.3 * ctx.dyn);
          d.updateMatrix();
          ctx.soft.put(SOFT.glow, d.matrix, orbPale, 0.3);
          if (!ctx.settings.reducedMotion && Math.random() < 0.3)
            this.spawn(p.x, y, p.z, 0, 0.1, 0, 0.4, 0.45, orbPale, K.mote);
          break;
        case 'crane':
          this.crane(p.x, y, p.z, yaw, 1, time * 16 + p.id, paper, p);
          break;
        default:
          // A Ballista barge's bolt is an arrow half as long again (decision 39).
          if (p.kind === 'bolt') d.scale.setScalar(1.6 * ctx.dyn);
          d.rotation.set(-Math.atan(slope), yaw, 0);
          d.updateMatrix();
          fx.put(FX.arrow, d.matrix, dark);
      }
    }
    if (this.shotStart.size > 600) this.shotStart.clear();
  }

  /** A folded paper crane: body and two wings beating about the fold. */
  crane(
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    phase: number,
    c: RGB,
    _p?: Projectile,
  ): void {
    const { ctx, d } = this,
      fx = ctx.fx;
    const flap = ctx.settings.reducedMotion ? 0.25 : Math.sin(phase) * 0.6 + 0.1;
    d.position.set(x, y, z);
    d.scale.setScalar(scale * ctx.dyn);
    d.rotation.set(0, yaw, 0);
    d.updateMatrix();
    fx.put(FX.craneBody, d.matrix, c);
    d.rotation.set(0, yaw, flap);
    d.updateMatrix();
    fx.put(FX.craneWing, d.matrix, c);
    d.scale.set(-scale * ctx.dyn, scale * ctx.dyn, scale * ctx.dyn);
    d.rotation.set(0, yaw, -flap);
    d.updateMatrix();
    fx.put(FX.craneWing, d.matrix, c);
  }

  /** Advance and draw everything that floats above the ground. */
  drawAir(dt: number): void {
    const { ctx, d } = this,
      fx = ctx.fx,
      soft = ctx.soft,
      time = ctx.time,
      sim = ctx.sim;
    this.hits = 0;
    const still = ctx.settings.reducedMotion;

    // Rings.
    d.rotation.set(0, 0, 0);
    for (const r of this.rings) {
      if (r.t >= r.life + r.delay) continue;
      r.t += dt;
      if (r.t < r.delay) continue;
      const f = clamp01((r.t - r.delay) / r.life),
        k = outQuad(f);
      d.position.set(r.x, r.y, r.z);
      d.scale.setScalar(Math.max(0.001, r.r0 + (r.r1 - r.r0) * k));
      d.updateMatrix();
      soft.put(r.shape, d.matrix, r.c, r.op * (1 - f * f) * ctx.dyn);
    }

    // Boss wind-ups: a danger ring closing on the boss with chevrons bobbing over its head.
    const danger = lin(SIGNAL.vermilion);
    for (const tg of this.telegraphs) {
      if (tg.t >= tg.life) continue;
      tg.t += dt;
      const e = sim.enemy(tg.id);
      if (!e || e.dead) {
        tg.t = tg.life;
        continue;
      }
      const f = clamp01(tg.t / tg.life),
        gy = ctx.groundY(e.x, e.z);
      d.rotation.set(0, 0, 0);
      d.position.set(e.x, gy + 0.07, e.z);
      d.scale.setScalar(2.4 - 1.6 * smooth(f));
      d.updateMatrix();
      soft.put(SOFT.ring, d.matrix, danger, (0.25 + 0.45 * f) * ctx.dyn);
      d.scale.setScalar(0.8);
      d.updateMatrix();
      soft.put(SOFT.ringThin, d.matrix, danger, 0.5 * ctx.dyn);
      const top = e.y + (e.kind === 'boss' ? 3.1 : 2.1);
      d.quaternion.copy(ctx.camera.quaternion);
      for (let i = 0; i < 2; i++) {
        d.position.set(e.x, top + i * 0.22 + (still ? 0 : Math.sin(time * 4) * 0.05), e.z);
        d.scale.setScalar((1.8 + f * 0.6) * ctx.dyn);
        d.updateMatrix();
        fx.put(FX.chevron, d.matrix, danger);
      }
      d.rotation.set(0, 0, 0);
    }

    // Longer-lived, registered effects.
    for (let i = this.running.length - 1; i >= 0; i--) {
      const r = this.running[i]!;
      r.t += dt;
      const e = r.id >= 0 ? sim.enemy(r.id) : undefined;
      if (e && !e.dead) {
        r.x = e.x;
        r.z = e.z;
      }
      if (r.t >= r.life || (r.id >= 0 && (!e || e.dead))) {
        this.running.splice(i, 1);
        continue;
      }
      r.draw(this, ctx, r.x, ctx.groundY(r.x, r.z), r.z, r.t / r.life, dt);
    }
    d.rotation.set(0, 0, 0);

    // Lightning.
    for (const b of this.bolts) {
      if (b.t >= b.life) continue;
      b.t += dt;
      const f = clamp01(b.t / b.life),
        th = b.thick * (1 - f * f) * ctx.dyn;
      if (th <= 0.001) continue;
      for (let i = 0; i < b.n; i++) {
        const j = i * 3;
        d.position.set(b.pts[j]!, b.pts[j + 1]!, b.pts[j + 2]!);
        const len = Math.hypot(
          b.pts[j + 3]! - b.pts[j]!,
          b.pts[j + 4]! - b.pts[j + 1]!,
          b.pts[j + 5]! - b.pts[j + 2]!,
        );
        d.lookAt(b.pts[j + 3]!, b.pts[j + 4]!, b.pts[j + 5]!);
        d.scale.set(th, th, len + th * 0.5);
        d.updateMatrix();
        fx.put(FX.bolt, d.matrix, b.c);
      }
      const e = b.n * 3;
      d.rotation.set(0, 0, 0);
      d.position.set(b.pts[e]!, b.pts[e + 1]!, b.pts[e + 2]!);
      d.scale.setScalar(b.thick * 3.2 * (1 - f));
      d.updateMatrix();
      soft.put(SOFT.glow, d.matrix, b.c, 0.4 * (1 - f));
    }
    // Heaven's Verdict darkens nothing, but the spire keeps a soft crown of sparks while it calls bolts down.
    if (time < this.stormUntil && !still && Math.random() < 0.3) {
      const e = sim.enemies[Math.floor(Math.random() * sim.enemies.length)];
      if (e && !e.dead) this.spawn(e.x, e.y + 1.6, e.z, 0, -0.6, 0, 0.5, 0.5, lin(TINT.storm), K.spark);
    }

    // Sun beams: a pale core inside a warm sheath, from the prism to the target.
    const core = lin(TINT.sunCore),
      sheath = lin(TINT.sun);
    for (const b of this.beams) {
      if (b.t >= 0.3) continue;
      b.t += dt;
      const t = sim.tower(b.tower),
        top = ctx.towerTop(b.tower);
      if (!t || Number.isNaN(top)) {
        b.t = 1;
        continue;
      }
      const k = 1 - Math.pow(0.0001, dt);
      b.sx += (b.x - b.sx) * k;
      b.sz += (b.z - b.sz) * k;
      const fade = (1 - smooth(clamp01((b.t - 0.12) / 0.18))) * ctx.dyn,
        w = (0.035 + 0.06 * b.ramp) * (b.split ? 0.6 : 1);
      const ty = ctx.groundY(b.sx, b.sz) + 0.45,
        sy = top - 0.25;
      d.position.set(t.cx, sy, t.cz);
      d.lookAt(b.sx, ty, b.sz);
      const len = Math.hypot(b.sx - t.cx, ty - sy, b.sz - t.cz);
      d.scale.set(w * 2.8, w * 2.8, len);
      d.updateMatrix();
      soft.put(SOFT.beam, d.matrix, sheath, 0.28 * fade);
      d.scale.set(w, w, len);
      d.updateMatrix();
      soft.put(SOFT.beam, d.matrix, core, 0.9 * fade);
      d.rotation.set(0, 0, 0);
      d.position.set(b.sx, ty, b.sz);
      d.scale.setScalar(0.12 + 0.14 * b.ramp);
      d.updateMatrix();
      soft.put(SOFT.glow, d.matrix, sheath, 0.5 * fade);
      if (!still && Math.random() < 0.12 + 0.2 * b.ramp)
        this.spawn(
          b.sx,
          ty,
          b.sz,
          (Math.random() - 0.5) * 0.4,
          0.5,
          (Math.random() - 0.5) * 0.4,
          0.4,
          0.5,
          lin(TINT.ember),
          K.flame,
        );
    }

    // The great sweeps run along the road from Her back to every entrance.
    for (let i = this.sweeps.length - 1; i >= 0; i--) {
      const s = this.sweeps[i]!,
        f = (sim.tick - s.start) / s.ticks;
      if (f >= 1 || f < 0) {
        this.sweeps.splice(i, 1);
        continue;
      }
      const nova = s.kind === 'nova';
      const water = lin(shiftHex(ctx.pal.water, 0.12)),
        foam = lin(TINT.foam);
      for (let ri = 0; ri < ctx.map.routes.length; ri++) {
        const route = ctx.map.routes[ri]!;
        if (route.air) continue;
        ctx.map.posAt(ri, route.length * (1 - f), this.pos);
        const { x, y, z } = this.pos;
        d.rotation.set(0, 0, 0);
        if (nova) {
          const t = sim.tower(s.tower),
            top = ctx.towerTop(s.tower);
          if (t && !Number.isNaN(top)) {
            d.position.set(t.cx, top - 0.25, t.cz);
            d.lookAt(x, y + 0.1, z);
            const len = Math.hypot(x - t.cx, y + 0.1 - top + 0.25, z - t.cz);
            d.scale.set(0.3, 0.3, len);
            d.updateMatrix();
            soft.put(SOFT.beam, d.matrix, sheath, 0.3 * ctx.dyn);
            d.scale.set(0.11, 0.11, len);
            d.updateMatrix();
            soft.put(SOFT.beam, d.matrix, core, 0.9 * ctx.dyn);
            d.rotation.set(0, 0, 0);
          }
          d.position.set(x, y + 0.06, z);
          d.scale.setScalar(0.55);
          d.updateMatrix();
          soft.put(SOFT.disc, d.matrix, core, 0.7 * ctx.dyn);
          d.scale.setScalar(0.9);
          d.updateMatrix();
          soft.put(SOFT.ring, d.matrix, sheath, 0.6 * ctx.dyn);
          if (!still && Math.random() < 0.5)
            this.spawn(
              x,
              y + 0.1,
              z,
              (Math.random() - 0.5) * 0.6,
              0.9,
              (Math.random() - 0.5) * 0.6,
              0.5,
              0.7,
              lin(TINT.ember),
              K.flame,
            );
        } else {
          // A rolling crest: a few overlapping discs with a foam lip, trailing spray.
          for (let k = 0; k < 4; k++) {
            ctx.map.posAt(ri, Math.min(route.length, route.length * (1 - f) + k * 0.45), this.pos);
            d.position.set(this.pos.x, this.pos.y + 0.07 + (3 - k) * 0.03, this.pos.z);
            d.scale.setScalar(0.62 - k * 0.07);
            d.updateMatrix();
            soft.put(SOFT.disc, d.matrix, k ? water : foam, (k ? 0.5 - k * 0.1 : 0.75) * ctx.dyn);
          }
          if (Math.random() < 0.7)
            this.spawn(
              x + (Math.random() - 0.5) * 0.6,
              y + 0.1,
              z + (Math.random() - 0.5) * 0.6,
              0,
              1.6 + Math.random(),
              0,
              0.5,
              0.9,
              water,
              K.drop,
            );
        }
      }
    }

    // Murmuration: paper cranes wheel around every enemy for as long as the power lasts.
    if (time < this.swarmUntil) {
      const paper = lin(TINT.paper);
      let n = 0;
      for (const e of sim.enemies) {
        if (e.dead || n >= 36) continue;
        for (let k = 0; k < 2; k++, n++) {
          const a = time * (2.6 + k * 0.5) + e.id * 1.7 + k * Math.PI,
            r = 0.42 + k * 0.12;
          this.crane(
            e.x + Math.cos(a) * r,
            e.y + 0.75 + Math.sin(time * 2 + e.id + k) * 0.12,
            e.z + Math.sin(a) * r,
            -a,
            0.7,
            time * 15 + e.id + k,
            paper,
          );
        }
      }
    }

    // Falling petals after a boss dies or the stage is won.
    if (time < this.petalsUntil && ctx.settings.theatre !== 'minimal' && Math.random() < 0.5)
      this.spawn(
        this.petalX + (Math.random() - 0.5) * 8,
        ctx.groundY(this.petalX, this.petalZ) + 6,
        this.petalZ + (Math.random() - 0.5) * 8,
        0.2,
        -1.1,
        0.1,
        5,
        0.9,
        lin(ctx.pal.accent),
        K.petal,
      );

    this.drawParticles(dt);
  }

  private drawParticles(dt: number): void {
    const { ctx, d } = this,
      fx = ctx.fx,
      tmp = this.tmp;
    for (let i = 0; i < this.max; i++) {
      if (this.pl[i]! <= 0) continue;
      this.pl[i]! -= dt;
      const k = this.pk[i]!,
        j = i * 3,
        life = this.pl[i]!;
      this.pv[j + 1]! -= K_GRAV[k]! * dt;
      this.pp[j]! += this.pv[j]! * dt;
      this.pp[j + 1]! += this.pv[j + 1]! * dt;
      this.pp[j + 2]! += this.pv[j + 2]! * dt;
      const f = Math.max(0, life / this.pm[i]!);
      d.position.set(this.pp[j]!, this.pp[j + 1]!, this.pp[j + 2]!);
      const s = this.ps[i]! * Math.min(1, f * 2.5) * Math.min(1, (1 - f) * 10 + 0.3) * ctx.dyn;
      d.scale.setScalar(s);
      switch (k) {
        case K.chunk:
          d.rotation.set(life * 6 + i, life * 4, i);
          d.scale.setScalar(s * 1.6);
          break;
        case K.ribbon:
          d.rotation.set(life * 5 + i, life * 3 + i, i);
          d.scale.set(s * 0.75, s, s * 0.7);
          break;
        case K.mote:
        case K.spark:
          d.rotation.set(0, life * 2 + i, 0);
          d.scale.setScalar(s * 0.55);
          break;
        case K.petal:
        case K.paper:
          // A slow flutter rather than a tumble.
          d.rotation.set(Math.sin(life * 3 + i) * 0.9, life * 1.3 + i, Math.cos(life * 2.3 + i) * 0.7);
          d.position.x += Math.sin(life * 1.7 + i) * 0.12;
          break;
        case K.coin:
          // Coins rise on an ease and turn on edge; no gravity, so they read as a reward not as debris.
          this.pv[j + 1]! *= Math.pow(0.12, dt);
          d.rotation.set(0, life * 7 + i, 0);
          d.scale.setScalar(this.ps[i]! * Math.min(1, f * 3) * ctx.dyn);
          break;
        case K.drop:
        case K.flame:
          d.rotation.set(0, i, 0);
          break;
        case K.arrow:
          d.rotation.set(
            Math.atan2(-this.pv[j + 1]!, Math.hypot(this.pv[j]!, this.pv[j + 2]!)),
            Math.atan2(this.pv[j]!, this.pv[j + 2]!),
            0,
          );
          d.scale.setScalar(ctx.dyn);
          break;
        case K.shield:
          d.rotation.set(life * 9, i, life * 5);
          d.scale.setScalar(ctx.dyn);
          break;
        default:
          d.rotation.set(life * 6 + i, life * 4, i);
      }
      d.updateMatrix();
      tmp[0] = this.pc[j]!;
      tmp[1] = this.pc[j + 1]!;
      tmp[2] = this.pc[j + 2]!;
      fx.put(K_SHAPE[k]!, d.matrix, tmp);
    }
  }

  /** A calm pulse value for anything that should breathe: 0..1 over `period` seconds. */
  pulse(period: number, phase = 0): number {
    return this.ctx.settings.reducedMotion ? 0.5 : bump(((this.ctx.time + phase) % period) / period);
  }
}
