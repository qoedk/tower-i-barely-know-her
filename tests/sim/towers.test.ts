import { describe, expect, test } from 'vitest';
import { ECONOMY } from '../../src/data/economy';
import { TOWER_LIST } from '../../src/data/towers';
import type { PowerChoice, TowerId, UnitKind } from '../../src/data/types';
import { t as tr } from '../../src/i18n/en';
import { Sim } from '../../src/sim/sim';
import { greatCranes } from '../../src/sim/towers/crane';
import type { Enemy, SimEvent } from '../../src/sim/types';
import { benchSandbox as sandbox } from './bench';
import { build, run, spawn } from './helpers';

// These scenarios are played on the bench map (./bench.ts), not on a real island, so that reworking a world
// never moves them: the road runs east along z = 12 (dist d is at x = 1 + d), then north, then west along
// z = 8 (x = 39 - d for d in 21..35), north again and east along z = 3, round a stair and on to Her at dist 56.
const SPOT = { x: 10, z: 11 }; // 1×1 towers stand here, one tile from dist 9
const WIDE = { x: 10, z: 9 }; // 2×2 towers: centre (10.5, 9.5), 1.5 from the z = 8 stretch
const FAR = 45; // (9, 3): out of everything's reach from either spot

/** A target that soaks up damage. It stands still unless asked to walk. */
function dummy(sim: Sim, kind: UnitKind, dist: number, o: { hp?: number; moving?: boolean } = {}): Enemy {
  const e = spawn(sim, kind, dist);
  e.hp = e.maxHp = o.hp ?? 1e6;
  if (!o.moving) e.baseSpeed = 0;
  return e;
}
const lost = (e: Enemy): number => e.maxHp - e.hp;
const hitsOn = (ev: SimEvent[], e: Enemy): number[] => ev.filter((x) => x.type === 'hit' && x.id === e.id).map((x) => x.v);
const count = (ev: SimEvent[], type: string, s: string): number => ev.filter((x) => x.type === type && x.s === s).length;

/** Distance along the air route that passes closest to a point. */
function airNear(sim: Sim, x: number, z: number): number {
  const ri = sim.map.routeIndex(undefined, true), p = { x: 0, y: 0, z: 0 };
  let best = 0, bd = Infinity;
  for (let d = 0; d < sim.map.routes[ri]!.length; d += 0.1) {
    sim.map.posAt(ri, d, p);
    const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (dd < bd) { bd = dd; best = d; }
  }
  return best;
}

/** Does a tower at SPOT (or WIDE) at this tier damage a still target at `dist` within three seconds? */
function reaches(id: TowerId, tier: number, dist: number, at = SPOT): boolean {
  const sim = sandbox();
  build(sim, id, at.x, at.z, tier);
  const e = dummy(sim, 'soldier', dist);
  run(sim, 3);
  return lost(e) > 0;
}

/** Run the same scenario with and without a power. */
function pair<T>(choice: PowerChoice, scenario: (power: PowerChoice | undefined) => T): { with: T; without: T } {
  return { with: scenario(choice), without: scenario(undefined) };
}

describe('data and strings', () => {
  test('ten towers in tower-bar order', () => {
    expect(TOWER_LIST.map((t) => t.id)).toEqual(['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane']);
  });
  test.each(TOWER_LIST.map((t) => t.id))('%s has every string and the codex joke', (id) => {
    const keys = ['name', 'nickname', 'blurb', 'codex', 'active.name', 'active.effect', 'alwaysOn.name', 'alwaysOn.effect'];
    for (let i = 0; i < 4; i++) keys.push(`upgrades.${i}.name`, `upgrades.${i}.effect`);
    for (const k of keys) expect(tr(`tower.${id}.${k}`), k).not.toBe(`tower.${id}.${k}`);
    expect(tr(`tower.${id}.codex`)).toBe(`${tr(`tower.${id}.nickname`)}? I barely know her.`);
  });
});

describe('Archer (§7.1)', () => {
  const volley = (tier: number, kind: UnitKind = 'soldier', seconds = 3) => {
    const sim = sandbox();
    build(sim, 'archer', SPOT.x, SPOT.z, tier);
    const e = dummy(sim, kind, 9);
    run(sim, seconds);
    return { ev: sim.drainEvents(), e };
  };
  test('built: 10 damage every 0.6 s', () => {
    const { ev, e } = volley(0);
    expect(new Set(hitsOn(ev, e))).toEqual(new Set([10]));
    expect(count(ev, 'fire', 'archer')).toBe(5);
  });
  test('tier 1 Fletching: +25% damage', () => {
    const { ev, e } = volley(1);
    expect(hitsOn(ev, e)[0]).toBeCloseTo(12.5);
  });
  test('tier 2 Twin Nock: a second arrow at 60%', () => {
    const { ev, e } = volley(2);
    expect(hitsOn(ev, e).some((v) => Math.abs(v - 7.5) < 1e-6)).toBe(true);
    expect(volley(1).ev.filter((x) => x.type === 'hit').length * 2).toBe(ev.filter((x) => x.type === 'hit').length);
  });
  test('tier 3 Eagle Eye: longer reach and ×2.5 critical shots', () => {
    expect(reaches('archer', 2, 13.08)).toBe(false);
    expect(reaches('archer', 3, 13.08)).toBe(true);
    const { ev, e } = volley(3, 'soldier', 30);
    expect(hitsOn(ev, e).some((v) => Math.abs(v - 31.25) < 1e-6)).toBe(true);
  });
  test('tier 4 Bodkin Points: +30% damage, half of Armour ignored', () => {
    const { ev, e } = volley(4, 'shieldbearer');
    expect(Math.min(...hitsOn(ev, e).filter((v) => v > 10))).toBeCloseTo(16.25 * 0.75);
  });
  test('ACTIVE Arrowstorm rains 40 arrows of 60 on the chosen circle', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'archer', SPOT.x, SPOT.z, 4, power);
      const e = dummy(sim, 'soldier', FAR);
      sim.apply({ type: 'UsePower', id: t.id, x: e.x, z: e.z });
      run(sim, 7);
      return lost(e);
    });
    expect(r.without).toBe(0);
    expect(r.with).toBeCloseTo(40 * 60);
  });
  test('ALWAYS ON Ricochet bounces every arrow to two more enemies', () => {
    const r = pair('alwaysOn', (power) => {
      const sim = sandbox();
      build(sim, 'archer', SPOT.x, SPOT.z, 4, power);
      const es = [8.5, 9, 9.5].map((d) => dummy(sim, 'soldier', d));
      run(sim, 5);
      return es.map(lost);
    });
    expect(r.without.filter((v) => v > 0).length).toBeLessThan(3);
    expect(r.with.every((v) => v > 0)).toBe(true);
    expect(r.with.reduce((a, b) => a + b)).toBeGreaterThan(r.without.reduce((a, b) => a + b) * 1.8);
  });
});

