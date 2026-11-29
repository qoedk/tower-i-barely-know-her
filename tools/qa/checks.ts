// What every cell of the tower matrix is held to (decision 34). Each check compares a measurement from
// harness.ts with the number in src/data (or §6 of the brief), never with a number written here.
import { DAMAGE_TABLE, ECONOMY, STATUS } from '../../src/data/economy';
import { ENEMIES } from '../../src/data/enemies';
import { TOWERS } from '../../src/data/towers';
import type { PowerChoice, Stats, TowerId, UnitKind } from '../../src/data/types';
import { t as tr } from '../../src/i18n/en';
import {
  bellTakings, expectedRange, KINDS, ordinary, PARADE, runCell, SECONDS, STATES, statsAt, tableMul, TOWER_IDS,
  type BellSetup, type Metrics, type Setup,
} from './harness';

export interface Finding { level: 'FAIL' | 'SUSPICIOUS'; where: string; what: string; expected?: string; actual?: string }
export interface Cell { sponge: Metrics; real: Metrics | null }
export type Matrix = Map<string, Cell>;
export const cellKey = (tower: TowerId, label: string, kind: UnitKind): string => `${tower} ${label} vs ${kind}`;

/** `real`: play the real parade as well as the sponge one (default), never, or only against these kinds. */
export interface MatrixOptions { towers?: TowerId[]; kinds?: UnitKind[]; real?: boolean | UnitKind[] }

export function runMatrix(o: MatrixOptions = {}): Matrix {
  const out: Matrix = new Map();
  for (const tower of o.towers ?? TOWER_IDS)
    for (const st of STATES)
      for (const kind of o.kinds ?? KINDS) {
        const setup: Setup = { tower, tier: st.tier, power: st.power, kind };
        out.set(cellKey(tower, st.label, kind), { sponge: runCell(setup, 'sponge'), real: o.real === false || (Array.isArray(o.real) && !o.real.includes(kind)) ? null : runCell(setup, 'real') });
      }
  return out;
}

const TICK = 1 / 60;
/** Tiles from the gate: an enemy still short of this after 45 s has not got past either tower site. */
const HELD_BEFORE = 14;
const f = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/0+$/, ''));
const close = (a: number, b: number, rel = 0.005, abs = 0.002): boolean => Math.abs(a - b) <= abs + rel * Math.abs(b);
/** How many hits landed for (about) this value. */
function has(m: Metrics, v: number): number {
  let n = 0;
  for (const [k, c] of Object.entries(m.hitValues)) if (close(Number(k), v, 0.0005, 0.0011)) n += c;
  return n;
}
const hittable = (tower: TowerId, kind: UnitKind): boolean => TOWERS[tower].hitsAir || !ENEMIES[kind].flying;
const isBody = (kind: UnitKind): boolean => kind === 'boss' || kind === 'miniBoss';

/** Every hit value a cell may show: the tower's amounts times every multiplier it can bring about by itself. */
export function allowedHits(setup: Setup, m: Metrics): number[] {
  const { tower, tier, power, kind } = setup;
  const s = statsAt(tower, tier), def = TOWERS[tower];
  const A = power === 'active' ? def.powers.active.params : null, B = power === 'alwaysOn' ? def.powers.alwaysOn.params : null;
  const fly = ENEMIES[kind].flying;
  let amounts: number[] = [], muls: number[] = [tableMul(tower, kind, s.armourPierce ?? 0)];
  const d = s.damage ?? 0;
  switch (tower) {
    case 'archer': {
      amounts = [d, ...(s.arrows! >= 2 ? [d * s.secondMul!] : [])];
      if (s.critChance! > 0) amounts = amounts.flatMap((v) => [v, v * s.critMul!]);
      if (B) amounts = amounts.flatMap((v) => Array.from({ length: B.bounces! + 1 }, (_, i) => v * B.bounceMul! ** i));
      if (A) amounts.push(A.damage!);
      break;
    }
    case 'catapult': amounts = [d, ...(s.fragments! > 0 ? [d * s.fragmentMul!] : []), ...(A ? [A.damage!] : [])]; break;
    case 'frost': amounts = [d]; muls = [1, 1 + s.chillVuln!]; break;
    case 'storm': {
      const fall = B ? B.falloff! : s.falloff!;
      amounts = Array.from({ length: s.chains! }, (_, i) => d * (1 - fall) ** i);
      if (A) amounts.push(isBody(kind) ? A.bossDamage! : A.damage!);
      if (B) amounts.push(B.zap!);
      break;
    }
    case 'sun': amounts = A ? [A.damage!] : []; break;
    case 'arcane': {
      // Sunder turns Armour (and, from Unravel on, Ward) into no defence; Open Eye adds its amplification.
      amounts = [d];
      muls = [muls[0]!, DAMAGE_TABLE.arcane.none];
      if (B) muls = muls.flatMap((v) => [v, v * B.amp!]);
      // A Hexed enemy that dies bursts for a share of its maximum health (in the sponge parade that is a share of a million).
      if (s.hexPct! > 0) amounts.push((m.mode === 'sponge' ? PARADE.spongeHealth : ENEMIES[kind].health) * s.hexPct!);
      break;
    }
    case 'hourglass': amounts = [d]; break;
    case 'tide': amounts = [d, ...(A ? [A.damage!] : [])]; break;
    case 'crane': amounts = [fly ? d * s.flyerMul! : d]; muls = muls.flatMap((v) => [v, v * STATUS.marked]); break;
    case 'bell': break;
  }
  if (setup.bell) {
    const bs = statsAt('bell', setup.bell.tier);
    const bonus = setup.bell.power === 'alwaysOn' ? TOWERS.bell.powers.alwaysOn.params.damageBonus! : bs.damageBonus!;
    if (bonus > 0) muls = muls.flatMap((v) => [v, v * (1 + bonus)]);
    if (bs.tollEvery! > 0) muls = muls.flatMap((v) => [v, v * 2]);
  }
  return amounts.flatMap((a) => muls.map((x) => Math.max(1, a * x)));
}

