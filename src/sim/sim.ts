import { BOOSTS, coinScale, DAMAGE_TABLE, ECONOMY, ENDLESS, FAVOUR, startCoins, STATUS } from '../data/economy';
import { stageBalance, stageTier } from '../data/balance';
import { DIFFICULTY } from '../data/difficulty';
import { DEFAULT_SPACING, ENEMIES, ROLE_ORDER, WAVE_SCALING, WORLD_SCALING, worldGrowth } from '../data/enemies';
import { practiceBoss } from '../data/practice/bosses';
import { PRACTICE } from '../data/practice/rules';
import { TOWERS, towerStats } from '../data/towers';
import {
  type BoostId, type DamageFamily, type Defence, type DifficultyDef, type Element, type PowerChoice,
  type BossDef, type Role, type SpellId, type StageWorld, type Stats, type TowerDef, type TowerId, type Toughness, type UnitKind, type WaveDef,
  type WorldDef,
} from '../data/types';
import { ABILITIES } from './abilities';
import { GameMap, type Pos } from './map';
import { hash2, Rng } from './rng';
import { STAGE_EVENTS } from './stageEvents';
import { BEHAVIOURS } from './towers';
import {
  sec, type AbilityState, type Champion, type Command, type Enemy, type EventType, type Phase, type Projectile,
  type PracticeConfig, type RunSnapshot, type RunStats, type SimEvent, type StageConfig, type Tower, type Zone,
} from './types';

/** Per-tower-type rules. One module per tower in src/sim/towers. */
export interface TowerBehaviour {
  /** Runs for every tower before any `update`, for auras that other towers read in the same tick. */
  preUpdate?(sim: Sim, t: Tower): void;
  /** Runs every tick while the tower is not disabled. */
  update(sim: Sim, t: Tower): void;
  /** Fire the ACTIVE power. Return false if it cannot be used right now (nothing spent). */
  usePower?(sim: Sim, t: Tower, x: number, z: number): boolean;
  /** Decide and fire the ACTIVE power for auto-cast. Return true if it fired. */
  autoCast?(sim: Sim, t: Tower): boolean;
  onProjectileHit?(sim: Sim, p: Projectile, t: Tower | undefined, e: Enemy | null): void;
  onWaveCleared?(sim: Sim, t: Tower): void;
  /** Called after a tier or power change so the module can react (reset ramps, spawn cranes). */
  onChange?(sim: Sim, t: Tower): void;
  /** Called when the tower is sold. */
  onRemoved?(sim: Sim, t: Tower): void;
}

/** Scripted boss ability. One implementation per `type` in src/sim/abilities. */
export interface AbilityImpl {
  /** Every tick while the boss lives (passives, auras). */
  tick?(sim: Sim, e: Enemy, a: WorldDef['boss']['abilities'][number], st: AbilityState): void;
  /** The wind-up has begun. */
  windup?(sim: Sim, e: Enemy, a: WorldDef['boss']['abilities'][number], st: AbilityState): void;
  /** The effect lands. */
  fire?(sim: Sim, e: Enemy, a: WorldDef['boss']['abilities'][number], st: AbilityState): void;
  /** Return true to stop the boss dying this once (re-forming). */
  onDeath?(sim: Sim, e: Enemy, a: WorldDef['boss']['abilities'][number], st: AbilityState): boolean;
  /** A loud or fiery thing happened near the boss ('bell', 'impact'). */
  onNoise?(sim: Sim, e: Enemy, a: WorldDef['boss']['abilities'][number], st: AbilityState, kind: string): void;
}

/** Stage-wide scripted events (Kanagawa's wave). */
export interface StageEventImpl {
  onWaveCleared?(sim: Sim, waveNumber: number): void;
  tick?(sim: Sim): void;
  trigger(sim: Sim): void;
  /**
   * The element everything on the stage fears just now, when the event changes it for a while (Tromsø's northern
   * lights); undefined leaves the world's own. Optional, so every other stage plays exactly as it did.
   */
  fears?(sim: Sim): Element | undefined;
}

const round5 = (v: number): number => Math.max(5, Math.round(v / 5) * 5);
const HIST = 60;

export interface SimOptions { world: StageWorld; recordEvents?: boolean; devEnabled?: boolean }

/** Pick from the remaining authored places. Older runs use the original seed alone. */
export function eggSpots(world: StageWorld, seed: number, previous?: readonly number[]): number[] {
  return world.eggs.map((egg, i) => {
    const n = egg.spots.length;
    const skip = previous?.[i];
    const draw = hash2(seed, 7919 + i);
    if (skip === undefined || skip < 0 || skip >= n || n < 2) return Math.floor(draw * n);
    const chosen = Math.floor(draw * (n - 1));
    return chosen < skip ? chosen : chosen + 1;
  });
}

/** A stage outside the campaign has no world tuning of its own: every knob is 1. */
const NEUTRAL_BALANCE = { enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 1, miniBossHealth: 1, bossHealth: 1 };