describe('Catapult (§7.2)', () => {
  const lob = (tier: number, power?: PowerChoice, seconds = 3) => {
    const sim = sandbox();
    build(sim, 'catapult', WIDE.x, WIDE.z, tier, power);
    const e = dummy(sim, 'soldier', 26);
    run(sim, seconds);
    return { sim, ev: sim.drainEvents(), e };
  };
  test('built: 45 splash damage, ground only', () => {
    const { ev, e } = lob(0);
    expect(hitsOn(ev, e)[0]).toBeCloseTo(45);
    const sim = sandbox();
    build(sim, 'catapult', WIDE.x, WIDE.z);
    const flyer = dummy(sim, 'flyer', airNear(sim, 12, 8));
    run(sim, 6);
    expect(Math.hypot(flyer.x - 10.5, flyer.z - 9.5)).toBeLessThan(5);
    expect(lost(flyer)).toBe(0);
  });
  test('tier 1 Counterweight: +30% damage', () => {
    const { ev, e } = lob(1);
    expect(hitsOn(ev, e)[0]).toBeCloseTo(58.5);
  });
  test('tier 2 Scatter Shot: three fragments per impact', () => {
    expect(count(lob(1).ev, 'fx', 'fragment')).toBe(0);
    const { ev } = lob(2);
    expect(count(ev, 'fx', 'fragment')).toBe(3 * count(ev, 'fx', 'stoneImpact'));
  });
  test('tier 3 Long Arm: longer reach and a faster arm', () => {
    expect(reaches('catapult', 2, 22.7, WIDE)).toBe(false);
    expect(reaches('catapult', 3, 22.7, WIDE)).toBe(true);
    expect(count(lob(3, undefined, 13).ev, 'fire', 'catapult')).toBeGreaterThan(count(lob(2, undefined, 13).ev, 'fire', 'catapult'));
  });
  test('tier 4 Quake Stones: impacts stun', () => {
    const quiet = lob(3, undefined, 1), quake = lob(4, undefined, 1);
    expect(quiet.e.stunUntil).toBe(0);
    expect(quake.e.stunUntil).toBeGreaterThan(0);
  });
  test('ACTIVE Mountainfall rolls a boulder back along the road', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'catapult', WIDE.x, WIDE.z, 4, power);
      const e = dummy(sim, 'soldier', 2);
      sim.apply({ type: 'UsePower', id: t.id, x: 5, z: 12 });
      run(sim, 3);
      return lost(e);
    });
    expect(r.without).toBe(0);
    expect(r.with).toBeCloseTo(300);
  });
  test('ALWAYS ON Rubble Fields leaves slowing, grinding rubble', () => {
    const r = pair('alwaysOn', (power) => {
      const { sim, e } = lob(4, power, 6);
      return { rubble: sim.zones.some((z) => z.kind === 'rubble'), slowed: e.slows.some((s) => s.src === 'zone:rubble'), lost: lost(e) };
    });
    expect(r.without).toMatchObject({ rubble: false, slowed: false });
    expect(r.with).toMatchObject({ rubble: true, slowed: true });
    expect(r.with.lost).toBeGreaterThan(r.without.lost);
  });
});

describe('Frost Obelisk (§7.3)', () => {
  const pulse = (tier: number, seconds = 1) => {
    const sim = sandbox();
    build(sim, 'frost', SPOT.x, SPOT.z, tier);
    const e = dummy(sim, 'soldier', 9);
    e.baseSpeed = 1;
    run(sim, seconds);
    return { sim, ev: sim.drainEvents(), e };
  };
  test('built: 6 damage and a 30% slow', () => {
    const { sim, ev, e } = pulse(0);
    expect(hitsOn(ev, e)).toEqual([6]);
    expect(sim.speedOf(e)).toBeCloseTo(0.7);
  });
  test('tier 1 Rime: 40% slow', () => {
    const { sim, e } = pulse(1);
    expect(sim.speedOf(e)).toBeCloseTo(0.6);
  });
  test('tier 2 Deep Chill: 14 damage, chilled enemies take +10%', () => {
    const { sim, ev, e } = pulse(2);
    expect(hitsOn(ev, e)).toEqual([14]);
    expect(sim.damage(e, 100, 'physical', undefined, null)).toBeCloseTo(110);
  });
  test('tier 3 Glacier: wider and longer', () => {
    expect(reaches('frost', 2, 12.35)).toBe(false);
    expect(reaches('frost', 3, 12.35)).toBe(true);
    const a = pulse(2, 0.1), b = pulse(3, 0.1);
    expect(b.e.slows[0]!.until - a.e.slows[0]!.until).toBe(60);
  });
  test('tier 4 Flash Freeze: every fourth pulse freezes', () => {
    expect(count(pulse(3, 6).ev, 'status', 'frozen')).toBe(0);
    expect(count(pulse(4, 6).ev, 'status', 'frozen')).toBe(1);
  });
  test('ACTIVE Absolute Zero stops the whole map', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'frost', SPOT.x, SPOT.z, 4, power);
      const e = dummy(sim, 'soldier', 40, { moving: true });
      sim.apply({ type: 'UsePower', id: t.id });
      run(sim, 4);
      return e.dist - 40;
    });
    expect(r.with).toBe(0);
    expect(r.without).toBeGreaterThan(5);
  });
  test('ALWAYS ON Permafrost ices the road for good', () => {
    const r = pair('alwaysOn', (power) => {
      const sim = sandbox();
      build(sim, 'frost', SPOT.x, SPOT.z, 4, power);
      const e = dummy(sim, 'soldier', 9);
      e.baseSpeed = 1;
      sim.step();
      const speed = sim.speedOf(e);
      run(sim, 1.4);
      return { speed, lost: lost(e) };
    });
    expect(r.without.speed).toBeCloseTo(0.6);
    expect(r.with.speed).toBeCloseTo(0.6 * 0.45);
    expect(r.with.lost).toBeGreaterThan(r.without.lost);
  });
});

