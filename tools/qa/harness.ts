// The tower QA harness (decision 34): one tower, one kind of enemy, the Training Ground, everything measured.
//
// A cell is one tower at one tier with one power state, facing a fixed parade of one enemy kind on the Training
// Ground map under the practice rules (no lives, a bottomless purse, nobody else on the road). The harness marches
// the parade itself instead of using `PRACTICE.march`, so that every cell sees exactly the same enemies at the
// same ticks, and it adds a mini-boss and a boss "as bodies": plain `BossDef`s with no abilities.
//
// Two parades are used. In the `sponge` parade nobody can die (a million health each), which measures what the
// tower puts out: damage, shots, statuses, pushes. In the `real` parade the enemies have their Training Ground
// health, which measures what that output achieves: kills, sweeps, who reaches Her.
import { DAMAGE_TABLE, ECONOMY, STATUS } from '../../src/data/economy';
import { ENEMIES } from '../../src/data/enemies';
import { PRACTICE, stageWorld } from '../../src/data/practice';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import type { BossDef, PowerChoice, StageWorld, Stats, TowerId, UnitKind } from '../../src/data/types';
import { Sim } from '../../src/sim/sim';
import type { Enemy, Tower } from '../../src/sim/types';

export const KINDS: UnitKind[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute', 'miniBoss', 'boss'];
export const TOWER_IDS: TowerId[] = TOWER_LIST.map((d) => d.id);
/** The seven states of a tower: tiers 0 to 4 without a power, then tier 4 with each power. */
export const STATES: { tier: number; power: PowerChoice | null; label: string }[] = [
  { tier: 0, power: null, label: 'T0' }, { tier: 1, power: null, label: 'T1' }, { tier: 2, power: null, label: 'T2' },
  { tier: 3, power: null, label: 'T3' }, { tier: 4, power: null, label: 'T4' },
  { tier: 4, power: 'active', label: 'T4+A' }, { tier: 4, power: 'alwaysOn', label: 'T4+B' },
];

const BODY: BossDef = { id: 'qaBody', defence: 'none', healthMul: 1, speedMul: 1, immuneFrost: false, immuneKnockback: false, abilities: [] };
/** The Training Ground with two plain bodies to stand in for a mini-boss and a boss. */
export const YARD: StageWorld = { ...stageWorld('training'), miniBoss: { ...BODY, id: 'qaMiniBody' }, boss: BODY };

/** Where things stand. The road runs east along z = 9 (dist d is at x = 1 + d), then up, back west along z = 5. */
export const SITE = {
  one: { x: 8, z: 10 }, // 1×1 towers: one tile south of the front stretch (dist 7)
  wide: { x: 5, z: 7 }, // 2×2 towers: centre (5.5, 7.5), 1.5 from the front stretch and 2.5 from the middle pass
  bell: { 1: [{ x: 9, z: 10 }, { x: 7, z: 10 }], 2: [{ x: 7, z: 7 }, { x: 7, z: 8 }] } as Record<1 | 2, { x: number; z: number }[]>,
  farBell: { x: 14, z: 7 }, // out of reach of both sites at every Bell tier
};
export const SECONDS = 45;
/** How far along the road the head of the parade is when the harness casts an ACTIVE power. */
export const CAST_AT = { one: 8.5, wide: 10, latest: 20 };
export const PARADE = { roles: 6, bodies: 1, gap: 0.6, spongeHealth: 1e6 };

export type Mode = 'sponge' | 'real';
export interface BellSetup { tier: number; power: PowerChoice | null; where?: 'near' | 'far' | 'two'; then?: 'sell' | 'silence' | 'frozen' }
export interface Setup { tower: TowerId; tier: number; power: PowerChoice | null; kind: UnitKind; bell?: BellSetup | null; count?: number; seconds?: number }

export type StatusName = 'slow' | 'freeze' | 'stun' | 'burn' | 'soak' | 'sunder' | 'mark' | 'bleed' | 'hex' | 'amplify' | 'chill' | 'knockback';
/** `n` applications, the largest `strength` and `duration` (s) of one application, mean `seconds` under it per enemy. */
export interface StatusStat { n: number; strength: number; duration: number; seconds: number }

export interface Metrics {
  setup: Setup; mode: Mode; enemies: number;
  /** Effective range and attack-rate multiplier as the sim computes them (sampled with enemies in range). */
  range: number; rate: number; rateMax: number; cooldown: number;
  /** Health actually removed; `raw` is what `Sim.damage` reported (overkill included), `flat` what was taken otherwise. */
  damage: number; dps: number; raw: number; flat: number; continuous: number;
  hits: number; hitValues: Record<string, number>;
  fires: number; fireV: Record<string, number>; fireGap: number; firstReach: number; firstFlight: number;
  fx: Record<string, number>; fxSpan: Record<string, number>; fxMaxV: Record<string, number>;
  status: Record<StatusName, StatusStat>; slowBy: Record<string, { pct: number; duration: number }>; sunderWard: boolean;
  zones: Record<string, { n: number; duration: number; slow: number; dps: number }>;
  kills: number; swept: number; reachedHer: number; bounty: number; favour: number;
  powerUses: number; powerAt: number; rolled: number;
  /** Mean ticks of cooldown shed per tick, outside and during a Grand Peal (0 when never sampled). */
  cdRate: number; cdPeal: number;
  /** The most health removed in any one second. */
  peak: number;
  /** Per enemy, in parade order: health lost and the furthest it was thrown back in one tick. */
  lost: number[]; thrown: number[]; resist: number;
  /** How far along the road (tiles from the gate) the furthest enemy still on it stood at the end. */
  head: number;
}

/** A tower's stats at a tier, as `Sim.refresh` builds them. */
export function statsAt(id: TowerId, tier: number): Stats {
  const def = TOWERS[id];
  const s: Stats = { ...def.base };
  for (let i = 0; i < tier; i++) Object.assign(s, def.upgrades[i]!.set);
  return s;
}

/** §6.5 for a tower's family against a kind of enemy, with the Archer's armour pierce. */
export function tableMul(id: TowerId, kind: UnitKind, pierce = 0): number {
  const fam = TOWERS[id].family;
  if (fam === 'support') return 0;
  const def = ENEMIES[kind].defence;
  let m: number = DAMAGE_TABLE[fam][def];
  if (fam === 'physical' && def === 'armour' && pierce > 0) m = 1 - (1 - m) * (1 - pierce);
  return m;
}

const key = (v: number): string => String(Math.round(v * 1000) / 1000);
const bump = (o: Record<string, number>, k: string, by = 1): void => { o[k] = (o[k] ?? 0) + by; };

interface Watch { e: Enemy; hp: number; dist: number; frozen: number; stun: number; burn: number; soak: number; sunder: number; mark: number; bleed: number; hex: number; amp: number; chill: number; slows: Map<string, number> }

function place(sim: Sim, id: TowerId, at: { x: number; z: number }, tier: number, power: PowerChoice | null): Tower {
  if (!sim.apply({ type: 'PlaceTower', tower: id, x: at.x, z: at.z })) throw new Error(`qa: cannot place ${id} at ${at.x},${at.z}`);
  const t = sim.towers[sim.towers.length - 1]!;
  for (let i = 0; i < tier; i++) sim.apply({ type: 'Upgrade', id: t.id });
  if (power) sim.apply({ type: 'ChoosePower', id: t.id, choice: power });
  return t;
}

/** Play one cell and measure it. Deterministic: the same setup always gives the same numbers. */
export function runCell(setup: Setup, mode: Mode = 'sponge'): Metrics {
  const def = TOWERS[setup.tower];
  const sim = new Sim(
    {
      world: 'training', difficulty: PRACTICE.difficulty, seed: 1, boosts: {}, towers: TOWER_IDS, spells: [], champion: false,
      autoStart: false, endless: false, practice: { roles: [], toughness: 'normal' },
    },
    { world: YARD },
  );
  const t = place(sim, setup.tower, def.footprint === 2 ? SITE.wide : SITE.one, setup.tier, setup.power);
  const bells: Tower[] = [];
  if (setup.bell) {
    const spots = setup.bell.where === 'far' ? [SITE.farBell] : SITE.bell[def.footprint].slice(0, setup.bell.where === 'two' ? 2 : 1);
    for (const at of spots) bells.push(place(sim, 'bell', at, setup.bell.tier, setup.bell.power));
  }
  sim.drainEvents();
  sim.step();
  const rate0 = sim.towerRate(t);

  const status = {} as Record<StatusName, StatusStat>;
  for (const n of ['slow', 'freeze', 'stun', 'burn', 'soak', 'sunder', 'mark', 'bleed', 'hex', 'amplify', 'chill', 'knockback'] as StatusName[]) status[n] = { n: 0, strength: 0, duration: 0, seconds: 0 };
  const m: Metrics = {
    setup, mode, enemies: 0, range: 0, rate: 0, rateMax: 0, cooldown: 0, damage: 0, dps: 0, raw: 0, flat: 0, continuous: 0, hits: 0, hitValues: {},
    fires: 0, fireV: {}, fireGap: 0, firstReach: -1, firstFlight: -1, fx: {}, fxSpan: {}, fxMaxV: {}, status, slowBy: {}, sunderWard: false, zones: {},
    kills: 0, swept: 0, reachedHer: 0, bounty: 0, favour: 0, powerUses: 0, powerAt: -1, cdRate: 0, cdPeal: 0, peak: 0, rolled: 0, lost: [], thrown: [], resist: ENEMIES[setup.kind].controlResist, head: 0,
  };

  // Everything that goes through Sim.damage, per enemy per tick, so that flat losses (Entropy, Unmaking) can be told apart.
  const dealt = new Map<number, number>();
  const damage = sim.damage.bind(sim);
  sim.damage = (e, amount, family, element, src, pierce, continuous) => {
    const d = damage(e, amount, family, element, src, pierce, continuous);
    m.raw += d;
    if (continuous) m.continuous += d;
    dealt.set(e.id, (dealt.get(e.id) ?? 0) + d);
    return d;
  };

  const boss = setup.kind === 'boss' || setup.kind === 'miniBoss';
  const count = setup.count ?? (boss ? PARADE.bodies : PARADE.roles);
  const route = sim.map.routeIndex(undefined, setup.kind === 'flyer');
  const watch: Watch[] = [];
  // A Bell's toll is heard in the air as well.
  const air = def.hitsAir || setup.tower === 'bell';
  const fireTicks: number[] = [];
  const fxFirst: Record<string, number> = {};
  const seenZones = new Set<number>();
  let firstFire = -1, cdBefore = -1, cdTicks = 0, pealTicks = 0, bellCast = false, afterDone = false, bucket = 0;
  const ticks = Math.round((setup.seconds ?? SECONDS) * 60);
  const inReach = (): number => {
    const r = sim.towerRange(t, t.stats.range ?? t.stats.aura ?? 0);
    let n = 0;
    for (const w of watch) if (!w.e.dead && (air || !w.e.flying) && Math.hypot(w.e.x - t.cx, w.e.z - t.cz) <= r) n++;
    return n;
  };

  for (let tick = 0; tick < ticks; tick++) {
    if (watch.length < count && tick === Math.round(watch.length * PARADE.gap * 60)) {
      const e = sim.spawnEnemy(setup.kind, route);
      if (mode === 'sponge') e.hp = e.maxHp = PARADE.spongeHealth;
      watch.push({ e, hp: e.hp, dist: e.dist, frozen: 0, stun: 0, burn: 0, soak: 0, sunder: 0, mark: 0, bleed: 0, hex: 0, amp: 0, chill: 0, slows: new Map() });
    }
    // The harness is the player: it casts an ACTIVE power once, when the head of the parade has passed the tower
    // (far enough along that a boulder has its eight tiles to roll and a rewind somewhere to send them).
    const near = inReach();
    const alive = watch.filter((w) => !w.e.dead);
    const head = alive.reduce((d, w) => Math.max(d, w.e.dist), 0);
    // In the real parade the tower may have killed them by then, so half the parade in reach is enough there.
    if (head >= (def.footprint === 2 ? CAST_AT.wide : CAST_AT.one) || tick >= CAST_AT.latest * 60 || (mode === 'real' && near >= Math.ceil(count / 2))) {
      if (setup.power === 'active' && m.powerUses === 0 && m.powerAt < 0 && setup.tower !== 'bell') {
        const lead = alive.filter((w) => !w.e.flying).sort((x, y) => y.e.dist - x.e.dist)[0]?.e;
        const mid = alive[Math.floor(alive.length / 2)]?.e;
        const aim = setup.tower === 'catapult' ? lead : mid;
        if (sim.apply({ type: 'UsePower', id: t.id, x: aim?.x, z: aim?.z })) {
          m.powerAt = tick;
          if (setup.tower === 'catapult') m.rolled = t.s.bDist! - t.s.bEnd!;
        } else m.powerAt = -2; // refused (a ground-only power with only Flyers on the road): do not keep asking
      }
      if (!bellCast) {
        for (const b of bells.length ? bells : setup.tower === 'bell' ? [t] : [])
          if (b.power === 'active' && sim.apply({ type: 'UsePower', id: b.id })) { bellCast = true; if (b === t) m.powerAt = tick; }
      }
    }
    // "The effect ends when the Bell is sold, silenced or frozen": do that a third of the way in; the rest shows it.
    if (setup.bell?.then && !afterDone && tick >= ticks / 3) {
      afterDone = true;
      for (const b of bells) {
        if (setup.bell.then === 'sell') sim.apply({ type: 'Sell', id: b.id });
        else sim.disableTower(b, SECONDS, setup.bell.then);
      }
    }
    let nearest = Infinity;
    for (const w of alive) if (air || !w.e.flying) nearest = Math.min(nearest, Math.hypot(w.e.x - t.cx, w.e.z - t.cz));
    cdBefore = t.powerCd;
    sim.step();
    if (cdBefore > 0 && t.powerCd > 0) {
      if (sim.tick <= (sim.g.grandPealUntil ?? 0)) { m.cdPeal += cdBefore - t.powerCd; pealTicks++; }
      else { m.cdRate += cdBefore - t.powerCd; cdTicks++; }
    }
    // Rate and range do not depend on who is on the road. `rate` is the steady one: outside a Grand Peal, and after
    // whatever was done to the Bell.
    m.range = sim.towerRange(t, t.stats.range ?? t.stats.aura ?? 0);
    const r = sim.towerRate(t);
    if (sim.tick > (sim.g.grandPealUntil ?? 0) && (afterDone || !setup.bell?.then)) m.rate = r;
    m.rateMax = Math.max(m.rateMax, r);
    void near;

    for (const ev of sim.drainEvents()) {
      if (ev.type === 'hit') { m.hits++; bump(m.hitValues, key(ev.v)); if (m.firstFlight < 0 && firstFire >= 0) m.firstFlight = sim.tick - firstFire; }
      else if (ev.type === 'fire' && ev.id === t.id) {
        if (setup.tower === 'tide' && ev.v > 0) { bump(m.fx, 'secondWave'); continue; }
        m.fires++;
        bump(m.fireV, key(ev.v));
        fireTicks.push(sim.tick);
        if (firstFire < 0) {
          firstFire = sim.tick;
          // Where the nearest enemy stood before this tick: a wave or a rewind has already moved them by now.
          m.firstReach = nearest;
        }
      } else if (ev.type === 'fx') {
        bump(m.fx, ev.s);
        fxFirst[ev.s] ??= sim.tick;
        m.fxSpan[ev.s] = sim.tick - fxFirst[ev.s]!;
        m.fxMaxV[ev.s] = Math.max(m.fxMaxV[ev.s] ?? 0, ev.v);
        if (ev.s === 'swept') m.swept++;
        if (ev.s === 'dismissed') m.reachedHer++;
      } else if (ev.type === 'enemyDied' || ev.type === 'bossDied') m.kills++;
      else if (ev.type === 'powerUsed' && ev.id === t.id) { m.powerUses++; m.cooldown = ev.v; }
    }
    for (const zn of sim.zones) {
      if (seenZones.has(zn.id)) continue;
      seenZones.add(zn.id);
      const z = (m.zones[zn.kind] ??= { n: 0, duration: 0, slow: 0, dps: 0 });
      z.n++;
      z.duration = Math.max(z.duration, (zn.until - sim.tick) / 60);
      z.slow = Math.max(z.slow, zn.slow);
      z.dps = Math.max(z.dps, zn.dps);
    }

    // What each enemy carries after this tick.
    const now = sim.tick;
    const note = (name: StatusName, until: number, was: number, strength: number): number => {
      const s = status[name];
      if (until > was && until > now) { s.n++; s.duration = Math.max(s.duration, (until - now) / 60); s.strength = Math.max(s.strength, strength); }
      if (until > now) s.seconds += 1 / 60;
      return until;
    };
    for (const w of watch) {
      const e = w.e;
      const got = dealt.get(e.id) ?? 0;
      const lost = w.hp - e.hp;
      if (lost > 0) { m.damage += lost; bucket += lost; m.flat += Math.max(0, lost - got); }
      w.hp = e.hp;
      if (e.dead) continue;
      if (e.dist < w.dist - 1e-6) {
        const back = w.dist - e.dist, k = status.knockback;
        k.n++; k.strength = Math.max(k.strength, back); k.seconds += back;
        m.thrown[watch.indexOf(w)] = Math.max(m.thrown[watch.indexOf(w)] ?? 0, back);
      }
      w.dist = e.dist;
      w.frozen = note('freeze', e.frozenUntil, w.frozen, 1);
      w.stun = note('stun', e.stunUntil, w.stun, 1);
      w.burn = note('burn', e.burnUntil, w.burn, e.burnDps);
      w.soak = note('soak', e.soakedUntil, w.soak, 1);
      w.sunder = note('sunder', e.sunderUntil, w.sunder, 1);
      if (e.sunderUntil > now && e.sunderWard) m.sunderWard = true;
      w.mark = note('mark', e.markedUntil, w.mark, STATUS.marked);
      w.bleed = note('bleed', e.bleedUntil, w.bleed, e.bleedDps);
      w.hex = note('hex', e.hexUntil, w.hex, e.hexPct);
      w.amp = note('amplify', e.ampUntil, w.amp, e.ampMul);
      w.chill = note('chill', e.chillUntil, w.chill, e.chillVuln);
      let keep = 1;
      for (const s of e.slows) {
        if (s.until <= now) continue;
        keep *= 1 - s.pct;
        const was = w.slows.get(s.src) ?? 0;
        if (s.until > was) {
          const by = (m.slowBy[s.src] ??= { pct: 0, duration: 0 });
          by.pct = Math.max(by.pct, s.pct);
          by.duration = Math.max(by.duration, (s.until - now) / 60);
          // A held slow is renewed every tick: count it once, not sixty times a second.
          if (was < now) status.slow.n++;
          status.slow.duration = Math.max(status.slow.duration, (s.until - now) / 60);
        }
        w.slows.set(s.src, s.until);
      }
      if (keep < 1) {
        status.slow.strength = Math.max(status.slow.strength, Math.min(e.boss ? STATUS.slowCapBoss : STATUS.slowCap, 1 - keep));
        status.slow.seconds += 1 / 60;
      }
    }
    dealt.clear();
    if (sim.tick % 60 === 0) { m.peak = Math.max(m.peak, bucket); bucket = 0; }
  }

  m.enemies = watch.length;
  m.head = watch.reduce((d, w) => (w.e.dead ? d : Math.max(d, w.e.dist)), 0);
  for (const n of Object.keys(status) as StatusName[]) if (n !== 'knockback') status[n].seconds /= Math.max(1, watch.length);
  m.lost = watch.map((w) => w.e.maxHp - w.e.hp);
  for (let i = 0; i < watch.length; i++) m.thrown[i] ??= 0;
  const gaps: number[] = [];
  for (let i = 1; i < fireTicks.length; i++) gaps.push(fireTicks[i]! - fireTicks[i - 1]!);
  m.fireGap = (gaps.length ? Math.min(...gaps) : 0) / 60;
  m.dps = m.damage / (setup.seconds ?? SECONDS);
  m.cdRate = cdTicks ? m.cdRate / cdTicks : 0;
  m.cdPeal = pealTicks ? m.cdPeal / pealTicks : 0;
  m.bounty = mode === 'real' ? m.kills * ENEMIES[setup.kind].bounty : 0;
  m.favour = sim.favour;
  if (!m.rate) m.rate = rate0;
  if (!m.rateMax) m.rateMax = m.rate;
  if (!Number.isFinite(m.firstReach)) m.firstReach = -1;
  return m;
}

/** What `Sim.towerRange` should return on the yard: the stat, the owner's +3% a tier, and a Bell's Resonance. */
/** Damage dealt the ordinary way: hits and beams, without flat losses and without the sponge parade's giant Hex bursts. */
export function ordinary(m: Metrics): number {
  let sum = m.continuous;
  for (const [k, n] of Object.entries(m.hitValues)) if (Number(k) < PARADE.spongeHealth / 100) sum += Number(k) * n;
  return sum;
}

export function expectedRange(id: TowerId, tier: number, bellRange = 0): number {
  const s = statsAt(id, tier);
  return (s.range ?? s.aura ?? 0) * (1 + ECONOMY.rangePerTier * tier) * (1 + bellRange);
}

/** Bell takings need a wave to be cleared, which a practice stage never does: one campaign-rules wave on the yard. */
export function bellTakings(tier: number, power: PowerChoice | null, bells = 1): number {
  const sim = new Sim(
    { world: 'greece', difficulty: 'medium', seed: 1, boosts: {}, towers: TOWER_IDS, spells: [], champion: false, autoStart: false, endless: false },
    { world: { ...YARD, waves: Array.from({ length: 10 }, () => ({ groups: [{ unit: 'runner' as const, count: 1, delay: 0 }] })) }, devEnabled: true },
  );
  sim.coins = 1e6;
  for (let i = 0; i < bells; i++) place(sim, 'bell', { x: 2 + i, z: 10 }, tier, power);
  sim.apply({ type: 'StartWave' });
  sim.apply({ type: 'StartWave' });
  sim.drainEvents();
  let paid = 0;
  for (let i = 0; i < 60 * 30 && sim.phase === 'wave'; i++) {
    if (i === 30) sim.apply({ type: 'Dev', action: 'killAll' });
    sim.step();
  }
  // The bells pay after the wave bonus; each payment is its own 'coins' event at the bell.
  for (const ev of sim.drainEvents()) if (ev.type === 'coins' && ev.x >= 2 && ev.x < 2 + bells && ev.z === 10) paid += ev.v;
  return paid;
}