/** The whole game rules engine for one stage. Pure, fixed 60 Hz, deterministic for a seed and command log. */
export class Sim {
  readonly world: StageWorld;
  /** Position in the campaign, for §8.2 scaling. A practice stage scales as Greece does (0), a bonus stage by its tier. */
  readonly worldIndex: number;
  readonly diff: DifficultyDef;
  readonly map: GameMap;
  readonly rng: Rng;
  tick = 0;
  phase: Phase = 'prepare';
  /** Zero-based index of the wave in progress, or the next one while waiting. */
  waveIndex = 0;
  /** Ticks left in the countdown or intermission. */
  timer = 0;
  /** Tick at which the current wave began spawning; stage events time themselves from it. */
  waveStartTick = 0;
  coins: number;
  lives: number;
  maxLives: number;
  favour = 0;
  championUsed = false;
  champion: Champion | null = null;
  secondWindUsed = false;
  autoStart: boolean;
  invulnerable = false;
  devEnabled: boolean;
  towers: Tower[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  zones: Zone[] = [];
  events: SimEvent[] = [];
  recordEvents: boolean;
  stats: RunStats = {
    kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 0, towersBuilt: 0, towerTypes: [],
    powersActive: 0, powersAlwaysOn: 0, eggs: 0,
  };
  eggsFound: boolean[] = [false, false, false];
  /** Which authored spot each egg uses this run. */
  eggSpot: number[];
  /** Global scratch for tower and stage modules (e.g. grandPealUntil). Cleared at wave boundaries. */
  g: Record<string, number> = {};
  lastSnapshot: RunSnapshot;
  /** The boss or mini-boss currently alive, for the HUD bar. */
  bossId = -1;
  private nextId = 1;
  private occupied = new Map<number, number>();
  private byId = new Map<number, Enemy>();
  private queue: { tick: number; kind: UnitKind; route: number }[] = [];
  private scratchPos: Pos = { x: 0, y: 0, z: 0 };
  /**
   * Practice stages only (null on every campaign stage): what marches now, the tick the next group sets out and
   * whose turn it is in `ROLE_ORDER`.
   */
  practice: PracticeConfig | null = null;
  private marchAt = 0;
  private marchTurn = 0;
  /** Practice stages only: the definition of the boss last sent on request (the yard has none of its own). */
  private drillBoss: BossDef | null = null;

  constructor(readonly config: StageConfig, opts: SimOptions) {
    this.world = opts.world;
    this.worldIndex = stageTier(config.world);
    this.diff = DIFFICULTY[config.difficulty];
    this.map = new GameMap(this.world.map);
    this.rng = new Rng(config.seed);
    this.recordEvents = opts.recordEvents ?? true;
    this.devEnabled = opts.devEnabled ?? this.diff.devPanel;
    this.autoStart = config.autoStart;
    this.coins = Math.round(startCoins(this.diff, this.worldIndex, config.world) * (1 + this.boost('deepPockets')));
    this.maxLives = this.lives = this.diff.lives + this.boost('thickWalls');
    this.eggSpot = config.eggSpots ? [...config.eggSpots] : eggSpots(this.world, config.seed);
    if (this.eggSpot.length !== this.world.eggs.length || this.eggSpot.some((n, i) => !Number.isInteger(n) || !this.world.eggs[i]!.spots[n]))
      throw new Error('Invalid curiosity positions');
    this.lastSnapshot = this.snapshot();
    if (config.practice) {
      // No Prepare, no countdown and no waves: the yard is open from the first tick and never closes.
      this.practice = { roles: [...config.practice.roles], toughness: config.practice.toughness };
      this.coins = PRACTICE.coins;
      this.phase = 'wave';
      this.marchAt = sec(PRACTICE.march.firstAfter);
    }
  }

  // ───────────────────────────── helpers for modules ─────────────────────────────

  /** The initial countdown is still preparation. The session also rules out a paused game. */
  get canFindEggs(): boolean {
    return !this.practice && (this.phase === 'wave' || this.phase === 'intermission' || this.phase === 'between'
      || (this.phase === 'countdown' && this.waveIndex > 0));
  }

  /** Value of an owned boost (0 if not owned). */
  boost(id: BoostId): number {
    const rank = this.config.boosts[id] ?? 0;
    return rank > 0 ? (BOOSTS[id].values[rank - 1] ?? 0) : 0;
  }

  emit(type: EventType, s = '', id = 0, v = 0, x = 0, z = 0, x2 = 0, z2 = 0): void {
    if (!this.recordEvents) return;
    const event: SimEvent = { type, s, id, v, x, z, x2, z2 };
    // A wave can advance before the shell drains its last leak event.
    if (type === 'leak') event.waveIndex = this.waveIndex;
    this.events.push(event);
  }

  /** Hand the accumulated events to the caller and start a fresh list. */
  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  enemy(id: number): Enemy | undefined {
    const e = this.byId.get(id);
    return e && !e.dead ? e : undefined;
  }

  tower(id: number): Tower | undefined {
    return this.towers.find((t) => t.id === id);
  }

  towerDef(t: Tower): TowerDef {
    return TOWERS[t.def];
  }

  /** Parameters of the tower's chosen power, or of a named one. */
  powerParams(t: Tower, which?: PowerChoice): Stats {
    return TOWERS[t.def].powers[which ?? t.power ?? 'active'].params;
  }

  towerRange(t: Tower, base = t.stats.range ?? 0): number {
    let r = base * (1 + this.boost('keenSight')) * (1 + t.auraRange + (t.auraLantern ?? 0)) * (1 + ECONOMY.rangePerTier * t.tier);
    if (t.high) r *= 1 + ECONOMY.highGroundRange;
    if (this.tick < t.rangeMulUntil) r *= t.rangeMul;
    return r;
  }

  /** How fast this tower's attack timer runs (1 = normal). */
  towerRate(t: Tower): number {
    let r = (1 + t.auraRate) * (1 + this.boost('quickDraw'));
    if (this.tick < (this.g.grandPealUntil ?? 0)) r *= 2;
    if (this.tick < t.rateMulUntil) r *= t.rateMul;
    if (this.tick < (t.dreadUntil ?? 0)) r *= t.dread ?? 1;
    if (t.def === 'tide' && t.nearWater) r *= 1 + ECONOMY.tideBesideWater;
    return r;
  }

  price(base: number, kind: 'build' | 'upgrade'): number {
    const off = kind === 'build' ? this.boost('bargainBuilder') : this.boost('cleverHands');
    return round5(base * this.diff.price * (1 - off));
  }

  /** Cost of the tower's next step: an upgrade, or a power once tier 4 is reached. 0 if nothing is left. */
  nextCost(t: Tower, choice: PowerChoice = 'active'): number {
    const def = TOWERS[t.def];
    if (t.tier < 4) return this.price(def.upgrades[t.tier]!.cost, 'upgrade');
    if (!t.power) return this.price(def.powers[choice].cost, 'upgrade');
    return 0;
  }

  sellValue(t: Tower): number {
    if (this.practice) return t.spent;
    const pause = this.phase !== 'wave';
    if (this.phase === 'prepare' || (pause && t.placedInPause && t.placedWave === this.waveIndex && !t.hasFired)) return t.spent;
    return Math.floor(t.spent * Math.min(1, this.diff.sellRate + this.boost('kindRefunds')));
  }

  addCoins(n: number, x = 0, z = 0, scaled = true): void {
    const v = Math.round(scaled ? n * this.diff.income : n);
    if (v <= 0 || this.practice) return;
    this.coins += v;
    this.stats.coinsEarned += v;
    this.emit('coins', '', 0, v, x, z);
  }

  addFavour(n: number): void {
    this.favour = Math.min(FAVOUR.max, this.favour + n * (1 + this.boost('favoured')));
  }

  /** The element feared on this stage now: the world's own, unless its stage event has changed it for a while. */
  fears(): Element | undefined {
    const ev = this.world.stageEvent ? STAGE_EVENTS[this.world.stageEvent] : undefined;
    return ev?.fears?.(this) ?? this.world.fears;
  }

  /** World-affinity multiplier for an element: 0.6 if shrugged off, 1.4 if feared, else 1. */
  affinity(element: Element | undefined): number {
    if (!element) return 1;
    if (this.world.shrugsOff === element) return STATUS.resisted;
    if (this.fears() === element) return STATUS.feared;
    return 1;
  }

  defenceOf(e: Enemy): Defence {
    let d = e.defence;
    if (d === 'none' && this.tick < e.armourUntil) d = 'armour';
    if (this.tick < e.sunderUntil && (d === 'armour' || (d === 'ward' && e.sunderWard))) d = 'none';
    return d;
  }

  isFrozen(e: Enemy): boolean {
    return this.tick < e.frozenUntil;
  }

  /**
   * Deal damage through the full formula of §6.4. `pierce` is the fraction of Armour's reduction ignored.
   * `continuous` skips the minimum-1 rule and the hit event, for beams applied many times a second.
   */
  damage(
    e: Enemy, amount: number, family: DamageFamily, element: Element | undefined, src: Tower | null,
    pierce = 0, continuous = false,
  ): number {
    if (e.dead || amount <= 0) return 0;
    // "Immune to Frost" (§9.4) covers frost damage as well as slows and freezes.
    if (element === 'frost' && e.boss?.immuneFrost) return 0;
    const def = this.defenceOf(e);
    let m: number = DAMAGE_TABLE[family][def];
    if (family === 'physical' && def === 'armour' && pierce > 0) m = 1 - (1 - m) * (1 - pierce);
    m *= this.affinity(element);
    const t = this.tick;
    if (family === 'physical' && t < e.frozenUntil) m *= STATUS.brittle;
    if (element === 'storm' && t < e.soakedUntil) m *= STATUS.soakedStorm;
    if (t < e.markedUntil) m *= STATUS.marked;
    if (t < e.chillUntil) m *= 1 + e.chillVuln;
    if (t < e.vulnUntil) m *= e.vulnMul;
    if (t < e.ampUntil) m *= e.ampMul;
    if (t < e.wardUntil) m *= e.wardMul;
    if (src) {
      m *= (1 + this.boost('heavyHitters')) * (1 + src.auraDamage);
      if (src.critNext && !continuous) {
        m *= 2;
        src.critNext = false;
      }
    }
    const dmg = continuous ? amount * m : Math.max(1, amount * m);
    e.hp -= dmg;
    if (src) src.dealt += dmg;
    if (!continuous) this.emit('hit', family, e.id, dmg, e.x, e.z);
    if (e.hp <= 0) this.kill(e, src);
    return dmg;
  }

  /** Damage over time: applies half a second's worth every 30 ticks, staggered per enemy. */
  dot(e: Enemy, dps: number, family: DamageFamily, element: Element | undefined, src: Tower | null): void {
    if ((this.tick + e.id) % 30 === 0) this.damage(e, dps * 0.5, family, element, src, 0, true);
  }

  kill(e: Enemy, src: Tower | null, swept = false): void {
    if (e.dead) return;
    if (e.boss) {
      for (let i = 0; i < e.boss.abilities.length; i++) {
        const a = e.boss.abilities[i]!;
        if (ABILITIES[a.type]?.onDeath?.(this, e, a, e.abilities[i]!)) return;
      }
    }
    e.dead = true;
    e.hp = 0;
    this.addCoins(e.bounty * (1 + this.boost('bountyHunter')), e.x, e.z);
    this.stats.kills++;
    if (e.kind === 'miniBoss') {
      this.stats.miniBossKills++;
      this.addFavour(FAVOUR.perMiniBoss);
    } else if (e.kind === 'boss') this.stats.bossKills++;
    else this.addFavour(e.kind === 'brute' ? FAVOUR.perBrute : FAVOUR.perKill);
    this.emit(e.boss ? 'bossDied' : 'enemyDied', e.boss ? e.boss.id : e.kind, e.id, swept ? 1 : 0, e.x, e.z);
    if (this.tick < e.hexUntil) {
      const boom = e.maxHp * e.hexPct;
      this.emit('fx', 'hexBurst', e.id, 1, e.x, e.z);
      for (const o of this.enemies)
        if (!o.dead && o !== e && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= 1) this.damage(o, boom, 'arcane', undefined, src);
    }
    if (e.burnJump && this.tick < e.burnUntil) {
      let best: Enemy | null = null, bd = 4;
      for (const o of this.enemies) {
        if (o.dead || o === e) continue;
        const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
        if (d < bd && this.tick >= o.burnUntil) { bd = d; best = o; }
      }
      if (best) this.burn(best, e.burnDps, (e.burnUntil - this.tick) / 60 + 1, true);
    }
  }

  /** Sweep an enemy off the road: dies and pays its bounty. Callers exclude Brutes and bosses. */
  sweep(e: Enemy, src: Tower | null): void {
    if (e.boss) return;
    this.emit('fx', 'swept', e.id, 0, e.x, e.z);
    this.kill(e, src, true);
  }

  private control(e: Enemy): void {
    if (!e.boss) return;
    for (let i = 0; i < e.boss.abilities.length; i++) {
      const a = e.boss.abilities[i]!, st = e.abilities[i]!;
      if (st.windupUntil > this.tick && a.params.cancelable) {
        st.windupUntil = -1;
        st.next = this.tick + sec(a.every ?? 10);
        this.emit('bossAbility', 'cancel:' + a.type, e.id, 0, e.x, e.z);
      }
    }
  }

  applySlow(e: Enemy, src: string, pct: number, seconds: number, element?: Element): void {
    if (e.dead) return;
    const until = this.tick + Math.ceil(seconds * 60 * this.affinity(element) * (1 + this.boost('longWinter')));
    for (const s of e.slows)
      if (s.src === src) {
        if (pct >= s.pct || s.until <= this.tick) s.pct = pct;
        if (until > s.until) s.until = until;
        return;
      }
    e.slows.push({ src, pct, until });
  }

  /** Aura-style slow that must be re-applied every tick; no affinity or boost scaling on its 2-tick life. */
  holdSlow(e: Enemy, src: string, pct: number): void {
    for (const s of e.slows)
      if (s.src === src) { s.pct = pct; s.until = this.tick + 2; return; }
    e.slows.push({ src, pct, until: this.tick + 2 });
  }

  /** Freeze. `flat` skips control resistance (powers that state their own boss duration). */
  freeze(e: Enemy, seconds: number, element: Element | undefined = 'frost', flat = false): void {
    if (e.dead || (element === 'frost' && e.boss?.immuneFrost)) return;
    let d = seconds * 60 * this.affinity(element) * (1 + this.boost('longWinter'));
    if (!flat) d *= 1 - e.resist;
    if (this.tick - e.lastFreezeEnd < sec(STATUS.refreezeWindow) && e.lastFreezeEnd > 0) d *= STATUS.refreezeFactor;
    const until = this.tick + Math.ceil(d);
    if (until > e.frozenUntil) {
      e.frozenUntil = until;
      e.lastFreezeEnd = until;
      this.emit('status', 'frozen', e.id, d / 60, e.x, e.z);
    }
    this.control(e);
  }

  stun(e: Enemy, seconds: number, flat = false): void {
    if (e.dead) return;
    const until = this.tick + Math.ceil(seconds * 60 * (flat ? 1 : 1 - e.resist));
    if (until > e.stunUntil) e.stunUntil = until;
    this.control(e);
  }

  burn(e: Enemy, dps: number, seconds: number, jump = false): void {
    if (e.dead) return;
    e.burnJump = jump || (this.tick < e.burnUntil && e.burnJump);
    e.burnDps = Math.max(this.tick < e.burnUntil ? e.burnDps : 0, dps);
    e.burnUntil = this.tick + Math.ceil(seconds * 60 * this.affinity('sun'));
    this.noise(e.x, e.z, 0, 'fire', e);
  }

  soak(e: Enemy, seconds: number): void {
    if (!e.dead) e.soakedUntil = Math.max(e.soakedUntil, this.tick + Math.ceil(seconds * 60 * this.affinity('tide')));
  }

  sunder(e: Enemy, seconds: number, ward: boolean): void {
    if (e.dead) return;
    e.sunderWard = ward || (this.tick < e.sunderUntil && e.sunderWard);
    e.sunderUntil = Math.max(e.sunderUntil, this.tick + sec(seconds));
  }

  mark(e: Enemy, seconds: number): void {
    if (!e.dead) e.markedUntil = Math.max(e.markedUntil, this.tick + sec(seconds));
  }

  bleed(e: Enemy, dps: number, seconds: number): void {
    if (e.dead) return;
    e.bleedDps = Math.max(this.tick < e.bleedUntil ? e.bleedDps : 0, dps);
    e.bleedUntil = this.tick + sec(seconds);
  }

  hex(e: Enemy, pct: number, seconds: number): void {
    if (e.dead || e.boss) return;
    e.hexPct = pct;
    e.hexUntil = this.tick + sec(seconds);
  }

  /** Push an enemy back along its route. `rewind` distinguishes time effects from physical shoves. */
  knockback(e: Enemy, tiles: number, rewind = false, flat = false): void {
    if (e.dead || (!rewind && e.boss?.immuneKnockback)) return;
    e.dist = Math.max(0, e.dist - tiles * (flat ? 1 : 1 - e.resist));
    this.map.posAt(e.route, e.dist, e);
    this.control(e);
  }

  /** Return an enemy to where it stood `seconds` ago (at most 6). Never moves it forward. */
  rewindTo(e: Enemy, seconds: number): void {
    if (e.dead) return;
    const back = Math.min(HIST - 1, Math.max(1, Math.round(seconds * 10)));
    const past = e.hist[(e.histHead - back + HIST * 2) % HIST]!;
    if (past < e.dist) {
      e.dist = past;
      this.map.posAt(e.route, e.dist, e);
    }
    this.control(e);
  }

  /** Tell bosses that something loud or fiery happened ('bell', 'impact', 'fire'). */
  noise(x: number, z: number, radius: number, kind: string, only?: Enemy): void {
    if (this.bossId < 0) return;
    const b = this.enemy(this.bossId);
    if (!b?.boss || (only && only !== b)) return;
    if (!only && radius > 0 && (b.x - x) ** 2 + (b.z - z) ** 2 > radius * radius) return;
    for (let i = 0; i < b.boss.abilities.length; i++) {
      const a = b.boss.abilities[i]!;
      ABILITIES[a.type]?.onNoise?.(this, b, a, b.abilities[i]!, kind);
    }
  }

  disableTower(t: Tower, seconds: number, kind: Tower['disabledKind']): void {
    t.disabledUntil = Math.max(t.disabledUntil, this.tick + sec(seconds));
    t.disabledKind = kind;
    this.emit('towerDisabled', kind, t.id, seconds, t.cx, t.cz);
  }

  /** Fill `out` with living enemies within `r` of a point. `air` false leaves Flyers out. */
  inRange(x: number, z: number, r: number, air: boolean, out: Enemy[]): Enemy[] {
    out.length = 0;
    const r2 = r * r;
    for (const e of this.enemies) {
      if (e.dead || (e.flying && !air)) continue;
      const dx = e.x - x, dz = e.z - z;
      if (dx * dx + dz * dz <= r2) out.push(e);
    }
    return out;
  }

  /** Tiles left before this enemy reaches Her. */
  remaining(e: Enemy): number {
    return this.map.routes[e.route]!.length - e.dist;
  }

  /** Choose a target for a tower by its targeting mode. `skip` excludes already-chosen enemies. */
  pickTarget(t: Tower, range: number, air: boolean, minRange = 0, skip?: (e: Enemy) => boolean): Enemy | null {
    const r2 = range * range, m2 = minRange * minRange;
    let best: Enemy | null = null, bestScore = Infinity, bestLeft = Infinity;
    for (const e of this.enemies) {
      if (e.dead || (e.flying && !air)) continue;
      const dx = e.x - t.cx, dz = e.z - t.cz, d2 = dx * dx + dz * dz;
      if (d2 > r2 || d2 < m2 || skip?.(e)) continue;
      let score: number;
      switch (t.targeting) {
        case 'last': score = -this.remaining(e); break;
        case 'strongest': score = -e.hp; break;
        case 'weakest': score = e.hp; break;
        case 'nearest': score = d2; break;
        case 'fastest': {
          // Speed as it is this tick, after slows, hastes and freezes. Equal speeds go to whoever is furthest
          // along, then to the lower id, so the choice never depends on list order.
          score = -this.speedOf(e);
          const left = this.remaining(e);
          if (score === bestScore && best && (left < bestLeft || (left === bestLeft && e.id < best.id))) bestScore = Infinity;
          if (score < bestScore) bestLeft = left;
          break;
        }
        default: score = this.remaining(e);
      }
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  spawnProjectile(owner: Tower, kind: string, target: Enemy | null, tx: number, tz: number, speed: number, damage: number): Projectile {
    const p: Projectile = {
      id: this.nextId++, owner: owner.id, kind, x: owner.cx, y: 1, z: owner.cz, tx: target?.x ?? tx, tz: target?.z ?? tz,
      target: target?.id ?? -1, speed, damage, radius: 0, a: 0, b: 0, c: 0, dead: false,
    };
    this.projectiles.push(p);
    return p;
  }

  addZone(kind: string, owner: Tower | null, x: number, z: number, r: number, seconds: number, slow: number, dps: number): Zone {
    const zone: Zone = { id: this.nextId++, kind, owner: owner?.id ?? -1, x, z, r, until: this.tick + sec(seconds), slow, dps, a: 0 };
    this.zones.push(zone);
    return zone;
  }

  /** Create an enemy on a route. `dist` lets summons appear beside their boss. */
  spawnEnemy(kind: UnitKind, route: number, dist = 0): Enemy {
    const def = ENEMIES[kind];
    const boss =
      (kind === 'boss' ? this.world.boss : kind === 'miniBoss' ? this.world.miniBoss : null) ??
      // A practice stage has no boss of its own: the one sent on request (and any second body it makes) is this.
      (this.practice && (kind === 'boss' || kind === 'miniBoss') ? this.drillBoss : null);
    const wi = this.worldIndex;
    const tune = stageBalance(this.config.world) ?? NEUTRAL_BALANCE;
    const endless = this.waveIndex >= 10 ? Math.pow(1 + ENDLESS.healthGrowth, this.waveIndex - 9) : 1;
    // The roles toughen through the ten scripted waves; endless growth then carries on from wave 10's level.
    const ramp = boss ? 1 : WAVE_SCALING.healthByWave[Math.min(this.waveIndex, WAVE_SCALING.healthByWave.length - 1)]!;
    const hp =
      def.health * worldGrowth(wi) * endless * ramp *
      (boss ? (kind === 'miniBoss' ? (this.diff.miniBossHealth ?? this.diff.bossHealth) : this.diff.bossHealth) * boss.healthMul : this.diff.enemyHealth) *
      tune[boss ? (kind === 'miniBoss' ? 'miniBossHealth' : 'bossHealth') : 'enemyHealth'] *
      (kind === 'brute' ? tune.bruteHealth : 1) *
      (this.practice ? PRACTICE.toughness[this.practice.toughness] * (boss ? PRACTICE.boss.health[kind === 'miniBoss' ? 'miniBoss' : 'boss'] : 1) : 1) *
      (!boss && this.waveIndex >= WAVE_SCALING.lateFrom - 1 ? tune.lateHealth[Math.min(this.waveIndex - (WAVE_SCALING.lateFrom - 1), tune.lateHealth.length - 1)]! : 1);
    const r = this.map.routes[route]!;
    const e: Enemy = {
      id: this.nextId++, kind, route, dist, x: 0, y: 0, z: 0, hp, maxHp: hp,
      baseSpeed: def.speed * (1 + WORLD_SCALING.speedAdd * wi) * this.diff.enemySpeed * (boss?.speedMul ?? 1),
      defence: boss ? boss.defence : def.defence, bounty: def.bounty * coinScale('bounty', wi, this.config.world),
      lifeCost: def.lifeCost, resist: def.controlResist, flying: r.air, dead: false, spawnTick: this.tick, slows: [],
      frozenUntil: 0, lastFreezeEnd: 0, stunUntil: 0, haltUntil: 0, burnDps: 0, burnUntil: 0, burnJump: false, soakedUntil: 0,
      sunderUntil: 0, sunderWard: false, markedUntil: 0, bleedDps: 0, bleedUntil: 0, hexUntil: 0, hexPct: 0, chillVuln: 0,
      chillUntil: 0, vulnMul: 1, vulnUntil: 0, ampMul: 1, ampUntil: 0, wardMul: 1, wardUntil: 0, speedMul: 1, speedUntil: 0, armourUntil: 0,
      ignoreSlowUntil: 0, parryUntil: 0, hist: new Float32Array(HIST).fill(dist), histHead: 0, boss,
      abilities: boss ? boss.abilities.map((a) => ({ next: this.tick + sec(a.every ?? 0), windupUntil: -1, hpIdx: 0, n: {} })) : [],
      c: {},
    };
    this.map.posAt(route, dist, e);
    this.enemies.push(e);
    this.byId.set(e.id, e);
    if (boss && dist === 0) {
      this.bossId = e.id;
      e.haltUntil = this.tick + sec(kind === 'boss' ? 3 : 1.5);
      this.emit('bossEnter', boss.id, e.id, kind === 'boss' ? 1 : 0, e.x, e.z);
    } else this.emit('enemySpawn', kind, e.id, 0, e.x, e.z);
    return e;
  }

  /** Schedule an extra spawn during the current wave (boss escorts). */
  enqueue(kind: UnitKind, route: number, delaySeconds: number): void {
    this.queue.push({ tick: this.tick + 1 + sec(delaySeconds), kind, route });
    this.queue.sort((a, b) => a.tick - b.tick);
  }

  /** Amplify all damage an enemy takes for a short while; re-apply every tick for auras. */
  amplify(e: Enemy, mul: number, seconds: number): void {
    if (this.tick >= e.ampUntil || mul >= e.ampMul) e.ampMul = mul;
    e.ampUntil = Math.max(e.ampUntil, this.tick + Math.max(2, sec(seconds)));
  }

  // ───────────────────────────── commands ─────────────────────────────

  /** Apply a player command. Returns false (and emits 'invalid') if it was not allowed. */
  apply(cmd: Command): boolean {
    const ok = this.run(cmd);
    if (!ok) this.emit('invalid', cmd.type);
    return ok;
  }

  private run(cmd: Command): boolean {
    if (this.phase === 'victory' || this.phase === 'defeat') return false;
    if (this.practice) {
      // The purse never runs dry, and there is nothing to start, send early or summon.
      this.coins = PRACTICE.coins;
      if (cmd.type === 'StartWave' || cmd.type === 'CastSpell' || cmd.type === 'SummonChampion' || cmd.type === 'ClickEgg') return false;
    }
    switch (cmd.type) {
      case 'PlaceTower': return this.place(cmd.tower, cmd.x, cmd.z);
      case 'Upgrade': {
        const t = this.tower(cmd.id);
        if (!t || t.tier >= 4) return false;
        const cost = this.nextCost(t);
        if (this.coins < cost) return false;
        this.coins -= cost;
        t.spent += cost;
        (t.paid ??= [])[t.tier] = cost;
        t.tier++;
        this.refresh(t);
        this.emit('towerUpgraded', t.def, t.id, t.tier, t.cx, t.cz);
        return true;
      }
      case 'ChoosePower': {
        const t = this.tower(cmd.id);
        if (!t || t.tier < 4 || t.power) return false;
        const cost = this.nextCost(t, cmd.choice);
        if (this.coins < cost) return false;
        this.coins -= cost;
        t.spent += cost;
        (t.paid ??= [])[4] = cost;
        t.power = cmd.choice;
        if (cmd.choice === 'active') this.stats.powersActive++;
        else this.stats.powersAlwaysOn++;
        this.refresh(t);
        this.emit('powerChosen', cmd.choice, t.id, 0, t.cx, t.cz);
        return true;
      }
      case 'Downgrade': return this.downgrade(cmd.id);
      case 'Sell': {
        const t = this.tower(cmd.id);
        if (!t) return false;
        const v = this.sellValue(t);
        this.coins += v;
        BEHAVIOURS[t.def]?.onRemoved?.(this, t);
        this.towers.splice(this.towers.indexOf(t), 1);
        for (const [k, id] of this.occupied) if (id === t.id) this.occupied.delete(k);
        this.emit('towerSold', t.def, t.id, v, t.cx, t.cz);
        return true;
      }
      case 'SetTargeting': {
        const t = this.tower(cmd.id);
        if (!t) return false;
        t.targeting = cmd.mode;
        return true;
      }
      case 'SetAutoCast': {
        const t = this.tower(cmd.id);
        if (!t) return false;
        t.autoCast = cmd.on;
        return true;
      }
      case 'SetAutoStart':
        this.autoStart = cmd.on;
        return true;
      case 'SetEndless':
        // A practice stage never ends anyway. Everywhere else the switch may be thrown at any moment: it is only
        // read when a wave from the tenth on is cleared. The save already made for this wave learns of it too.
        if (this.practice) return false;
        this.config.endless = cmd.on;
        this.lastSnapshot.config.endless = cmd.on;
        this.emit('autosave', 'endless');
        return true;
      case 'StartWave':
        if (this.phase === 'prepare' || this.phase === 'between') {
          this.lastSnapshot = this.snapshot();
          this.emit('autosave', 'start');
          this.phase = 'countdown';
          this.timer = sec(ECONOMY.countdownSeconds);
          this.emit('countdown', '', 0, ECONOMY.countdownSeconds);
          return true;
        }
        if (this.phase === 'intermission' || this.phase === 'countdown') {
          // "Send next wave": skip the wait, paid per whole second skipped.
          this.addCoins(Math.floor(this.timer / 60) * ECONOMY.sendEarlyCoinsPerSecond);
          this.beginWave();
          return true;
        }
        return false;
      case 'UsePower': {
        const t = this.tower(cmd.id);
        if (!t || t.power !== 'active' || t.powerCd > 0 || this.tick < t.disabledUntil) return false;
        if (!BEHAVIOURS[t.def]?.usePower?.(this, t, cmd.x ?? t.cx, cmd.z ?? t.cz)) return false;
        this.startCooldown(t);
        return true;
      }
      case 'CastSpell': return this.cast(cmd.spell, cmd.x ?? 0, cmd.z ?? 0);
      case 'SummonChampion': {
        if (!this.config.champion || this.championUsed || this.favour < FAVOUR.champion.cost || this.phase === 'prepare') return false;
        this.favour -= FAVOUR.champion.cost;
        this.championUsed = true;
        const r = this.map.groundRoutes[0]!;
        const route = this.map.routes.indexOf(r);
        const c: Champion = { dist: r.length - 0.5, route, x: 0, y: 0, z: 0, until: this.tick + sec(FAVOUR.champion.duration), cd: 0, held: [] };
        this.map.posAt(route, c.dist, c);
        this.champion = c;
        this.emit('champion', '', 0, FAVOUR.champion.duration, c.x, c.z);
        return true;
      }
      case 'ClickEgg': {
        if (!this.canFindEggs || !Number.isInteger(cmd.index) || !this.world.eggs[cmd.index] || this.eggsFound[cmd.index]) return false;
        this.eggsFound[cmd.index] = true;
        this.stats.eggs++;
        const spot = this.world.eggs[cmd.index]!.spots[this.eggSpot[cmd.index]!]!;
        this.addCoins(ECONOMY.eggCoins * (1 + ECONOMY.eggCoinsPerWorld * this.worldIndex) * (1 + this.boost('treasureNose')), spot.x, spot.z);
        this.addFavour(ECONOMY.eggFavour);
        this.emit('egg', this.world.eggs[cmd.index]!.id, cmd.index, 0, spot.x, spot.z);
        return true;
      }
      case 'TapTower': {
        const t = this.tower(cmd.id);
        if (!t || this.tick >= t.disabledUntil || (t.disabledKind !== 'silence' && t.disabledKind !== 'frozen')) return false;
        t.disabledUntil = 0;
        t.disabledKind = '';
        this.emit('towerFreed', '', t.id, 0, t.cx, t.cz);
        return true;
      }
      case 'Dev': return this.dev(cmd.action, cmd.n, cmd.s);
      case 'Practice': return this.drill(cmd.roles, cmd.toughness, cmd.clear ?? false, cmd.boss, cmd.recharge ?? false);
    }
  }

  /**
   * Practice stages: change what marches, or clear the yard of towers. A change of roles or toughness takes
   * effect at once: whoever is on the road steps off it and the parade starts again with the new choice.
   */
  private drill(roles: Role[] | undefined, toughness: Toughness | undefined, clear: boolean, boss?: string, recharge = false): boolean {
    const p = this.practice;
    if (!p) return false;
    // Checked before anything is done, so a refused command changes nothing.
    const sent = boss === undefined ? undefined : practiceBoss(boss);
    const leaving = clear || toughness !== undefined;
    if (boss !== undefined && (!sent || (!leaving && this.enemies.some((e) => !e.dead && e.boss)))) return false;
    if (clear) {
      // The boss goes with the towers: one press leaves an empty yard.
      for (const e of this.enemies) if (!e.dead && e.boss) this.dismiss(e);
      for (const t of [...this.towers]) {
        BEHAVIOURS[t.def]?.onRemoved?.(this, t);
        this.emit('towerSold', t.def, t.id, 0, t.cx, t.cz);
      }
      this.towers.length = 0;
      this.occupied.clear();
      this.projectiles.length = 0;
      this.zones.length = 0;
    }
    if (roles || toughness) {
      if (roles) p.roles = ROLE_ORDER.filter((r) => roles.includes(r));
      if (toughness) p.toughness = toughness;
      this.queue.length = 0;
      // A change of company alone leaves a boss on the road where it is; a change of toughness sends it home too,
      // because its health was set by the old one.
      for (const e of this.enemies) if (!e.dead && (toughness !== undefined || !e.boss)) this.dismiss(e);
      this.marchTurn = 0;
      this.marchAt = this.tick + sec(PRACTICE.march.firstAfter);
    }
    if (sent) {
      this.drillBoss = sent.def;
      this.spawnEnemy(sent.kind, this.map.routeIndex(undefined, false));
    }
    if (recharge) for (const t of this.towers) t.powerCd = 0;
    return true;
  }

  /** Practice stages: an enemy leaves the road without dying, paying or costing anything. */
  private dismiss(e: Enemy): void {
    e.dead = true;
    // x2 is a radius: the view draws a small soft ring where they stood (ARCHITECTURE, Events).
    this.emit('fx', 'dismissed', e.id, 0, e.x, e.z, 0.45);
  }

  /** Practice stages: send the next group of the endless parade when its time has come. */
  private march(): void {
    const p = this.practice!;
    if (this.tick < this.marchAt || p.roles.length === 0) return;
    const role = p.roles[this.marchTurn % p.roles.length]!;
    this.marchTurn = (this.marchTurn + 1) % p.roles.length;
    const g = PRACTICE.march.groups[role];
    const route = this.map.routeIndex(undefined, role === 'flyer');
    for (let i = 0; i < g.count; i++) this.queue.push({ tick: this.tick + 1 + sec(i * g.spacing), kind: role, route });
    this.queue.sort((a, b) => a.tick - b.tick);
    this.marchAt = this.tick + sec((g.count - 1) * g.spacing + PRACTICE.march.gap);
  }

  /** What the tower's last step cost: the price recorded when it was bought, else today's price. Never more than was spent. */
  private lastStepCost(t: Tower): number {
    const def = TOWERS[t.def];
    const step = t.power ? 4 : t.tier - 1;
    const now = this.price(t.power ? def.powers[t.power].cost : def.upgrades[step]!.cost, 'upgrade');
    return Math.min(t.paid?.[step] ?? now, t.spent);
  }

  /** Whether the tower has a step to give back: a superpower, or a tier above the first. */
  canDowngrade(t: Tower): boolean {
    return t.power !== null || t.tier > 0;
  }

  /** Coins a downgrade would return: a share of the last step's cost, rounded down as a sale is. Nothing in practice. */
  downgradeValue(t: Tower): number {
    if (!this.canDowngrade(t) || this.practice) return 0;
    return Math.floor(this.lastStepCost(t) * ECONOMY.downgradeRefund);
  }

  /**
   * One step back (decision 35). A tower with a superpower gives it up and stands at tier 4 with the fork open
   * again; any other tower drops a tier. The whole step leaves `spent`, so a later sale can never return it twice.
   */
  private downgrade(id: number): boolean {
    const t = this.tower(id);
    if (!t || !this.canDowngrade(t)) return false;
    const back = this.downgradeValue(t);
    t.spent -= this.lastStepCost(t);
    this.coins += back;
    const gaveUp = t.power;
    if (gaveUp) {
      if (gaveUp === 'active') this.stats.powersActive = Math.max(0, this.stats.powersActive - 1);
      else this.stats.powersAlwaysOn = Math.max(0, this.stats.powersAlwaysOn - 1);
      t.power = null;
      t.autoCast = false;
      t.powerCd = t.powerMax = 0;
      // Whatever the power had in motion stops with it: its timers, anything it left on the ground, a peal in the air.
      t.s = {};
      for (const zn of this.zones) if (zn.owner === t.id) zn.until = this.tick;
      if (gaveUp === 'active' && t.def === 'bell' && !this.towers.some((o) => o.def === 'bell' && o.power === 'active'))
        this.g.grandPealUntil = 0;
      if (t.paid) t.paid.length = Math.min(t.paid.length, 4);
    } else {
      t.tier--;
      if (t.paid) t.paid.length = Math.min(t.paid.length, t.tier);
    }
    // No event: the event list is a frozen contract that the audio map must cover case by case. The view reads
    // tier and power from the tower itself, and the session says and sounds what happened.
    this.refresh(t);
    return true;
  }

  private place(id: TowerId, x: number, z: number): boolean {
    const def = TOWERS[id];
    if (!def || !this.config.towers.includes(id)) return false;
    const site = this.siteFor(id, x, z);
    if (!site) return false;
    const water = site === 'water';
    const cost = this.price(def.cost, 'build');
    if (this.coins < cost) return false;
    this.coins -= cost;
    const off = (def.footprint - 1) / 2;
    const t: Tower = {
      id: this.nextId++, def: id, x, z, cx: x + off, cz: z + off, tier: 0, power: null, targeting: 'first', cd: 0, powerCd: 0,
      powerMax: 0, spent: cost, placedWave: this.waveIndex, placedInPause: this.phase !== 'wave', hasFired: false, autoCast: false,
      disabledUntil: 0, disabledKind: '', rangeMul: 1, rangeMulUntil: 0, rateMul: 1, rateMulUntil: 0, auraRate: 0, auraRange: 0,
      auraDamage: 0, auraCdRate: 0, dread: 1, dreadUntil: 0, critNext: false, dealt: 0, high: this.map.tile(x, z)!.type === 'HIGH',
      nearWater: water || this.map.besideWater(x, z, def.footprint), stats: {}, s: {}, aim: 0, paid: [], water, auraLantern: 0,
    };
    for (let dz = 0; dz < def.footprint; dz++)
      for (let dx = 0; dx < def.footprint; dx++) this.occupied.set((z + dz) * 64 + x + dx, t.id);
    this.towers.push(t);
    this.refresh(t);
    this.stats.towersBuilt++;
    if (!this.stats.towerTypes.includes(id)) this.stats.towerTypes.push(id);
    this.emit('towerPlaced', id, t.id, cost, t.cx, t.cz);
    return true;
  }

  /** Id of the tower covering a tile, or -1. */
  towerAt(x: number, z: number): number {
    return this.occupied.get(z * 64 + x) ?? -1;
  }

  /** Whether a tower of this type could be placed here right now, ignoring coins. */
  canPlace(id: TowerId, x: number, z: number): boolean {
    return this.siteFor(id, x, z) !== null;
  }

  /**
   * Where a tower of this type would stand if placed with its anchor here: on `land`, on `water` (as its water
   * form: the tile decides, decision 39), or nowhere (null). Coins are not considered.
   */
  siteFor(id: TowerId, x: number, z: number): 'land' | 'water' | null {
    const def = TOWERS[id];
    if (!def) return null;
    const site = this.map.buildable(x, z, def.footprint) ? 'land' : def.water && this.map.floatable(x, z, def.footprint) ? 'water' : null;
    if (!site) return null;
    for (let dz = 0; dz < def.footprint; dz++)
      for (let dx = 0; dx < def.footprint; dx++) if (this.occupied.has((z + dz) * 64 + x + dx)) return null;
    return site;
  }

  private refresh(t: Tower): void {
    const def = TOWERS[t.def];
    t.stats = towerStats(def, t.tier, !!t.water);
    BEHAVIOURS[t.def]?.onChange?.(this, t);
  }

  private startCooldown(t: Tower): void {
    const cd = TOWERS[t.def].powers.active.cooldown * this.diff.cooldownMul * (1 - this.boost('shortFuse'));
    t.powerCd = t.powerMax = sec(cd);
    this.emit('powerUsed', t.def, t.id, cd, t.cx, t.cz);
  }

  private cast(spell: SpellId, x: number, z: number): boolean {
    const s = FAVOUR.spells[spell];
    if (!this.config.spells.includes(spell) || this.favour < s.cost || this.phase === 'prepare' || this.phase === 'between') return false;
    this.favour -= s.cost;
    if (spell === 'gust') {
      for (const e of this.enemies)
        if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 <= FAVOUR.spells.gust.radius ** 2) this.knockback(e, FAVOUR.spells.gust.knockback);
    } else if (spell === 'fallingStar') {
      for (const e of [...this.enemies])
        if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 <= FAVOUR.spells.fallingStar.radius ** 2)
          this.damage(e, FAVOUR.spells.fallingStar.damage, 'arcane', undefined, null);
    } else {
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.kind === 'boss' || e.kind === 'miniBoss') this.applySlow(e, 'stillness', FAVOUR.spells.stillness.bossSlow, FAVOUR.spells.stillness.freeze);
        else this.freeze(e, FAVOUR.spells.stillness.freeze, undefined, true);
      }
    }
    this.emit('spell', spell, 0, 0, x, z);
    return true;
  }

  private dev(action: string, n = 0, s = ''): boolean {
    if (!this.devEnabled) return false;
    switch (action) {
      case 'coins': this.coins += n || 1000; return true;
      case 'lives': this.lives = Math.max(1, n); this.maxLives = Math.max(this.maxLives, this.lives); return true;
      case 'jumpWave':
        this.clearField();
        this.waveIndex = Math.max(0, Math.min(this.config.endless ? 999 : 9, n - 1));
        this.phase = 'between';
        return true;
      case 'skipWave':
        if (this.phase !== 'wave') return false;
        this.queue.length = 0;
        for (const e of this.enemies) e.dead = true;
        return true;
      case 'spawn': {
        const kind = s as UnitKind;
        if (!ENEMIES[kind]) return false;
        if (this.phase === 'prepare' || this.phase === 'between') { this.phase = 'wave'; }
        this.spawnEnemy(kind, this.map.routeIndex(undefined, kind === 'flyer'));
        return true;
      }
      case 'killAll': for (const e of [...this.enemies]) this.kill(e, null); return true;
      case 'invulnerable': this.invulnerable = !this.invulnerable; return true;
      case 'recharge': for (const t of this.towers) t.powerCd = 0; return true;
      case 'favour': this.favour = FAVOUR.max; return true;
      case 'stageEvent': {
        const ev = this.world.stageEvent ? STAGE_EVENTS[this.world.stageEvent] : undefined;
        if (!ev) return false;
        ev.trigger(this);
        return true;
      }
    }
    return false;
  }

  // ───────────────────────────── the tick ─────────────────────────────

  /** Advance one 60 Hz tick. Does nothing while waiting for Play or after the stage has ended. */
  step(): void {
    const ph = this.phase;
    if (ph === 'prepare' || ph === 'between' || ph === 'victory' || ph === 'defeat') return;
    this.tick++;
    if (ph === 'countdown') {
      this.timer--;
      if (this.timer <= 0) this.beginWave();
      else if (this.timer % 60 === 0) this.emit('countdown', '', 0, this.timer / 60);
    } else if (ph === 'intermission') {
      this.timer--;
      if (this.timer <= sec(ECONOMY.countdownSeconds)) {
        this.phase = 'countdown';
        this.emit('countdown', '', 0, ECONOMY.countdownSeconds);
      }
    } else {
      if (this.practice) this.march();
      while (this.queue.length && this.queue[0]!.tick <= this.tick) {
        const q = this.queue.shift()!;
        this.spawnEnemy(q.kind, q.route);
      }
    }
    this.updateEnemies();
    this.updateChampion();
    this.updateTowers();
    this.updateProjectiles();
    this.updateZones();
    if (this.world.stageEvent) STAGE_EVENTS[this.world.stageEvent]?.tick?.(this);
    this.sweepDead();
    if (this.phase === 'wave' && !this.practice && this.queue.length === 0 && this.enemies.length === 0) this.waveCleared();
  }

  private beginWave(): void {
    this.phase = 'wave';
    this.timer = 0;
    this.waveStartTick = this.tick;
    const wave = this.waveDef(this.waveIndex);
    this.queue.length = 0;
    for (const g of wave.groups) {
      const spacing = g.spacing ?? DEFAULT_SPACING[g.unit];
      const route = this.map.routeIndex(g.route, g.unit === 'flyer');
      for (let i = 0; i < g.count; i++) this.queue.push({ tick: this.tick + 1 + sec(g.delay + i * spacing), kind: g.unit, route });
    }
    this.queue.sort((a, b) => a.tick - b.tick);
    this.emit('waveStart', '', 0, this.waveIndex + 1);
  }

  /** The scripted wave, or a generated one past wave 10 in endless mode (§10.3). */
  waveDef(index: number): WaveDef {
    if (index < this.world.waves.length) return this.world.waves[index]!;
    const n = index + 1;
    const roll = (k: number) => hash2(this.config.seed + n * 131, k);
    const size = 1 + (n - 10) * 0.12;
    const groups: WaveDef['groups'] = [];
    const routes = this.map.groundRoutes;
    if (n % ENDLESS.bossEvery === 0) groups.push({ unit: 'boss', count: 1, delay: 0 });
    else if (n % ENDLESS.miniBossEvery === 0) groups.push({ unit: 'miniBoss', count: 1, delay: 0 });
    const base: Record<string, number> = { runner: 14, soldier: 10, shieldbearer: 6, flyer: 8, brute: 3 };
    let delay = 0;
    for (let i = 0; i < 3 + (n % 2); i++) {
      const unit = ROLE_ORDER[Math.floor(roll(i) * ROLE_ORDER.length)]!;
      groups.push({
        unit, count: Math.max(1, Math.round(base[unit]! * size * (0.6 + roll(i + 50) * 0.8))), delay,
        route: routes[Math.floor(roll(i + 99) * routes.length)]!.name,
      });
      delay += 3 + roll(i + 200) * 5;
    }
    return { groups };
  }

  private updateEnemies(): void {
    const t = this.tick;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (t % 6 === 0) {
        e.hist[e.histHead] = e.dist;
        e.histHead = (e.histHead + 1) % HIST;
      }
      if ((t + e.id) % 30 === 0) {
        if (t < e.burnUntil) this.damage(e, e.burnDps * 0.5, 'elemental', 'sun', null, 0, true);
        if (!e.dead && t < e.bleedUntil) this.damage(e, e.bleedDps * 0.5, 'physical', undefined, null, 0, true);
        if (e.dead) continue;
      }
      if (e.boss) this.updateBoss(e);
      if (e.dead) continue;
      const v = this.speedOf(e);
      if (v > 0) {
        const was = e.dist;
        e.dist += v / 60;
        const len = this.map.routes[e.route]!.length;
        if (e.dist >= len) {
          this.leak(e);
          continue;
        }
        this.map.posAt(e.route, e.dist, e);
        // Maps with doors only: say when somebody goes through one, for the view and the sound.
        if (this.map.portals.length && !e.flying) this.throughDoor(e, was);
      }
    }
  }

  /** Emit `fx` 'door' as a walker passes the half-way point of a door step: (x, z) is the door entered, (x2, z2) its twin. */
  private throughDoor(e: Enemy, was: number): void {
    const i = Math.floor(e.dist), pi = this.map.routes[e.route]!.portal[i]!;
    if (pi < 0 || was < i || was - i >= 0.5 || e.dist - i < 0.5) return;
    const p = this.map.portals[pi]!;
    if (p.kind === 'door') this.emit('fx', 'door', e.id, pi, p.ax, p.az, p.bx, p.bz);
  }

  /** Current speed in tiles per second after freezes, stuns and capped slows. */
  speedOf(e: Enemy): number {
    const t = this.tick;
    if (t < e.frozenUntil || t < e.stunUntil || t < e.haltUntil || (e.c.held ?? 0) > t) return 0;
    let v = e.baseSpeed;
    if (t < e.speedUntil) v *= e.speedMul;
    if (t >= e.ignoreSlowUntil && e.slows.length) {
      let keep = 1;
      for (let i = e.slows.length - 1; i >= 0; i--) {
        const s = e.slows[i]!;
        if (s.until <= t) e.slows.splice(i, 1);
        else keep *= 1 - s.pct;
      }
      const cap = e.boss ? STATUS.slowCapBoss : STATUS.slowCap;
      v *= Math.max(1 - cap, keep);
    }
    return v;
  }

  private updateBoss(e: Enemy): void {
    const boss = e.boss!;
    for (let i = 0; i < boss.abilities.length; i++) {
      const a = boss.abilities[i]!, st = e.abilities[i]!, impl = ABILITIES[a.type];
      if (!impl) continue;
      impl.tick?.(this, e, a, st);
      if (e.dead) return;
      if (st.windupUntil >= 0) {
        if (this.tick >= st.windupUntil) {
          st.windupUntil = -1;
          this.emit('bossAbility', a.type, e.id, 0, e.x, e.z);
          impl.fire?.(this, e, a, st);
          if (a.every) st.next = this.tick + sec(a.every);
        }
        continue;
      }
      let go = false;
      if (a.atHp && st.hpIdx < a.atHp.length && e.hp / e.maxHp <= a.atHp[st.hpIdx]!) {
        st.hpIdx++;
        go = true;
      } else if (a.every && !a.atHp && this.tick >= st.next && this.tick >= e.haltUntil) go = true;
      if (go) {
        st.windupUntil = this.tick + sec(a.telegraph);
        if (a.params.halt) e.haltUntil = Math.max(e.haltUntil, st.windupUntil);
        this.emit('bossTelegraph', a.type, e.id, a.telegraph, e.x, e.z);
        impl.windup?.(this, e, a, st);
      }
    }
  }

  private leak(e: Enemy): void {
    if (this.practice) {
      // She is not at stake here: whoever reaches Her bows out.
      this.dismiss(e);
      return;
    }
    e.dead = true;
    this.stats.leaks++;
    const before = this.lives;
    const cost = e.kind === 'boss' ? (this.diff.bossLeakLives ?? before) : e.lifeCost;
    const remaining = this.invulnerable ? before : Math.max(0, before - cost);
    const rescued = !this.invulnerable && remaining === 0 && this.boost('secondWind') > 0 && !this.secondWindUsed;
    this.lives = rescued ? 1 : remaining;
    this.emit('leak', e.kind, e.id, before - this.lives, e.x, e.z);
    if (rescued) {
      this.secondWindUsed = true;
      for (const o of this.enemies) if (!o.dead) this.stun(o, 3, true);
      this.emit('secondWind');
    } else if (!this.invulnerable && !this.lives) {
      this.phase = 'defeat';
      this.emit('defeat', '', 0, this.waveIndex + 1);
    }
  }

  private updateChampion(): void {
    const c = this.champion;
    if (!c) return;
    const F = FAVOUR.champion;
    if (this.tick >= c.until) {
      this.champion = null;
      this.emit('championEnd', '', 0, 0, c.x, c.z);
      return;
    }
    // Hold up to three non-boss ground enemies that reach him; he stops walking while he holds any.
    c.held = c.held.filter((id) => this.enemy(id));
    let bossNear = false;
    for (const e of this.enemies) {
      if (e.dead || e.flying) continue;
      const d2 = (e.x - c.x) ** 2 + (e.z - c.z) ** 2;
      if (d2 > 0.8 * 0.8) continue;
      if (e.boss) {
        this.holdSlow(e, 'champion', F.bossSlow);
        if (e.kind === 'boss') bossNear = true;
      } else if (c.held.includes(e.id)) e.c.held = this.tick + 2;
      else if (c.held.length < F.blocks) {
        c.held.push(e.id);
        e.c.held = this.tick + 2;
      }
    }
    if (c.held.length === 0 && !bossNear) {
      c.dist = Math.max(0.5, c.dist - F.speed / 60);
      this.map.posAt(c.route, c.dist, c);
    }
    if (--c.cd <= 0) {
      let target: Enemy | null = null, bd = 1.6 * 1.6;
      for (const e of this.enemies) {
        if (e.dead || e.flying) continue;
        const d2 = (e.x - c.x) ** 2 + (e.z - c.z) ** 2;
        if (d2 < bd) { bd = d2; target = e; }
      }
      if (target) {
        c.cd = sec(F.interval);
        const tx = target.x, tz = target.z;
        this.emit('fx', 'championHit', 0, 0, tx, tz);
        for (const e of [...this.enemies])
          if (!e.dead && !e.flying && (e.x - tx) ** 2 + (e.z - tz) ** 2 <= F.splash * F.splash) this.damage(e, F.damage, 'physical', undefined, null);
      }
    }
  }

  private updateTowers(): void {
    for (const t of this.towers) t.auraRate = t.auraRange = t.auraDamage = t.auraCdRate = t.auraLantern = 0;
    for (const t of this.towers) if (this.tick >= t.disabledUntil) BEHAVIOURS[t.def]?.preUpdate?.(this, t);
    const peal = this.tick < (this.g.grandPealUntil ?? 0) ? 2 : 1;
    for (const t of this.towers) {
      if (t.powerCd > 0) {
        t.powerCd -= peal * (1 + t.auraCdRate);
        if (t.powerCd <= 0) {
          t.powerCd = 0;
          this.emit('powerReady', t.def, t.id, 0, t.cx, t.cz);
        }
      }
      if (this.tick < t.disabledUntil) continue;
      if (t.disabledKind) t.disabledKind = '';
      const b = BEHAVIOURS[t.def];
      if (!b) continue;
      b.update(this, t);
      if (t.power === 'active' && t.autoCast && t.powerCd <= 0 && this.phase === 'wave' && b.autoCast?.(this, t)) this.startCooldown(t);
    }
  }

  private updateProjectiles(): void {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const target = p.target >= 0 ? this.enemy(p.target) : undefined;
      if (target) { p.tx = target.x; p.tz = target.z; }
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), step = p.speed / 60;
      if (d > step) {
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
        continue;
      }
      p.x = p.tx;
      p.z = p.tz;
      p.dead = true;
      const owner = this.tower(p.owner);
      const def = owner ? TOWERS[owner.def] : undefined;
      if (target && def?.family === 'physical' && this.tick < target.parryUntil) {
        this.emit('fx', 'parry', target.id, 0, target.x, target.z);
        continue;
      }
      if (owner || p.owner < 0) BEHAVIOURS[(owner?.def ?? p.kind) as TowerId]?.onProjectileHit?.(this, p, owner, target ?? null);
    }
  }

  private updateZones(): void {
    for (const zn of this.zones) {
      if (this.tick >= zn.until) continue;
      const owner = zn.owner >= 0 ? (this.tower(zn.owner) ?? null) : null;
      const r2 = zn.r * zn.r;
      for (const e of this.enemies) {
        if (e.dead || e.flying || (e.x - zn.x) ** 2 + (e.z - zn.z) ** 2 > r2) continue;
        if (zn.slow > 0) this.holdSlow(e, 'zone:' + zn.kind, zn.slow);
        if (zn.dps > 0) this.dot(e, zn.dps, 'physical', undefined, owner);
      }
    }
  }

  private sweepDead(): void {
    let w = 0;
    for (const e of this.enemies) {
      if (e.dead) {
        this.byId.delete(e.id);
        if (e.id === this.bossId) this.bossId = -1;
      } else this.enemies[w++] = e;
    }
    this.enemies.length = w;
    w = 0;
    for (const p of this.projectiles) if (!p.dead) this.projectiles[w++] = p;
    this.projectiles.length = w;
    w = 0;
    for (const zn of this.zones) if (this.tick < zn.until) this.zones[w++] = zn;
    this.zones.length = w;
  }

  private clearField(): void {
    this.queue.length = 0;
    for (const e of this.enemies) e.dead = true;
    this.enemies.length = 0;
    this.byId.clear();
    this.projectiles.length = 0;
    this.zones.length = 0;
    this.champion = null;
    this.bossId = -1;
    this.g = {};
    for (const t of this.towers) {
      t.cd = 0;
      t.s = {};
      t.critNext = false;
      t.disabledUntil = 0;
      t.disabledKind = '';
      t.rangeMulUntil = t.rateMulUntil = t.dreadUntil = 0;
      t.powerCd = Math.ceil(t.powerCd);
      BEHAVIOURS[t.def]?.onChange?.(this, t);
    }
  }

  private waveCleared(): void {
    const n = this.waveIndex + 1;
    this.addCoins((ECONOMY.waveBonusBase + ECONOMY.waveBonusPerWave * n) * coinScale('waveBonus', this.worldIndex, this.config.world));
    this.addFavour(FAVOUR.perWave);
    for (const t of this.towers) BEHAVIOURS[t.def]?.onWaveCleared?.(this, t);
    this.stats.wavesCleared++;
    // Normalise transient state so a resumed run and an uninterrupted run are identical from here (§17).
    this.clearField();
    this.waveIndex++;
    this.emit('waveCleared', '', 0, n);
    if (this.world.stageEvent) STAGE_EVENTS[this.world.stageEvent]?.onWaveCleared?.(this, n);
    if (n >= 10 && !this.config.endless) {
      this.phase = 'victory';
      this.emit('victory', '', 0, this.lives);
      return;
    }
    if (n === 10) this.emit('victory', 'endless', 0, this.lives);
    if (this.autoStart) {
      this.phase = 'intermission';
      this.timer = sec(ECONOMY.intermissionSeconds);
    } else this.phase = 'between';
    this.lastSnapshot = this.snapshot();
    this.emit('autosave', 'wave');
  }

  // ───────────────────────────── saving and hashing ─────────────────────────────

  snapshot(): RunSnapshot {
    return {
      v: 1, config: { ...this.config, boosts: { ...this.config.boosts }, towers: [...this.config.towers], spells: [...this.config.spells], autoStart: this.autoStart },
      tick: this.tick, rng: this.rng.state, waveIndex: this.waveIndex, coins: this.coins, lives: this.lives, favour: this.favour,
      championUsed: this.championUsed, secondWindUsed: this.secondWindUsed, eggsFound: [...this.eggsFound],
      stats: { ...this.stats, towerTypes: [...this.stats.towerTypes] },
      nextId: this.nextId,
      towers: this.towers.map((t) => ({
        id: t.id, def: t.def, x: t.x, z: t.z, tier: t.tier, power: t.power, targeting: t.targeting, powerCd: Math.ceil(t.powerCd),
        spent: t.spent, autoCast: t.autoCast, dealt: t.dealt, paid: this.stepCosts(t),
        refundable: t.placedInPause && t.placedWave === this.waveIndex && !t.hasFired,
      })),
    };
  }

  /** What each of the tower's steps cost, in order, with today's price wherever none was recorded. */
  private stepCosts(t: Tower): number[] {
    const def = TOWERS[t.def], out: number[] = [];
    for (let i = 0; i < t.tier; i++) out.push(t.paid?.[i] ?? this.price(def.upgrades[i]!.cost, 'upgrade'));
    if (t.power) out[4] = t.paid?.[4] ?? this.price(def.powers[t.power].cost, 'upgrade');
    return out;
  }

  /** Rebuild a stage from a wave-boundary snapshot. It waits in 'between' (or 'prepare' before wave 1). */
  static restore(snap: RunSnapshot, opts: SimOptions): Sim {
    const sim = new Sim({ ...snap.config, towers: [...snap.config.towers] }, opts);
    sim.tick = snap.tick;
    sim.rng.state = snap.rng;
    sim.waveIndex = snap.waveIndex;
    sim.lives = snap.lives;
    sim.favour = snap.favour;
    sim.championUsed = snap.championUsed;
    sim.secondWindUsed = snap.secondWindUsed;
    sim.eggsFound = [...snap.eggsFound];
    sim.coins = 1e9;
    if (!Number.isSafeInteger(snap.nextId) || snap.nextId < 1) throw new Error('Invalid next ID');
    const ids = new Set<number>();
    for (const s of snap.towers) {
      if (!Number.isSafeInteger(s.id) || s.id < 1 || s.id >= snap.nextId || ids.has(s.id)) throw new Error('Invalid tower ID');
      if (!Number.isInteger(s.tier) || s.tier < 0 || s.tier > 4 || (s.power && s.tier !== 4)) throw new Error('Invalid tier');
      ids.add(s.id);
      if (!sim.config.towers.includes(s.def)) sim.config.towers.push(s.def);
      // A temporary ID can coincide with a previous tower's final ID after a sale.
      sim.nextId = s.id;
      if (!sim.place(s.def, s.x, s.z)) throw new Error('Invalid tower footprint');
      const t = sim.towers[sim.towers.length - 1]!;
      t.tier = s.tier;
      t.power = s.power;
      t.targeting = s.targeting;
      t.spent = s.spent;
      // A save from before downgrading existed has no record of prices paid: today's prices stand in.
      t.paid = s.paid ? [...s.paid] : sim.stepCosts(t);
      t.autoCast = s.autoCast;
      t.dealt = s.dealt;
      t.placedInPause = s.refundable === true;
      t.placedWave = t.placedInPause ? snap.waveIndex : -1;
      sim.refresh(t);
      t.powerCd = s.powerCd;
      t.powerMax = Math.max(s.powerCd, sec(TOWERS[s.def].powers.active.cooldown * sim.diff.cooldownMul * (1 - sim.boost('shortFuse'))));
    }
    sim.coins = snap.coins;
    sim.nextId = snap.nextId;
    sim.stats = { ...snap.stats, towerTypes: [...snap.stats.towerTypes] };
    sim.phase = snap.waveIndex === 0 && snap.tick === 0 ? 'prepare' : 'between';
    sim.events.length = 0;
    sim.lastSnapshot = sim.snapshot();
    return sim;
  }

  /** Order-sensitive FNV-1a hash of the whole mutable state, for determinism checks. */
  hash(): string {
    let h = 0x811c9dc5;
    const f = new Float64Array(1), b = new Uint8Array(f.buffer);
    const add = (v: number) => {
      f[0] = v;
      for (let i = 0; i < 8; i++) h = Math.imul(h ^ b[i]!, 0x01000193) >>> 0;
    };
    add(this.tick); add(this.rng.state); add(this.waveIndex); add(this.coins); add(this.lives); add(this.favour); add(this.timer);
    add(['prepare', 'countdown', 'wave', 'intermission', 'between', 'victory', 'defeat'].indexOf(this.phase));
    for (const t of this.towers) {
      add(t.id); add(t.x); add(t.z); add(t.tier); add(t.power === 'active' ? 1 : t.power === 'alwaysOn' ? 2 : 0);
      add(t.cd); add(t.powerCd); add(t.spent); add(t.dealt); add(t.disabledUntil);
    }
    for (const e of this.enemies) { add(e.id); add(e.dist); add(e.hp); add(e.frozenUntil); add(e.stunUntil); }
    for (const p of this.projectiles) { add(p.id); add(p.x); add(p.z); }
    add(this.stats.kills); add(this.stats.leaks);
    // Only practice stages add to the hash here, so every campaign hash is what it was before they existed.
    if (this.practice) { add(this.marchAt); add(this.marchTurn); add(this.practice.roles.length); }
    return h.toString(16).padStart(8, '0');
  }
}