describe('Storm Spire (§7.4)', () => {
  const cast = (tier: number, n: number, power?: PowerChoice, seconds = 0.1) => {
    const sim = sandbox();
    build(sim, 'storm', SPOT.x, SPOT.z, tier, power);
    const es = Array.from({ length: n }, (_, i) => dummy(sim, 'soldier', 10 - i));
    run(sim, seconds);
    return { sim, ev: sim.drainEvents(), es };
  };
  test('built: 28 damage, three targets, a quarter lost per jump', () => {
    const { ev, es } = cast(0, 4);
    expect(es.map(lost)).toEqual([28, 21, 15.75, 0]);
    const jumps = ev.filter((x) => x.type === 'fx' && x.s === 'chain');
    expect(jumps.map((x) => x.v)).toEqual([0, 1, 2]);
    expect([jumps[1]!.x, jumps[1]!.z, jumps[1]!.x2, jumps[1]!.z2]).toEqual([es[0]!.x, es[0]!.z, es[1]!.x, es[1]!.z]);
  });
  test('tier 1 Conductor: five targets', () => {
    expect(cast(1, 6).es.filter((e) => lost(e) > 0).length).toBe(5);
  });
  test('tier 2 Overcharge: +35% damage', () => {
    expect(lost(cast(2, 1).es[0]!)).toBeCloseTo(37.8);
  });
  test('tier 3 Static Field: reach and a chance to stun', () => {
    expect(reaches('storm', 2, 13.39)).toBe(false);
    expect(reaches('storm', 3, 13.39)).toBe(true);
    expect(cast(2, 5, undefined, 20).es.some((e) => e.stunUntil > 0)).toBe(false);
    expect(cast(3, 5, undefined, 20).es.some((e) => e.stunUntil > 0)).toBe(true);
  });
  test('tier 4 Forked: two chains per cast', () => {
    const { ev, es } = cast(4, 2);
    expect(ev.filter((x) => x.type === 'fx' && x.s === 'chain' && x.v === 0).length).toBe(2);
    expect(lost(es[0]!)).toBeCloseTo(37.8 * 1.75);
    expect(lost(es[1]!)).toBeCloseTo(37.8 * 1.75);
  });
  test("ACTIVE Heaven's Verdict strikes the strongest on the map", () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'storm', SPOT.x, SPOT.z, 4, power);
      const es = Array.from({ length: 13 }, (_, i) => dummy(sim, 'soldier', FAR + i * 0.2, { hp: 5000 + i }));
      const boss = dummy(sim, 'miniBoss', FAR + 4);
      sim.apply({ type: 'UsePower', id: t.id });
      run(sim, 3.5);
      return { soldiers: es.map(lost), boss: lost(boss) };
    });
    expect(r.without.soldiers.every((v) => v === 0)).toBe(true);
    // Twelve bolts: the boss and the eleven strongest soldiers, the two weakest spared.
    expect(r.with.boss).toBeCloseTo(1200);
    expect(r.with.soldiers).toEqual([0, 0, ...Array.from({ length: 11 }, () => 400)]);
  });
  test('ALWAYS ON Living Current zaps all comers and stops chains weakening', () => {
    const r = pair('alwaysOn', (power) => cast(4, 3, power, 3.9).es.map(lost));
    // Without: three casts of two chains. With: the same chains at full strength plus two zaps of 25 each.
    expect(r.without[2]).toBeCloseTo(3 * 37.8 * (0.5625 + 0.75));
    expect(r.with[2]).toBeCloseTo(3 * 37.8 * 2 + 50);
  });
});

describe('Sun Prism (§7.5)', () => {
  const beam = (tier: number, power?: PowerChoice) => {
    const sim = sandbox();
    const t = build(sim, 'sun', SPOT.x, SPOT.z, tier, power);
    return { sim, t, a: dummy(sim, 'soldier', 10), b: dummy(sim, 'soldier', 9) };
  };
  /** Damage taken during one second starting `from` seconds in. */
  const during = (tier: number, from: number) => {
    const { sim, a } = beam(tier);
    run(sim, from);
    const before = lost(a);
    run(sim, 1);
    return lost(a) - before;
  };
  test('built: ramps from 20 to 80 a second over 3 s and burns for 5', () => {
    expect(during(0, 0)).toBeGreaterThan(20);
    expect(during(0, 0)).toBeLessThan(45);
    expect(during(0, 4)).toBeCloseTo(85, 0);
    const { sim, a, b } = beam(0);
    run(sim, 2);
    expect(a.burnDps).toBe(5);
    expect(lost(b)).toBe(0);
  });
  test('tier 1 Polished Facets: ramps 30% faster', () => {
    expect(during(1, 1)).toBeGreaterThan(during(0, 1) * 1.15);
    expect(during(1, 4)).toBeCloseTo(85, 0);
  });
  test('tier 2 Refraction: a second beam at half strength', () => {
    const { sim, a, b } = beam(2);
    run(sim, 6);
    expect(lost(b) / lost(a)).toBeGreaterThan(0.48);
    expect(lost(b) / lost(a)).toBeLessThan(0.56);
  });
  test('tier 3 Kindle: Burn of 15 that jumps when its target dies', () => {
    const jump = (tier: number) => {
      const sim = sandbox();
      build(sim, 'sun', SPOT.x, SPOT.z, tier);
      // The neighbour stands within two tiles of the victim but beyond the beam, so only a jump can light it.
      const weak = dummy(sim, 'soldier', 12.5, { hp: 30 });
      const next = dummy(sim, 'soldier', 14.4);
      run(sim, 0.2);
      const dps = weak.burnDps;
      run(sim, 3);
      return { dps, dead: weak.dead, spread: next.burnUntil > 0 };
    };
    expect(jump(1)).toEqual({ dps: 5, dead: true, spread: false });
    expect(jump(3)).toEqual({ dps: 15, dead: true, spread: true });
  });
  test('tier 4 Solar Lens: ramps to 180 and reaches further', () => {
    expect(during(4, 4)).toBeCloseTo(195, 0);
    expect(reaches('sun', 3, 13.8)).toBe(false);
    expect(reaches('sun', 4, 13.8)).toBe(true);
  });
  test('ACTIVE Supernova sweeps the whole road from Her to the entrance', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'sun', SPOT.x, SPOT.z, 4, power);
      const es = [50, FAR, 47].map((d) => dummy(sim, 'soldier', d));
      sim.apply({ type: 'UsePower', id: t.id });
      run(sim, 0.7);
      const early = es.map((e) => lost(e) >= 500);
      run(sim, 5.5);
      return { early, total: es.map(lost), burn: es[1]!.burnDps };
    });
    expect(r.without.total).toEqual([0, 0, 0]);
    expect(r.with.early).toEqual([true, false, false]);
    expect(r.with.total.every((v) => v >= 500)).toBe(true);
    expect(r.with.burn).toBe(40);
  });
  test('ALWAYS ON Daybreak keeps the ramp across targets and burns everything in range', () => {
    const r = pair('alwaysOn', (power) => {
      const { sim, t, a, b } = beam(4, power);
      const bystander = dummy(sim, 'soldier', 8);
      run(sim, 4);
      const burn = bystander.burnDps;
      sim.kill(a, null);
      const before = lost(b);
      run(sim, 1);
      return { burn, ramp: t.s.ramp!, next: lost(b) - before };
    });
    expect(r.without.burn).toBe(0);
    expect(r.with.burn).toBe(25);
    expect(r.with.ramp).toBe(1);
    expect(r.with.next).toBeGreaterThan(r.without.next * 1.5);
  });
});