class Out {
  list: Finding[] = [];
  constructor(private where: string) {}
  at(where: string): Out { const o = new Out(where); o.list = this.list; return o; }
  fail(what: string, expected?: string | number, actual?: string | number): void { this.push('FAIL', what, expected, actual); }
  odd(what: string, expected?: string | number, actual?: string | number): void { this.push('SUSPICIOUS', what, expected, actual); }
  /** `actual` must equal `expected` (within a tick's worth where `tol` says so). */
  eq(what: string, expected: number, actual: number, tol = 0.002): void { if (!(Math.abs(expected - actual) <= tol + 0.004 * Math.abs(expected))) this.fail(what, expected, actual); }
  ok(cond: boolean, what: string, expected?: string | number, actual?: string | number): void { if (!cond) this.fail(what, expected, actual); }
  private push(level: Finding['level'], what: string, expected?: string | number, actual?: string | number): void {
    const s = (v: string | number | undefined): string | undefined => (typeof v === 'number' ? f(v) : v);
    this.list.push({ level, where: this.where, what, expected: s(expected), actual: s(actual) });
  }
}

function finite(o: unknown, path: string, bad: string[]): void {
  if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) finite(v, `${path}.${k}`, bad);
}

/** Checks that hold for any tower: reach, range, cadence, the damage table, nothing unexplained, nothing NaN. */
function generic(m: Metrics, o: Out): void {
  const { tower, tier, power, kind } = m.setup;
  const s = statsAt(tower, tier);
  const bad: string[] = [];
  finite(m, 'm', bad);
  o.ok(bad.length === 0, 'a measurement is NaN or infinite', 'finite numbers', bad.join(', '));
  const bs = m.setup.bell && m.setup.bell.where !== 'far' && !m.setup.bell.then ? statsAt('bell', m.setup.bell.tier) : null;
  o.eq('effective range', expectedRange(tower, tier, bs?.rangeBonus ?? 0), m.range, 1e-9);
  if (tower === 'bell') { o.ok(m.damage === 0, 'a Bell Tower dealt damage', 0, m.damage); return; }
  if (!hittable(tower, kind)) {
    const touched = Object.entries(m.status).filter(([, v]) => v.n > 0).map(([k]) => k);
    o.ok(m.damage === 0 && m.hits === 0 && touched.length === 0, 'a ground-only tower touched a Flyer', 'no damage, no statuses', `${f(m.damage)} damage, ${touched.join(' ') || 'no statuses'}`);
    return;
  }
  o.ok(m.damage > 0, 'the tower did nothing to a role it is meant to hit', '> 0 damage', m.damage);
  if (m.fires > 0 && m.firstReach >= 0) {
    // `firstReach` is where the nearest enemy stood before the tick it was first shot in: one step outside at most.
    o.ok(m.firstReach <= m.range + ENEMIES[kind].speed * TICK + 1e-6, 'first engaged beyond its range', `<= ${f(m.range)}`, m.firstReach);
    // Unless the gate itself is inside the range, the first shot comes within a few ticks of the first enemy entering it.
    const gate = Math.hypot(1 - (TOWERS[tower].footprint === 2 ? 5.5 : 8), 9 - (TOWERS[tower].footprint === 2 ? 7.5 : 10));
    const slack = ENEMIES[kind].speed * 10 * TICK + 0.02;
    if (gate > m.range + 0.05) o.ok(m.firstReach >= m.range - slack, 'did not engage until the enemy was well inside its range', `>= ${f(m.range - slack)}`, m.firstReach);
  }
  if (s.interval && m.fires >= 2 && tower !== 'sun') {
    const quick = tower === 'archer' && power === 'alwaysOn' ? 1 + TOWERS.archer.powers.alwaysOn.params.speedBonus! : 1;
    // A Grand Peal doubles the rate for a while, so the shortest gap is the pealing one.
    const want = s.interval / (m.rateMax * quick);
    // Never faster than the data allows; and exactly that fast when the parade kept it busy (nobody dies in the sponge parade).
    o.ok(m.fireGap >= want - 2.01 * TICK, 'attacks faster than its interval', want, m.fireGap);
    if (m.mode === 'sponge' && m.fires >= 5) o.ok(m.fireGap <= want + 2.01 * TICK, 'attack interval', want, m.fireGap);
  }
  // Nobody can die in the sponge parade, so a tower that still lets nobody past it holds that kind for ever.
  if (m.mode === 'sponge' && m.status.knockback.n > 0 && m.reachedHer === 0 && m.head < HELD_BEFORE && ENEMIES[kind].controlResist === 0 && !m.setup.bell)
    o.odd('holds this whole parade in front of it indefinitely: in 45 s nobody got past, though nobody can die', 'somebody gets past', `the furthest stood ${f(m.head)} tiles from the gate`);
  const allowed = allowedHits(m.setup, m);
  const strange = Object.keys(m.hitValues).filter((k) => !allowed.some((a) => close(Number(k), a, 0.0005, 0.0011)));
  o.ok(strange.length === 0, 'hit values that the data does not explain', allowed.slice(0, 8).map(f).join(' | '), strange.join(', '));
}