describe('Arcane Shrine (§7.6)', () => {
  const bolt = (tier: number, kind: UnitKind, seconds: number, power?: PowerChoice) => {
    const sim = sandbox();
    build(sim, 'arcane', SPOT.x, SPOT.z, tier, power);
    const e = dummy(sim, kind, kind === 'flyer' ? airNear(sim, SPOT.x, SPOT.z) : 9);
    run(sim, seconds);
    return { sim, ev: sim.drainEvents(), e };
  };
  test('built: 60 Arcane damage that Sunders Armour for 4 s', () => {
    const { sim, ev, e } = bolt(0, 'shieldbearer', 2.5);
    expect(hitsOn(ev, e)).toEqual([90, 60]);
    expect(sim.defenceOf(e)).toBe('none');
    run(sim, 0.1);
    const ward = bolt(0, 'flyer', 1);
    expect(ward.sim.defenceOf(ward.e)).toBe('ward');
  });
  test('tier 1 Glyphs: +25% damage', () => {
    const { ev, e } = bolt(1, 'soldier', 1);
    expect(hitsOn(ev, e)).toEqual([75]);
  });
  test('tier 2 Unravel: Sunder lasts 8 s and strips Ward', () => {
    const { sim, e } = bolt(2, 'flyer', 1);
    expect(sim.defenceOf(e)).toBe('none');
    expect(e.sunderUntil - sim.tick).toBeGreaterThan(7 * 60);
    const short = bolt(1, 'shieldbearer', 1);
    expect(short.e.sunderUntil - short.sim.tick).toBeLessThan(4 * 60);
  });
  test('tier 3 Seeker Orbs: one bolt passes through two more enemies', () => {
    const through = (tier: number) => {
      const sim = sandbox();
      build(sim, 'arcane', SPOT.x, SPOT.z, tier);
      const es = [10, 9, 8, 7].map((d) => dummy(sim, 'soldier', d));
      run(sim, 1.5);
      return es.map(lost);
    };
    expect(through(2)).toEqual([75, 0, 0, 0]);
    expect(through(3)).toEqual([75, 75, 75, 0]);
  });
  test('tier 4 Hex: the struck burst on death for 20% of their maximum health', () => {
    const burst = (tier: number) => {
      const sim = sandbox();
      build(sim, 'arcane', SPOT.x, SPOT.z, tier);
      // Both tiers pierce, so the bystander takes one bolt either way; only the burst differs.
      const victim = dummy(sim, 'soldier', 10, { hp: 50 }), beside = dummy(sim, 'soldier', 9.5);
      run(sim, 1.5);
      return { dead: victim.dead, lost: lost(beside), fx: count(sim.drainEvents(), 'fx', 'hexBurst') };
    };
    expect(burst(3)).toEqual({ dead: true, lost: 75, fx: 0 });
    expect(burst(4)).toEqual({ dead: true, lost: 75 + 10, fx: 1 });
  });
  test('ACTIVE Unmaking dissolves the six strongest; a boss loses 12%', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'arcane', SPOT.x, SPOT.z, 4, power);
      const es = Array.from({ length: 7 }, (_, i) => dummy(sim, 'soldier', 7.5 + i * 0.5, { hp: 100 * (i + 1) }));
      const boss = dummy(sim, 'boss', 9);
      const ok = sim.apply({ type: 'UsePower', id: t.id });
      return { ok, dead: es.map((e) => e.dead), boss: lost(boss) / boss.maxHp };
    });
    expect(r.without).toEqual({ ok: false, dead: Array.from({ length: 7 }, () => false), boss: 0 });
    expect(r.with.dead).toEqual([false, true, true, true, true, true, true]);
    expect(r.with.boss).toBeCloseTo(0.12);
  });
  test('ALWAYS ON Open Eye: everything in range is Sundered and takes +15%', () => {
    const r = pair('alwaysOn', (power) => {
      const { sim, e } = bolt(4, 'shieldbearer', 2 / 60, power);
      const f = dummy(sim, 'flyer', airNear(sim, SPOT.x, SPOT.z));
      sim.step();
      return { armour: sim.defenceOf(e), ward: sim.defenceOf(f), taken: sim.damage(e, 100, 'elemental', undefined, null) };
    });
    expect(r.without).toEqual({ armour: 'armour', ward: 'ward', taken: 100 });
    expect(r.with.armour).toBe('none');
    expect(r.with.ward).toBe('none');
    expect(r.with.taken).toBeCloseTo(115);
  });
});

describe('Bell Tower (§7.7)', () => {
  /** A bell at SPOT and an idle Archer `gap` tiles east of it; one far enemy keeps the wave running. */
  const ring = (tier: number, gap: number, power?: PowerChoice) => {
    const sim = sandbox();
    build(sim, 'bell', SPOT.x, SPOT.z, tier, power);
    const archer = build(sim, 'archer', SPOT.x + gap, SPOT.z);
    dummy(sim, 'soldier', FAR);
    sim.step();
    return { sim, archer };
  };
  /** Coins paid when a wave is cleared, beyond what the same wave pays with no bells. */
  const tithe = (bells: [number, PowerChoice?][]) => {
    const paid = (list: [number, PowerChoice?][]) => {
      const sim = sandbox();
      list.forEach(([tier, power], i) => build(sim, 'bell', 3 + i * 2, 11, tier, power));
      const e = spawn(sim, 'soldier', FAR);
      const before = sim.coins;
      sim.kill(e, null);
      sim.step();
      return sim.coins - before;
    };
    return paid(bells) - paid([]);
  };
  test('built: +10% attack speed within 2.5 and 10 coins a wave; deals no damage', () => {
    expect(ring(0, 2).archer.auraRate).toBeCloseTo(0.1);
    expect(ring(0, 3).archer.auraRate).toBe(0);
    expect(tithe([[0]])).toBe(10);
    expect(reaches('bell', 4, 9)).toBe(false);
  });
  test('tier 1 Bronze Voice: +15% attack speed', () => {
    expect(ring(1, 2).archer.auraRate).toBeCloseTo(0.15);
  });
  test('tier 2 Tithe: 20 coins a wave', () => {
    expect(tithe([[2]])).toBe(20);
  });
  test('tier 3 Resonance: wider aura that also adds 10% range', () => {
    expect(ring(2, 3).archer.auraRange).toBe(0);
    const { sim, archer } = ring(3, 3);
    expect(archer.auraRange).toBeCloseTo(0.1);
    expect(sim.towerRange(archer)).toBeCloseTo(3.5 * 1.1);
  });
  test('tier 4 Toll: stuns enemies in the aura and primes a critical on each tower in it', () => {
    const toll = (tier: number) => {
      const sim = sandbox();
      build(sim, 'bell', SPOT.x, SPOT.z, tier);
      const archer = build(sim, 'archer', 8, 13);
      const e = dummy(sim, 'soldier', 11.5);
      sim.step();
      const first = { stun: e.stunUntil - sim.tick, crit: archer.critNext, tolls: count(sim.drainEvents(), 'fx', 'toll') };
      run(sim, 12.1);
      return { ...first, later: count(sim.drainEvents(), 'fx', 'toll') };
    };
    expect(toll(3)).toEqual({ stun: -1, crit: false, tolls: 0, later: 0 });
    expect(toll(4)).toEqual({ stun: 36, crit: true, tolls: 1, later: 1 });
  });
  test('auras do not stack and at most three bells pay, the best three', () => {
    const sim = sandbox();
    build(sim, 'bell', SPOT.x, SPOT.z, 1);
    build(sim, 'bell', SPOT.x + 2, SPOT.z, 0);
    const archer = build(sim, 'archer', SPOT.x + 1, SPOT.z);
    dummy(sim, 'soldier', FAR);
    sim.step();
    expect(archer.auraRate).toBeCloseTo(0.15);
    expect(ECONOMY.bellMaxPaying).toBe(3);
    expect(tithe([[0], [0], [0], [0]])).toBe(30);
    expect(tithe([[0], [2], [0], [4, 'alwaysOn'], [2]])).toBe(80);
  });
  test('ACTIVE Grand Peal doubles every attack and every cooldown for 8 s', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'bell', 3, 11, 4, power);
      build(sim, 'archer', SPOT.x, SPOT.z);
      const frost = build(sim, 'frost', 16, 13, 4, 'active');
      dummy(sim, 'soldier', 9);
      sim.apply({ type: 'UsePower', id: frost.id });
      sim.apply({ type: 'UsePower', id: t.id });
      const cd = frost.powerCd;
      run(sim, 6);
      return { shots: count(sim.drainEvents(), 'fire', 'archer'), recharged: cd - frost.powerCd };
    });
    expect(r.without).toEqual({ shots: 10, recharged: 360 });
    expect(r.with).toEqual({ shots: 20, recharged: 720 });
  });
  test('ALWAYS ON Harmony: +30% speed, +15% damage, 40 coins a wave', () => {
    const r = pair('alwaysOn', (power) => {
      const { archer } = ring(4, 2, power);
      const sim = sandbox();
      build(sim, 'bell', SPOT.x + 2, SPOT.z, 4, power);
      const shooter = build(sim, 'archer', SPOT.x, SPOT.z);
      dummy(sim, 'soldier', 9);
      run(sim, 10);
      return { rate: archer.auraRate, damage: archer.auraDamage, coins: tithe([[4, power]]), dealt: shooter.dealt };
    });
    expect(r.without).toMatchObject({ rate: 0.15, damage: 0, coins: 20 });
    expect(r.with).toMatchObject({ rate: 0.3, damage: 0.15, coins: 40 });
    expect(r.with.dealt).toBeGreaterThan(r.without.dealt * 1.2);
  });
});

describe('Tide Engine (§7.8)', () => {
  const wash = (tier: number, seconds = 1 / 60, power?: PowerChoice) => {
    const sim = sandbox();
    const t = build(sim, 'tide', WIDE.x, WIDE.z, tier, power);
    const e = dummy(sim, 'soldier', 28);
    run(sim, seconds);
    return { sim, t, ev: sim.drainEvents(), e };
  };
  /** Is a still enemy at this health fraction swept by the first wave? */
  const swept = (tier: number, kind: UnitKind, health: number) => {
    const sim = sandbox();
    build(sim, 'tide', WIDE.x, WIDE.z, tier);
    const e = dummy(sim, kind, 28);
    dummy(sim, 'soldier', FAR);
    e.hp = e.maxHp * health;
    sim.step();
    return count(sim.drainEvents(), 'fx', 'swept') === 1;
  };
  test('built: 25 damage, pushed back 2, Soaked 4 s; weak Runners are swept away; ground only', () => {
    const { sim, e } = wash(0);
    expect(lost(e)).toBe(25);
    expect(e.dist).toBe(26);
    expect(e.soakedUntil - sim.tick).toBe(240);
    expect(sim.speedOf(dummy(sim, 'soldier', 28, { moving: true }))).toBeGreaterThan(0);
    expect(swept(0, 'runner', 0.29)).toBe(true);
    expect(swept(0, 'runner', 0.5)).toBe(false);
    expect(swept(0, 'soldier', 0.29)).toBe(false);
    const air = sandbox();
    build(air, 'tide', WIDE.x, WIDE.z);
    const f = dummy(air, 'flyer', airNear(air, 10.5, 9.5));
    run(air, 7);
    expect(lost(f)).toBe(0);
  });
  test('tier 1 Sluice Gates: every 5 s, pushed 2.5', () => {
    expect(wash(1).e.dist).toBe(25.5);
    expect(count(wash(0, 5.5).ev, 'fire', 'tide')).toBe(1);
    expect(count(wash(1, 5.5).ev, 'fire', 'tide')).toBe(2);
  });
  test('tier 2 Undertow: Soaked for 7 s with a 20% slow', () => {
    const { sim, e } = wash(2);
    expect(e.soakedUntil - sim.tick).toBe(420);
    expect(e.slows.find((s) => s.src === 'undertow')?.pct).toBe(0.2);
    expect(wash(1).e.slows.length).toBe(0);
  });
  test('tier 3 Breaker: 60 damage; sweeps anything under 35% but Brutes and bosses', () => {
    expect(lost(wash(3).e)).toBe(60);
    expect(swept(3, 'soldier', 0.34)).toBe(true);
    expect(swept(3, 'soldier', 0.4)).toBe(false);
    expect(swept(3, 'brute', 0.1)).toBe(false);
    expect(swept(3, 'miniBoss', 0.1)).toBe(false);
  });
  test('tier 4 Twin Channels: two waves a cycle, pushed 3 each', () => {
    expect(count(wash(3, 1).ev, 'fire', 'tide')).toBe(1);
    const { ev, e } = wash(4, 1);
    expect(ev.filter((x) => x.type === 'fire' && x.s === 'tide').map((x) => x.v)).toEqual([0, 1]);
    expect(e.dist).toBe(22);
    expect(lost(e)).toBe(120);
  });
  test('ACTIVE Tsunami carries the ground army back', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'tide', WIDE.x, WIDE.z, 4, power);
      const es = (['soldier', 'brute', 'boss', 'flyer'] as const).map((k) => dummy(sim, k, 45));
      const ok = sim.apply({ type: 'UsePower', id: t.id });
      return { ok, dist: es.map((e) => e.dist), lost: es.map(lost), soaked: es.map((e) => e.soakedUntil > 0) };
    });
    expect(r.without).toEqual({ ok: false, dist: [45, 45, 45, 45], lost: [0, 0, 0, 0], soaked: [false, false, false, false] });
    expect(r.with).toEqual({ ok: true, dist: [37, 42, 43.5, 45], lost: [250, 250, 250, 0], soaked: [true, true, true, false] });
  });
  test('ALWAYS ON High Tide floods the road: slowed, Soaked, and the weak swept after 4 s', () => {
    const r = pair('alwaysOn', (power) => {
      const sim = sandbox();
      build(sim, 'tide', WIDE.x, WIDE.z, 4, power);
      const walker = dummy(sim, 'soldier', 29, { moving: true });
      const weak = dummy(sim, 'soldier', 28), brute = dummy(sim, 'brute', 28);
      // Held in place so the waves cannot push them out of the flood.
      weak.resist = brute.resist = walker.resist = 1;
      weak.hp = weak.maxHp * 0.45;
      brute.hp = brute.maxHp * 0.45;
      run(sim, 1.5);
      const flooded = walker.slows.some((s) => s.src === 'highTide');
      run(sim, 3);
      return { flooded, weak: weak.dead, brute: brute.dead };
    });
    expect(r.without).toEqual({ flooded: false, weak: false, brute: false });
    expect(r.with).toEqual({ flooded: true, weak: true, brute: false });
  });
});