type Row = Partial<Record<UnitKind, Cell>>;
const ROLES: UnitKind[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute'];

/** What each tower's own data and description promise at this tier and power. */
function claims(tower: TowerId, tier: number, power: PowerChoice | null, row: Row, prev: Row | null, o0: Out): void {
  const s = statsAt(tower, tier), def = TOWERS[tower];
  const A = power === 'active' ? def.powers.active.params : null, B = power === 'alwaysOn' ? def.powers.alwaysOn.params : null;
  for (const kind of Object.keys(row) as UnitKind[]) {
    const m = row[kind]!.sponge, real = row[kind]!.real, o = o0.at(`${o0Where(tower, tier, power)} vs ${kind}`);
    if (!hittable(tower, kind) && tower !== 'bell') continue;
    const T = tableMul(tower, kind, s.armourPierce ?? 0), resist = ENEMIES[kind].controlResist, body = isBody(kind), role = !body;
    const d = s.damage ?? 0;
    const control = (sec: number): number => Math.ceil(sec * 60 * (1 - resist)) / 60;
    if (A && tower !== 'bell') {
      o.ok(m.powerUses === 1, 'the ACTIVE power could not be cast', 1, m.powerUses);
      o.eq('cooldown', def.powers.active.cooldown, m.cooldown);
    }
    switch (tower) {
      case 'archer': {
        o.ok(has(m, d * T) > 0, 'arrow damage', d * T, 'never seen');
        o.ok(Object.keys(m.fireV).join() === String(s.arrows), 'arrows per shot', s.arrows, Object.keys(m.fireV).join());
        if (s.arrows! >= 2) o.ok(has(m, d * s.secondMul! * T) > 0, 'second arrow at its share', d * s.secondMul! * T, 'never seen');
        if (s.critChance! > 0) {
          const crits = has(m, d * s.critMul! * T) + has(m, d * s.secondMul! * s.critMul! * T), plain = has(m, d * T) + has(m, d * s.secondMul! * T);
          const share = crits / Math.max(1, crits + plain);
          if (crits + plain >= 60) o.ok(share > s.critChance! * 0.4 && share < s.critChance! * 1.9, 'share of critical shots', s.critChance, share);
        }
        if (A) {
          o.eq('Arrowstorm arrows', A.arrows!, m.fx.arrowstormHit ?? 0);
          o.ok((m.fxSpan.arrowstormHit ?? 0) <= A.duration! * 60, 'Arrowstorm lasts', `<= ${A.duration} s`, (m.fxSpan.arrowstormHit ?? 0) / 60);
          o.ok(has(m, A.damage! * T) > 0, 'Arrowstorm arrow damage', A.damage! * T, 'never seen');
        }
        if (B && role) {
          for (let i = 1; i <= B.bounces!; i++) o.ok(has(m, d * B.bounceMul! ** i * T) > 0, `bounce ${i}`, d * B.bounceMul! ** i * T, 'never seen');
          o.ok(has(m, d * B.bounceMul! ** (B.bounces! + 1) * T) === 0, 'an arrow bounced more often than the data says', B.bounces, `${B.bounces! + 1} or more`);
        }
        break;
      }
      case 'catapult': {
        o.ok(has(m, d * T) > 0, 'stone damage', d * T, 'never seen');
        o.eq('blast radius', s.radius!, m.fxMaxV.stoneImpact ?? 0);
        o.eq('fragments per impact', s.fragments!, (m.fx.fragment ?? 0) / Math.max(1, m.fx.stoneImpact ?? 0));
        if (s.fragments! > 0 && role) o.ok(has(m, d * s.fragmentMul! * T) > 0, 'fragment damage', d * s.fragmentMul! * T, 'never seen');
        const stun = Math.max(s.stun!, A ? A.stun! : 0);
        if (stun > 0) o.eq('stun', control(stun), m.status.stun.duration, TICK);
        else o.ok(m.status.stun.n === 0, 'stunned without Quake Stones', 0, m.status.stun.n);
        if (A) {
          o.ok(has(m, A.damage! * T) > 0, 'Mountainfall damage', A.damage! * T, 'never seen');
          o.eq('Mountainfall rolls', A.roll!, m.rolled);
        }
        if (B) {
          const z = m.zones.rubble;
          o.ok(!!z, 'no rubble was left', 'a rubble zone', 'none');
          if (z) { o.eq('rubble lasts', B.duration!, z.duration, TICK); o.eq('rubble slow', B.slow!, z.slow); o.eq('rubble damage a second', B.dps!, z.dps); }
          o.eq('rubble slow on the enemy', B.slow!, m.slowBy['zone:rubble']?.pct ?? 0);
          o.ok(m.continuous > 0, 'rubble dealt no damage', '> 0', m.continuous);
        }
        break;
      }
      case 'frost': {
        o.ok(has(m, d) > 0, 'pulse damage', d, 'never seen');
        o.eq('slow', s.slow!, m.slowBy.frost?.pct ?? 0);
        o.eq('slow lasts', s.slowDuration!, m.slowBy.frost?.duration ?? 0, TICK);
        o.eq('chill', s.chillVuln!, m.status.chill.strength);
        if (s.chillVuln! > 0) o.ok(has(m, d * (1 + s.chillVuln!)) > 0, 'chilled enemies take more', d * (1 + s.chillVuln!), 'never seen');
        const every = s.freezeEvery!;
        o.eq('freezing pulses', every > 0 ? Math.floor(m.fires / every) : 0, m.fireV['1'] ?? 0);
        const freeze = Math.max(every > 0 && m.fires >= every ? control(s.freeze!) : 0, A ? (body ? A.bossFreeze! : A.freeze!) : 0);
        if (freeze > 0) o.eq('freeze lasts', freeze, m.status.freeze.duration, 2 * TICK);
        else o.ok(m.status.freeze.n === 0, 'froze without Flash Freeze', 0, m.status.freeze.n);
        if (A) o.ok(m.status.freeze.n >= m.enemies - m.reachedHer, 'Absolute Zero missed somebody', m.enemies, m.status.freeze.n);
        if (B) {
          if (ENEMIES[kind].flying) o.ok(!m.slowBy.permafrost, 'Permafrost is on the path, not in the air', 'no slow', m.slowBy.permafrost?.pct);
          else { o.eq('Permafrost slow', B.slow!, m.slowBy.permafrost?.pct ?? 0); o.ok(m.continuous > 0, 'Permafrost dealt no damage', '> 0', m.continuous); }
        }
        break;
      }
      case 'storm': {
        const fall = B ? B.falloff! : s.falloff!, links = Math.min(s.chains!, m.enemies);
        for (let i = 0; i < links; i++) o.ok(has(m, d * (1 - fall) ** i) > 0, `link ${i + 1} of the chain`, d * (1 - fall) ** i, 'never seen');
        o.eq('longest chain', links, (m.fxMaxV.chain ?? 0) + 1);
        o.ok(Object.keys(m.fireV).join() === String(s.forks), 'chains per cast', s.forks, Object.keys(m.fireV).join());
        if (s.shockChance! > 0) { if (m.status.stun.n > 0) o.eq('shock stun', control(s.shockStun!), m.status.stun.duration, TICK); }
        else o.ok(m.status.stun.n === 0, 'stunned without Static Field', 0, m.status.stun.n);
        if (A) {
          o.eq('Heaven’s Verdict bolts', Math.min(A.targets!, m.enemies), m.fx.verdictBolt ?? 0);
          o.ok(has(m, body ? A.bossDamage! : A.damage!) > 0, 'bolt damage', body ? A.bossDamage! : A.damage!, 'never seen');
          o.ok((m.fxSpan.verdictBolt ?? 0) <= A.duration! * 60, 'Heaven’s Verdict lasts', `<= ${A.duration} s`, (m.fxSpan.verdictBolt ?? 0) / 60);
        }
        if (B) o.ok(has(m, B.zap!) > 0 && (m.fx.zap ?? 0) > 0, 'Living Current zap', B.zap!, 'never seen');
        break;
      }
      case 'sun': {
        o.ok(m.continuous > 0, 'the beam dealt nothing', '> 0', m.continuous);
        const burn = Math.max(s.burnDps!, A ? A.burnDps! : 0, B ? B.burnDps! : 0);
        o.eq('burn a second', burn, m.status.burn.strength);
        // Daybreak's hotter Burn is renewed while the enemy is in range, so one application of it is short.
        o.eq('burn lasts', A ? Math.max(s.burnDuration!, A.burnDuration!) : B ? B.burnDuration! : s.burnDuration!, m.status.burn.duration, TICK);
        if (role) o.ok((m.fx.beamSplit ?? 0) > 0 === s.beams! >= 2, 'second beam', s.beams! >= 2 ? 'a split' : 'no split', m.fx.beamSplit ?? 0);
        // One body stays in the beam long enough to see it at full ramp, burning as well.
        if (body && !A) o.ok(close(m.peak, s.dpsMax! + burn, 0.03), 'beam at full ramp plus Burn, a second', s.dpsMax! + burn, m.peak);
        if (A) {
          o.eq('Supernova strikes everybody once', m.enemies, has(m, A.damage!));
          o.ok((m.fxSpan.supernovaHit ?? 0) <= A.duration! * 60, 'Supernova lasts', `<= ${A.duration} s`, (m.fxSpan.supernovaHit ?? 0) / 60);
        }
        break;
      }
      case 'arcane': {
        const raw = ENEMIES[kind].defence;
        o.ok(has(m, d * T * (B && (raw !== 'none') ? 0 : 1)) > 0 || !!B, 'bolt damage on the first hit', d * T, 'never seen');
        o.eq('Sunder lasts', s.sunder!, m.status.sunder.duration, TICK);
        if (raw === 'armour' && m.hits >= 2) o.ok(has(m, d * (B ? B.amp! : 1)) > 0, 'a Sundered Shieldbearer takes plain damage', d * (B ? B.amp! : 1), 'never seen');
        if (raw === 'ward') {
          o.ok(m.sunderWard === (s.sunderWard! > 0 || !!B), 'Sunder and Wards', s.sunderWard! > 0 || B ? 'Ward removed' : 'Ward kept', m.sunderWard ? 'removed' : 'kept');
          if (s.sunderWard! > 0 && m.hits >= 2) o.ok(has(m, d * (B ? B.amp! : 1)) > 0, 'a Sundered Flyer takes plain damage', d * (B ? B.amp! : 1), 'never seen');
          if (!s.sunderWard && !B) o.ok(has(m, d) === 0, 'a Ward fell before Unravel', d * T, d);
        }
        if (role) o.ok((m.fx.orbHit ?? 0) <= m.fires * (1 + s.pierce!) && (m.fx.orbHit ?? 0) >= m.fires * (s.pierce! > 0 ? 1.5 : 0.9), 'enemies struck per bolt', 1 + s.pierce!, (m.fx.orbHit ?? 0) / Math.max(1, m.fires));
        if (body) o.ok(m.status.hex.n === 0, 'a boss was Hexed', 0, m.status.hex.n);
        else { o.eq('Hex share', s.hexPct!, m.status.hex.strength); if (s.hexPct! > 0) o.eq('Hex lasts', s.hexDuration!, m.status.hex.duration, TICK); }
        if (A) {
          if (body) { o.eq('Unmaking takes a share of a boss', PARADE.spongeHealth * A.bossPct!, m.flat, 1); }
          else if (real && real.powerUses > 0) o.ok((real.fx.unmade ?? 0) >= 1 && (real.fx.unmade ?? 0) <= A.targets!, 'Unmaking dissolves up to its number', `1 to ${A.targets}`, real.fx.unmade ?? 0);
        }
        if (B) { o.eq('Open Eye amplifies', B.amp!, m.status.amplify.strength); o.ok(has(m, d * B.amp!) > 0, 'amplified bolt on a Sundered enemy', d * B.amp!, 'never seen'); }
        break;
      }
      case 'hourglass': {
        o.ok(has(m, d * T) > 0, 'rewind damage', d * T, 'never seen');
        if (!A) o.eq('rewind distance', s.rewind! * (1 - resist), m.status.knockback.strength, 0.03);
        if (role && m.enemies >= 3) o.eq('most enemies in one cast', s.targets!, Math.max(...Object.keys(m.fireV).map(Number)));
        o.eq('Daze slow', s.daze!, m.slowBy.daze?.pct ?? 0);
        if (s.daze! > 0) o.eq('Daze lasts', s.dazeDuration!, m.slowBy.daze?.duration ?? 0, TICK);
        const share = body ? s.entropyBoss! : s.entropy!;
        if (share > 0) o.ok(m.flat >= PARADE.spongeHealth * share * 0.95, 'Entropy takes its share of current health', `>= ${f(PARADE.spongeHealth * share * 0.95)}`, m.flat);
        else o.ok(m.flat === 0, 'health lost outside the damage rules', 0, m.flat);
        if (A) {
          o.eq('Yesterday', 1, m.fx.yesterday ?? 0);
          const most = ENEMIES[kind].speed * (body ? A.bossSeconds! : A.seconds!);
          o.ok(m.status.knockback.strength <= most * 1.02 + s.rewind! * (1 - resist), 'Yesterday sent somebody back further than its seconds', `<= ${f(most)}`, m.status.knockback.strength);
          o.ok(m.status.knockback.strength >= Math.min(most * 0.3, 0.5), 'Yesterday barely moved anybody', `>= ${f(Math.min(most * 0.3, 0.5))}`, m.status.knockback.strength);
        }
        if (B) { o.eq('Slow Hour slow', B.slow!, m.slowBy.slowHour?.pct ?? 0); o.eq('Slow Hour quickens itself', 1 + B.rate!, m.rate); }
        break;
      }
      case 'tide': {
        o.ok(has(m, d) > 0, 'wave damage', d, 'never seen');
        const push = s.push! * (1 - resist);
        // Nobody is pushed back past the gate, so a wave that catches them near it throws them a little less.
        if (!A) o.ok(m.status.knockback.strength <= push + 0.03 && m.status.knockback.strength >= push * 0.9 - 0.03, 'pushback', push, m.status.knockback.strength);
        o.eq('Soaked lasts', Math.max(s.soak!, A ? A.soak! : 0), m.status.soak.duration, TICK);
        o.eq('Undertow slow', s.soakSlow!, m.slowBy.undertow?.pct ?? 0);
        if (s.soakSlow! > 0) o.eq('Undertow lasts', s.soak!, m.slowBy.undertow?.duration ?? 0, TICK);
        o.ok(Math.abs((m.fx.secondWave ?? 0) - (s.waves! >= 2 ? m.fires : 0)) <= 1, 'second wave of each cycle', s.waves! >= 2 ? m.fires : 0, m.fx.secondWave ?? 0);
        if (real) {
          const may = kind !== 'brute' && !body && (s.sweepAll! > 0 || kind === 'runner' || !!B);
          if (!may) o.ok(real.swept === 0, 'swept somebody it must not sweep', 0, real.swept);
        }
        if (A) {
          o.ok(has(m, A.damage!) > 0, 'Tsunami damage', A.damage!, 'never seen');
          const carry = body ? A.carryBoss! : kind === 'brute' ? A.carryBrute! : A.carry!;
          o.ok(m.status.knockback.strength <= carry + push + 0.05, 'Tsunami carried somebody too far', `<= ${f(carry)}`, m.status.knockback.strength);
          if (kind === 'brute' || body) o.ok(m.status.knockback.strength >= carry - 0.05, 'Tsunami carry', carry, m.status.knockback.strength);
          else o.ok(m.status.knockback.strength > s.push! + 0.1, 'Tsunami carried nobody further than a wave does', `> ${f(s.push!)}`, m.status.knockback.strength);
        }
        if (B) o.eq('High Tide slow', B.slow!, m.slowBy.highTide?.pct ?? 0);
        break;
      }
      case 'crane': {
        const dive = (ENEMIES[kind].flying ? d * s.flyerMul! : d) * T;
        o.ok(has(m, dive) + has(m, dive * STATUS.marked) > 0, 'dive damage', dive, 'never seen');
        o.eq('Mark lasts', s.mark!, m.status.mark.duration, TICK);
        o.eq('Bleed a second', s.bleedDps!, m.status.bleed.strength);
        if (s.bleedDps! > 0) o.eq('Bleed lasts', s.bleedDuration!, m.status.bleed.duration, TICK);
        if (A && prev?.[kind] && m.reachedHer === 0) {
          const want = A.dps! * A.duration! * m.enemies * T * (ENEMIES[kind].flying ? A.flyerMul! : 1) * STATUS.marked;
          const got = m.continuous - prev[kind]!.sponge.continuous;
          o.ok(got > want * 0.85 && got < want * 1.1, 'Murmuration damage over its eight seconds', want, got);
        }
        if (B && ENEMIES[kind].flying) o.ok(m.status.mark.seconds > (prev?.[kind]?.sponge.status.mark.seconds ?? 0), 'Paper Wards keep Flyers Marked', 'longer than without', m.status.mark.seconds);
        if (B && prev?.[kind] && m.reachedHer > 0) o.ok(m.continuous > prev[kind]!.sponge.continuous, 'the great cranes hurt nobody who reached Her', '> 0', m.continuous - prev[kind]!.sponge.continuous);
        break;
      }
      case 'bell': {
        if (s.tollEvery! > 0) { o.ok((m.fx.toll ?? 0) >= 1, 'never tolled', '>= 1', 0); o.eq('toll stun', control(s.tollStun!), m.status.stun.duration, TICK); }
        else o.ok((m.fx.toll ?? 0) === 0, 'tolled without Toll', 0, m.fx.toll ?? 0);
        if (A) o.eq('Grand Peal doubles the rate', 2, m.rateMax);
        break;
      }
    }
  }
}

const o0Where = (tower: TowerId, tier: number, power: PowerChoice | null): string => `${tower} ${STATES.find((x) => x.tier === tier && x.power === power)!.label}`;

/** What must differ between two states for an upgrade to count as having done something against a kind. */
function signature(c: Cell): string {
  const m = c.sponge;
  const st = Object.entries(m.status).map(([k, v]) => `${k}:${v.n > 0 ? 1 : 0}:${f(v.strength)}:${f(Math.round(v.duration * 20) / 20)}`).join(',');
  return JSON.stringify([Object.keys(m.hitValues).sort(), f(m.fireGap), st, Object.keys(m.fx).sort(), Object.keys(m.fireV).sort(), m.zones, m.sunderWard, m.slowBy, f(m.rate), c.real?.swept ?? 0]);
}

/** Run every check over a matrix. */
export function checkMatrix(matrix: Matrix): Finding[] {
  const out = new Out('');
  const towers = [...new Set([...matrix.values()].map((c) => c.sponge.setup.tower))];
  const kinds = [...new Set([...matrix.values()].map((c) => c.sponge.setup.kind))];
  for (const tower of towers) {
    const rows = STATES.map((st) => {
      const row: Row = {};
      for (const kind of kinds) { const c = matrix.get(cellKey(tower, st.label, kind)); if (c) row[kind] = c; }
      return row;
    });
    STATES.forEach((st, i) => {
      const row = rows[i]!, before = rows[st.power ? 4 : i - 1] ?? null;
      for (const kind of kinds) {
        const c = row[kind];
        if (!c) continue;
        const o = out.at(cellKey(tower, st.label, kind));
        generic(c.sponge, o);
        if (c.real) generic(c.real, o);
      }
      claims(tower, st.tier, st.power, row, before, out);
      if (!before || tower === 'bell') return;
      // Each step is at least as good as the one below it, and changes something somewhere.
      let changed = false;
      for (const kind of kinds) {
        const c = row[kind], b = before[kind];
        if (!c || !b || !hittable(tower, kind)) continue;
        const now = c.sponge.damage, was = b.sponge.damage;
        const o = out.at(cellKey(tower, st.label, kind));
        const sig = signature(c) !== signature(b);
        if (sig || now > was * 1.06) changed = true;
        if (now < was * 0.97) {
          // Control instead of damage is a fair trade; less of both is not.
          const ctl = (m: Metrics): number => m.status.freeze.seconds + m.status.stun.seconds + m.status.slow.seconds * m.status.slow.strength + m.status.knockback.seconds / 10;
          const what = st.power ? 'a superpower that leaves the tower weaker than no superpower' : 'a tier that deals less than the tier below';
          if (ctl(c.sponge) > ctl(b.sponge) * 1.02) o.odd(`${what} (it holds enemies longer instead)`, `>= ${f(was)}`, now);
          else if (st.power) o.odd(what, `>= ${f(was)}`, now);
          else o.fail(what, `>= ${f(was)}`, now);
        }
        if (c.real && b.real && ROLES.includes(kind) && c.real.kills < b.real.kills)
          o.odd(st.power ? 'fewer kills with the superpower than without' : 'fewer kills than the tier below', b.real.kills, c.real.kills);
      }
      if (!changed) out.at(`${tower} ${st.label}`).fail(st.power ? 'a superpower that changes nothing against any enemy' : 'a tier that changes nothing against any enemy');
    });
  }
  return out.list;
}

// ───────────────────────────── the Bell Tower beside each tower ─────────────────────────────

export interface BellRow { tower: TowerId; label: string; bell: string; base: Metrics; with: Metrics; rate: number; range: number; damage: number }
export const BELL_STATES = STATES.map((b) => ({ ...b, label: `Bell ${b.label}` }));

/** What a Bell at this tier and power should lend: attack rate, range and damage (§7.7 and the data). */
export function bellLends(b: { tier: number; power: PowerChoice | null }): { rate: number; range: number; damage: number; coins: number; toll: boolean } {
  const s = statsAt('bell', b.tier), H = b.power === 'alwaysOn' ? TOWERS.bell.powers.alwaysOn.params : null;
  return { rate: H ? H.rate! : s.rate!, range: s.rangeBonus!, damage: H ? H.damageBonus! : s.damageBonus!, coins: H ? H.coins! : s.coins!, toll: s.tollEvery! > 0 };
}

export function runBell(o: { towers?: TowerId[]; bells?: typeof BELL_STATES; kind?: UnitKind } = {}): BellRow[] {
  const rows: BellRow[] = [];
  const kind = o.kind ?? 'soldier';
  for (const tower of o.towers ?? TOWER_IDS.filter((id) => id !== 'bell'))
    for (const st of STATES) {
      const base = runCell({ tower, tier: st.tier, power: st.power, kind });
      for (const b of o.bells ?? BELL_STATES) {
        const w = runCell({ tower, tier: st.tier, power: st.power, kind, bell: { tier: b.tier, power: b.power } });
        rows.push({ tower, label: st.label, bell: b.label, base, with: w, rate: w.rate / base.rate, range: w.range / base.range, damage: ordinary(base) > 0 ? ordinary(w) / ordinary(base) : 1 });
      }
    }
  return rows;
}

export function checkBell(rows: BellRow[]): Finding[] {
  const out = new Out('');
  for (const r of rows) {
    const b = BELL_STATES.find((x) => x.label === r.bell)!, lend = bellLends(b), w = r.with, base = r.base;
    const o = out.at(`${r.tower} ${r.label} + ${r.bell}`);
    generic(w, o);
    const own = r.tower === 'hourglass' && w.setup.power === 'alwaysOn' ? TOWERS.hourglass.powers.alwaysOn.params.rate! : 0;
    const peal = b.power === 'active';
    // Auras take the strongest, never the sum.
    o.eq('attack rate with the Bell', 1 + Math.max(own, lend.rate), w.rate, 1e-9);
    o.eq('fastest attack rate seen', (1 + Math.max(own, lend.rate)) * (peal ? 2 : 1), w.rateMax, 1e-9);
    o.eq('range with the Bell', 1 + lend.range, r.range, 1e-9);
    if (lend.damage > 0 && Object.keys(base.hitValues).length) {
      const scaled = Object.keys(base.hitValues).some((k) => has(w, Number(k) * (1 + lend.damage)) > 0);
      o.ok(scaled, 'Harmony’s damage bonus on a hit', `a base hit × ${f(1 + lend.damage)}`, 'never seen');
    }
    if (lend.toll) {
      o.ok((w.fx.toll ?? 0) >= 1, 'the Bell never tolled', '>= 1', 0);
      if (Object.keys(base.hitValues).length && (w.fx.toll ?? 0) >= 2)
        o.ok(Object.keys(base.hitValues).some((k) => has(w, Number(k) * 2 * (1 + lend.damage)) > 0 || has(w, Number(k) * 2) > 0), 'a toll made no hit critical', 'a base hit × 2', 'never seen');
    }
    if (lend.toll && !Object.keys(w.hitValues).length && r.tower === 'sun' && r.label === 'T4' && r.bell === 'Bell T4')
      o.odd('Toll’s "next hit is a ×2 critical" has nothing to act on: the Sun Prism’s beam is continuous damage, which criticals skip', 'a doubled hit', 'none (only Supernova’s strike can be doubled)');
    if (w.setup.power === 'active') {
      const cd = 1 + own;
      if (w.cdRate) o.eq('cooldown ticks a tick', cd, w.cdRate, 1e-6);
      if (peal && w.powerUses > 0) o.ok(w.cdPeal > 0 && close(w.cdPeal, 2 * cd, 0.005), 'cooldown during a Grand Peal', 2 * cd, w.cdPeal);
    }
    if (r.damage < 0.9) o.fail('the tower does less beside a Bell than alone', `>= ${f(ordinary(base))}`, ordinary(w));
    else if (r.damage < 0.97) o.odd('the tower did a little less beside a Bell than alone over this parade', `>= ${f(ordinary(base))}`, ordinary(w));
    // Ten or fifteen per cent of rate does not always buy a slow tower one more shot in a single pass; thirty should.
    else if (r.damage < 1.02 && (lend.rate >= 0.3 || peal)) o.odd('a strong Bell beside it made no measurable difference to its damage', `> ${f(ordinary(base))}`, ordinary(w));
  }
  return out.list;
}

/** The rules around the Bell that are not a number on a tower: no stacking, reach, selling, silencing, takings. */
export function checkBellRules(towers: TowerId[] = TOWER_IDS.filter((id) => id !== 'bell')): { findings: Finding[]; lines: string[] } {
  const out = new Out(''), lines: string[] = [];
  const cell = (tower: TowerId, bell: BellSetup | null): Metrics => runCell({ tower, tier: 2, power: null, kind: 'soldier', bell });
  for (const tower of towers) {
    const alone = cell(tower, null);
    for (const b of [{ tier: 1, power: null }, { tier: 3, power: null }, { tier: 4, power: 'alwaysOn' as const }]) {
      const tag = `Bell T${b.tier}${b.power ? '+B' : ''}`, lend = bellLends(b);
      const one = cell(tower, b), two = cell(tower, { ...b, where: 'two' }), far = cell(tower, { ...b, where: 'far' });
      const o = out.at(`${tower} T2 + ${tag}`);
      o.eq('one Bell: rate', 1 + lend.rate, one.rate, 1e-9);
      o.eq('two Bells do not stack: rate', one.rate, two.rate, 1e-9);
      o.eq('two Bells do not stack: range', one.range, two.range, 1e-9);
      const top = (m: Metrics): number => Math.max(0, ...Object.keys(m.hitValues).map(Number));
      if (!lend.toll) o.eq('two Bells do not stack: hardest hit', top(one), top(two), 1e-6);
      o.eq('a Bell out of reach: rate', alone.rate, far.rate, 1e-9);
      o.eq('a Bell out of reach: range', alone.range, far.range, 1e-9);
      // (A distant Bell with Toll still stuns whoever walks past it, so only the others are compared on damage.)
      if (!lend.toll) o.eq('a Bell out of reach: damage', alone.damage, far.damage, 1e-6);
      for (const then of ['sell', 'silence', 'frozen'] as const) {
        const after = cell(tower, { ...b, then });
        o.eq(`after the Bell is ${then === 'sell' ? 'sold' : then === 'silence' ? 'silenced' : 'frozen'}: rate`, alone.rate, after.rate, 1e-9);
        o.eq(`after the Bell is ${then === 'sell' ? 'sold' : then === 'silence' ? 'silenced' : 'frozen'}: range`, alone.range, after.range, 1e-9);
      }
    }
  }
  lines.push(`Two Bells beside a tower lend exactly what one does (rate, range and hardest hit compared on ${towers.length} towers at three Bell states); a Bell out of reach lends nothing; the aura is gone the tick after the Bell is sold, silenced or frozen.`);
  const o = out.at('Bell takings');
  for (const st of STATES) {
    const lend = bellLends(st), paid = bellTakings(st.tier, st.power);
    o.eq(`a wave cleared pays (${st.label})`, lend.coins, paid);
    lines.push(`Bell ${st.label}: ${paid} coins a wave (data: ${lend.coins}).`);
  }
  const four = bellTakings(4, 'alwaysOn', ECONOMY.bellMaxPaying + 1);
  o.eq(`only ${ECONOMY.bellMaxPaying} Bells are paid`, ECONOMY.bellMaxPaying * bellLends({ tier: 4, power: 'alwaysOn' }).coins, four);
  lines.push(`${ECONOMY.bellMaxPaying + 1} Harmony Bells: ${four} coins a wave (at most ${ECONOMY.bellMaxPaying} are paid).`);
  return { findings: out.list, lines };
}

// ───────────────────────────── the words against the numbers ─────────────────────────────

/** Every number a description may quote for this step: the values it sets, the old ones, and the usual ways of saying them. */
function quotable(now: Stats, before: Stats | null, extra: number[] = []): number[] {
  const out = new Set<number>(extra);
  const add = (v: number): void => { for (const x of [v, v * 100, (v - 1) * 100, (1 - v) * 100, 1 - v]) out.add(Math.round(x * 100) / 100); };
  for (const [k, v] of Object.entries(now)) {
    add(v);
    const was = before?.[k];
    if (was !== undefined && was !== 0 && was !== v) for (const x of [v - was, (v / was - 1) * 100, (1 - v / was) * 100, (was / v - 1) * 100]) out.add(Math.round(x * 100) / 100);
  }
  return [...out];
}

/** Numbers in the game's own descriptions that the data cannot account for. */
export function checkText(): Finding[] {
  const out = new Out('');
  const numbers = (text: string): number[] => (text.replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const judge = (where: string, text: string, ok: number[]): void => {
    for (const n of numbers(text)) if (!ok.some((v) => Math.abs(v - n) <= 0.6 + (n >= 20 ? 0.5 : 0) && (Number.isInteger(n) || Math.abs(v - n) < 0.051)) && !ok.some((v) => Math.abs(v - n) < 0.011))
      out.at(where).fail('the description quotes a number the data does not hold', `one of the step's values (${text})`, n);
  };
  for (const id of TOWER_IDS) {
    const def = TOWERS[id];
    for (let i = 0; i < 4; i++) {
      const now = { ...def.upgrades[i]!.set }, before = statsAt(id, i);
      // What a step leaves alone may still be quoted beside what it changes (the Archer's ×2.5, the Catapult's 40%).
      // A toll's critical is the one number here that lives in the rules (Sim.damage doubles a `critNext` hit), not in the data.
      judge(`${id} tier ${i + 1} text`, tr(`tower.${id}.upgrades.${i}.effect`), [...quotable(now, before), ...quotable(statsAt(id, i + 1), null), ...(id === 'bell' ? [2] : [])]);
    }
    for (const which of ['active', 'alwaysOn'] as const) {
      const P = def.powers[which];
      const extra = id === 'crane' && which === 'alwaysOn' ? [P.params.cranesFirst! * P.params.dpsPerCrane!] : [];
      judge(`${id} ${which} text`, tr(`tower.${id}.${which}.effect`), quotable(P.params, null, [P.cooldown, ...extra, 100]));
    }
  }
  return out.list;
}

export { KINDS, SECONDS, STATES, TOWER_IDS };