describe('Hourglass (§7.9)', () => {
  const turn = (tier: number, seconds = 0.1, power?: PowerChoice) => {
    const sim = sandbox();
    build(sim, 'hourglass', SPOT.x, SPOT.z, tier, power);
    const es = [9.5, 9, 8.5].map((d) => dummy(sim, 'soldier', d));
    run(sim, seconds);
    return { sim, ev: sim.drainEvents(), es };
  };
  test('built: the leader goes back 3 tiles and takes 20', () => {
    const { es } = turn(0);
    expect(es.map((e) => e.dist)).toEqual([6.5, 9, 8.5]);
    expect(es.map(lost)).toEqual([20, 0, 0]);
  });
  test('tier 1 Fine Sand: every 4 s', () => {
    expect(count(turn(0, 9).ev, 'fire', 'hourglass')).toBe(2);
    expect(count(turn(1, 9).ev, 'fire', 'hourglass')).toBe(3);
  });
  test('tier 2 Déjà Vu: the rewound are Dazed, 40% slow for 2 s', () => {
    expect(turn(1).es[0]!.slows.length).toBe(0);
    const { sim, es } = turn(2, 1 / 60);
    expect(es[0]!.slows).toEqual([{ src: 'daze', pct: 0.4, until: sim.tick + 120 }]);
  });
  test('tier 3 Double Glass: two enemies, 4 tiles', () => {
    expect(turn(3).es.map((e) => e.dist)).toEqual([5.5, 5, 8.5]);
  });
  test('tier 4 Entropy: 12% of current health, 3% for bosses', () => {
    expect(lost(turn(3).es[0]!)).toBe(20);
    expect(lost(turn(4).es[0]!)).toBeCloseTo(1e6 * 0.12 + 20);
    const sim = sandbox();
    build(sim, 'hourglass', SPOT.x, SPOT.z, 4);
    const boss = dummy(sim, 'miniBoss', 9);
    sim.step();
    expect(lost(boss)).toBeCloseTo(1e6 * 0.03 + 20);
  });
  test('ACTIVE Yesterday returns everyone to where they stood six seconds ago', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'hourglass', SPOT.x, SPOT.z, 4, power);
      const walker = dummy(sim, 'soldier', 38, { moving: true }), boss = dummy(sim, 'miniBoss', 38, { moving: true });
      run(sim, 8);
      sim.damage(walker, 500, 'elemental', undefined, null);
      const before = [walker.dist, boss.dist];
      sim.apply({ type: 'UsePower', id: t.id });
      return { back: [before[0]! - walker.dist, before[1]! - boss.dist], speeds: [sim.speedOf(walker), sim.speedOf(boss)], lost: lost(walker) };
    });
    expect(r.without.back).toEqual([0, 0]);
    // The history holds a sample every tenth of a second, so "six seconds" is 5.9 to 6.
    expect(r.with.back[0]! / r.with.speeds[0]!).toBeGreaterThan(5.8);
    expect(r.with.back[0]! / r.with.speeds[0]!).toBeLessThanOrEqual(6);
    expect(r.with.back[1]! / r.with.speeds[1]!).toBeGreaterThan(2.8);
    expect(r.with.back[1]! / r.with.speeds[1]!).toBeLessThanOrEqual(3);
    expect(r.with.lost).toBe(500);
  });
  test('ALWAYS ON Slow Hour: enemies at 70% speed, towers 15% quicker to attack and recharge', () => {
    const r = pair('alwaysOn', (power) => {
      const sim = sandbox();
      const glass = build(sim, 'hourglass', SPOT.x, SPOT.z, 4, power);
      const frost = build(sim, 'frost', SPOT.x + 2, SPOT.z, 4, 'active');
      const outside = build(sim, 'archer', 3, 11);
      // Three enemies: the glass rewinds and dazes two, the third shows the plain aura.
      const es = [9.5, 9, 8.5].map((d) => dummy(sim, 'flyer', airNear(sim, SPOT.x, SPOT.z) + d - 9, { moving: true }));
      sim.apply({ type: 'UsePower', id: frost.id });
      const cd = frost.powerCd;
      es.forEach((e) => (e.frozenUntil = 0));
      sim.step();
      const third = es[2]!;
      return {
        slow: third.slows.find((s) => s.src === 'slowHour')?.pct ?? 0, rate: [glass.auraRate, frost.auraRate, outside.auraRate],
        recharged: cd - frost.powerCd,
      };
    });
    expect(r.without).toEqual({ slow: 0, rate: [0, 0, 0], recharged: 1 });
    expect(r.with.slow).toBe(0.3);
    expect(r.with.rate).toEqual([0.15, 0.15, 0]);
    expect(r.with.recharged).toBeCloseTo(1.15);
  });
});

describe('Crane Loft (§7.10)', () => {
  const loft = (tier: number, seconds: number, withFlyer = false) => {
    const sim = sandbox();
    const t = build(sim, 'crane', SPOT.x, SPOT.z, tier);
    const walker = dummy(sim, 'soldier', 9), flyer = dummy(sim, 'flyer', withFlyer ? airNear(sim, SPOT.x, SPOT.z) : 0);
    let aloft = 0;
    for (let i = 0; i < seconds * 60; i++) {
      sim.step();
      aloft = Math.max(aloft, sim.projectiles.filter((p) => p.kind === 'crane').length);
    }
    return { sim, t, ev: sim.drainEvents(), walker, flyer, aloft };
  };
  test('built: three cranes, Flyers first and hit twice as hard, Marked for 3 s, home and out again', () => {
    const { ev, walker, aloft } = loft(0, 2);
    expect(count(ev, 'fire', 'crane')).toBe(3);
    expect(aloft).toBeLessThanOrEqual(3);
    expect(hitsOn(ev, walker)[0]).toBeCloseTo(18);
    const air = loft(0, 2, true);
    expect(air.ev.find((x) => x.type === 'fire' && x.s === 'crane')!.v).toBe(1);
    expect(hitsOn(air.ev, air.flyer)[0]).toBeCloseTo(18 * 2 * 1.5);
    expect(lost(air.walker)).toBe(0);
    expect(walker.markedUntil).toBeGreaterThan(0);
    // Each crane rests 2.5 s after coming home, then flies again.
    expect(count(loft(0, 4).ev, 'fire', 'crane')).toBe(6);
  });
  test('tier 1 Sharper Folds: +30% damage', () => {
    const { ev, walker } = loft(1, 2);
    expect(hitsOn(ev, walker)[0]).toBeCloseTo(23.4);
  });
  test('tier 2 Flock: five cranes', () => {
    expect(count(loft(2, 2).ev, 'fire', 'crane')).toBe(5);
  });
  test('tier 3 Paper Cuts: Bleed of 10 a second, Mark lasts 6 s', () => {
    const plain = loft(2, 0.5), cut = loft(3, 0.5);
    expect(plain.walker.bleedDps).toBe(0);
    expect(cut.walker.bleedDps).toBe(10);
    expect(cut.walker.markedUntil - plain.walker.markedUntil).toBeGreaterThanOrEqual(170);
  });
  test('tier 4 A Thousand Wings: eight cranes and a longer flight', () => {
    expect(count(loft(4, 2).ev, 'fire', 'crane')).toBe(8);
    expect(reaches('crane', 3, 15.42)).toBe(false);
    expect(reaches('crane', 4, 15.42)).toBe(true);
  });
  test('ACTIVE Murmuration swarms every enemy on the map for 8 s', () => {
    const r = pair('active', (power) => {
      const sim = sandbox();
      const t = build(sim, 'crane', SPOT.x, SPOT.z, 4, power);
      const walker = dummy(sim, 'soldier', FAR), flyer = dummy(sim, 'flyer', airNear(sim, 12, 3.5));
      sim.apply({ type: 'UsePower', id: t.id });
      run(sim, 4);
      const marked = sim.tick < walker.markedUntil;
      run(sim, 5);
      return { marked, walker: lost(walker), flyer: lost(flyer) };
    });
    expect(r.without).toEqual({ marked: false, walker: 0, flyer: 0 });
    expect(r.with.marked).toBe(true);
    // 40 a second for 8 s, raised by the Mark; Flyers take double, and Physical breaks their Ward.
    expect(r.with.walker).toBeCloseTo(40 * 8 * 1.15, 0);
    expect(r.with.flyer).toBeCloseTo(80 * 8 * 1.15 * 1.5, 0);
  });
  test('ALWAYS ON Paper Wards guard Her and Mark every Flyer', () => {
    const r = pair('alwaysOn', (power) => {
      const sim = sandbox();
      build(sim, 'crane', SPOT.x, SPOT.z, 4, power);
      const len = sim.map.routes[0]!.length;
      const a = dummy(sim, 'soldier', len - 2), b = dummy(sim, 'soldier', len - 1), away = dummy(sim, 'soldier', len - 4);
      const flyer = dummy(sim, 'flyer', airNear(sim, 13, 4));
      run(sim, 5);
      return { shared: [lost(a), lost(b), lost(away)], marked: sim.tick < flyer.markedUntil };
    });
    expect(r.without).toEqual({ shared: [0, 0, 0], marked: false });
    expect(r.with.shared[0]).toBeCloseTo(150, 0);
    expect(r.with.shared[1]).toBeCloseTo(150, 0);
    expect(r.with.shared[2]).toBe(0);
    expect(r.with.marked).toBe(true);
  });
});

describe('defects the tower matrix found (decision 34)', () => {
  test('Absolute Zero freezes for its stated seconds even after the Obelisk’s own Flash Freeze', () => {
    const sim = sandbox();
    const t = build(sim, 'frost', SPOT.x, SPOT.z, 4, 'active');
    const e = dummy(sim, 'soldier', 9), boss = dummy(sim, 'boss', 10);
    boss.haltUntil = 0;
    // Wait for a Flash Freeze to come and go: the next freeze within six seconds would last half as long (§6.6).
    for (let i = 0; i < 60 * 20 && !(e.lastFreezeEnd > 0 && sim.tick >= e.frozenUntil); i++) sim.step();
    expect(e.lastFreezeEnd).toBeGreaterThan(0);
    expect(sim.tick - e.lastFreezeEnd).toBeLessThan(60);
    const P = TOWER_LIST.find((d) => d.id === 'frost')!.powers.active.params;
    expect(sim.apply({ type: 'UsePower', id: t.id })).toBe(true);
    expect((e.frozenUntil - sim.tick) / 60).toBeCloseTo(P.freeze!, 1);
    expect((boss.frozenUntil - sim.tick) / 60).toBeCloseTo(P.bossFreeze!, 1);
    // The ordinary rule still holds for what follows: a Flash Freeze straight after Absolute Zero is a short one.
    run(sim, P.freeze! + 0.1);
    for (let i = 0; i < 60 * 8 && sim.tick >= e.frozenUntil; i++) sim.step();
    expect((e.frozenUntil - sim.tick) / 60).toBeLessThan(0.7);
  });
  test('Supernova’s Burn lasts its five seconds under the beam: a cooler fire neither renews it nor cuts it short', () => {
    const sim = sandbox();
    const t = build(sim, 'sun', SPOT.x, SPOT.z, 4, 'active');
    const P = TOWER_LIST.find((d) => d.id === 'sun')!.powers.active.params;
    const e = dummy(sim, 'soldier', 9);
    run(sim, 1);
    expect(e.burnDps).toBe(t.stats.burnDps);
    sim.apply({ type: 'UsePower', id: t.id });
    let hit = -1;
    for (let i = 0; i < 60 * 7 && hit < 0; i++) { sim.step(); if (sim.drainEvents().some((x) => x.type === 'fx' && x.s === 'supernovaHit' && x.id === e.id)) hit = sim.tick; }
    expect(hit).toBeGreaterThan(0);
    expect(e.burnDps).toBe(P.burnDps);
    expect((e.burnUntil - hit) / 60).toBeCloseTo(P.burnDuration!, 1);
    run(sim, P.burnDuration! - 0.5);
    expect([e.burnDps, sim.tick < e.burnUntil]).toEqual([P.burnDps, true]);
    // Once it has burnt out, the beam's own Kindle takes over again.
    run(sim, 1);
    expect([e.burnDps, sim.tick < e.burnUntil]).toEqual([t.stats.burnDps, true]);
  });
  test('Daybreak’s hotter Burn is not stretched by the beam’s cooler one', () => {
    const sim = sandbox();
    const t = build(sim, 'sun', SPOT.x, SPOT.z, 4, 'alwaysOn');
    const P = TOWER_LIST.find((d) => d.id === 'sun')!.powers.alwaysOn.params;
    const e = dummy(sim, 'soldier', 9);
    run(sim, 1);
    expect(e.burnDps).toBe(P.burnDps);
    expect((e.burnUntil - sim.tick) / 60).toBeLessThanOrEqual(P.burnDuration!);
    expect(t.stats.burnDps).toBeLessThan(P.burnDps!);
  });
});

describe('Paper Wards across several lofts (owner rule, decision 34)', () => {
  const P = TOWER_LIST.find((d) => d.id === 'crane')!.powers.alwaysOn.params;
  const LOFTS = [SPOT, { x: 12, z: 11 }, { x: 8, z: 11 }, { x: 6, z: 11 }];
  /** `n` lofts with the power and one sponge beside Her; returns the sim, the lofts and the sponge. */
  const yard = (n: number) => {
    const sim = sandbox();
    const lofts = LOFTS.slice(0, n).map((at) => build(sim, 'crane', at.x, at.z, 4, 'alwaysOn'));
    const e = dummy(sim, 'soldier', sim.map.routes[0]!.length - 1);
    return { sim, lofts, e };
  };
  const perSecond = (sim: Sim, e: Enemy, seconds = 4): number => { const was = e.hp; run(sim, seconds); return (was - e.hp) / seconds; };

  test('two great cranes for the first loft, one more for each further loft, 30 a second each', () => {
    expect([P.cranesFirst, P.cranesEach, P.dpsPerCrane]).toEqual([2, 1, 30]);
    expect(greatCranes(sandbox())).toBe(0);
    for (const [n, cranes] of [[1, 2], [2, 3], [3, 4], [4, 5]] as const) {
      const { sim, e } = yard(n);
      expect(greatCranes(sim)).toBe(cranes);
      expect(perSecond(sim, e)).toBeCloseTo(30 * cranes, 0);
    }
  });
  test('the order the lofts took the power in does not matter, and a loft without the power adds nothing', () => {
    const sim = sandbox();
    const a = build(sim, 'crane', LOFTS[0]!.x, LOFTS[0]!.z, 4), b = build(sim, 'crane', LOFTS[1]!.x, LOFTS[1]!.z, 4);
    build(sim, 'crane', LOFTS[2]!.x, LOFTS[2]!.z, 4, 'active');
    sim.apply({ type: 'ChoosePower', id: b.id, choice: 'alwaysOn' });
    expect(greatCranes(sim)).toBe(2);
    sim.apply({ type: 'ChoosePower', id: a.id, choice: 'alwaysOn' });
    expect(greatCranes(sim)).toBe(3);
    const e = dummy(sim, 'soldier', sim.map.routes[0]!.length - 1);
    expect(perSecond(sim, e)).toBeCloseTo(90, 0);
  });
  test('selling a loft takes its crane away again; the last loft keeps two', () => {
    const { sim, lofts, e } = yard(3);
    sim.apply({ type: 'Sell', id: lofts[0]!.id });
    expect(greatCranes(sim)).toBe(3);
    expect(perSecond(sim, e)).toBeCloseTo(90, 0);
    sim.apply({ type: 'Sell', id: lofts[1]!.id });
    expect(greatCranes(sim)).toBe(2);
    expect(perSecond(sim, e)).toBeCloseTo(60, 0);
    sim.apply({ type: 'Sell', id: lofts[2]!.id });
    expect(greatCranes(sim)).toBe(0);
    expect(perSecond(sim, e)).toBe(0);
  });
  test('a loft that loses the power by any other road stops counting at once', () => {
    const { sim, lofts, e } = yard(2);
    lofts[1]!.power = null; // what a Downgrade of the fork would leave behind
    expect(greatCranes(sim)).toBe(2);
    expect(perSecond(sim, e)).toBeCloseTo(60, 0);
  });
  test('a silenced or frozen loft rests its crane until it is freed', () => {
    const { sim, lofts, e } = yard(3);
    sim.disableTower(lofts[2]!, 5, 'silence');
    expect(greatCranes(sim)).toBe(3);
    expect(perSecond(sim, e, 4)).toBeCloseTo(90, 0);
    run(sim, 1.5);
    expect(greatCranes(sim)).toBe(4);
    expect(perSecond(sim, e, 4)).toBeCloseTo(120, 0);
  });
  test('the count survives a snapshot and a wave boundary, with nothing extra saved', () => {
    const { sim } = yard(3);
    const back = Sim.restore(JSON.parse(JSON.stringify(sim.snapshot())), { world: sim.world, devEnabled: true });
    expect(greatCranes(back)).toBe(4);
    const e = dummy(back, 'soldier', back.map.routes[0]!.length - 1);
    expect(perSecond(back, e)).toBeCloseTo(120, 0);
    back.apply({ type: 'Dev', action: 'skipWave' });
    run(back, 1);
    expect(back.phase).toBe('between');
    expect(greatCranes(back)).toBe(4);
  });
  test('a Bell Tower beside a loft does not change the count; Harmony lifts the damage of the lofts in its aura and nothing else', () => {
    const { sim, lofts, e } = yard(2);
    build(sim, 'bell', LOFTS[0]!.x, LOFTS[0]!.z - 1, 4);
    run(sim, 0.5);
    expect(greatCranes(sim)).toBe(3);
    expect(perSecond(sim, e)).toBeCloseTo(90, 0);
    const h = yard(2);
    build(h.sim, 'bell', LOFTS[0]!.x, LOFTS[0]!.z - 1, 4, 'alwaysOn');
    run(h.sim, 0.5);
    expect(greatCranes(h.sim)).toBe(3);
    // Both lofts stand in the aura: the flock's 90 a second is raised by Harmony's 15%, and that is all.
    expect(perSecond(h.sim, h.e)).toBeCloseTo(90 * 1.15, 0);
    expect(lofts.length).toBe(2);
  });
  test('Flyers are Marked once however many lofts hold the power', () => {
    const { sim } = yard(3);
    const flyer = dummy(sim, 'flyer', 2);
    run(sim, 1);
    expect(sim.tick).toBeLessThan(flyer.markedUntil);
    expect(sim.damage(flyer, 100, 'elemental', undefined, null)).toBeCloseTo(115);
  });
});

// Auto-cast (§7.0, decision 34) has its own file: tests/sim/autocast.test.ts.

describe('the three taught combinations (§6.6)', () => {
  test('Soaked then Storm: a Tide Engine makes the Spire hit half as hard again', () => {
    const strike = (withTide: boolean) => {
      const sim = sandbox();
      if (withTide) build(sim, 'tide', WIDE.x, WIDE.z);
      build(sim, 'storm', 13, 9);
      const e = dummy(sim, 'soldier', 28);
      e.resist = 1;
      sim.step();
      return hitsOn(sim.drainEvents(), e).pop();
    };
    expect(strike(false)).toBeCloseTo(28);
    expect(strike(true)).toBeCloseTo(42);
  });
  test('Frozen then Physical: arrows shatter what the Obelisk freezes', () => {
    const shot = (freeze: boolean) => {
      const sim = sandbox();
      const frost = build(sim, 'frost', 16, 13, 4, 'active');
      build(sim, 'archer', SPOT.x, SPOT.z);
      const e = dummy(sim, 'soldier', 9);
      if (freeze) sim.apply({ type: 'UsePower', id: frost.id });
      run(sim, 0.5);
      return hitsOn(sim.drainEvents(), e)[0];
    };
    expect(shot(false)).toBeCloseTo(10);
    expect(shot(true)).toBeCloseTo(15);
  });
  test('Marked then everything: a crane’s Mark adds 15% to every family', () => {
    const sim = sandbox();
    build(sim, 'crane', SPOT.x, SPOT.z);
    const e = dummy(sim, 'soldier', 9), unmarked = dummy(sim, 'soldier', FAR);
    run(sim, 1);
    expect(sim.tick).toBeLessThan(e.markedUntil);
    for (const family of ['physical', 'elemental', 'arcane'] as const) {
      expect(sim.damage(unmarked, 100, family, undefined, null)).toBeCloseTo(100);
      expect(sim.damage(e, 100, family, undefined, null)).toBeCloseTo(115);
    }
  });
});
