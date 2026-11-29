// Water forms (decision 39): the tile decides. A tower placed on open water is that tower's water form, for the
// four towers that have one. Played on the bench map (./bench.ts): the road runs east along z = 12 (dist d is at
// x = 1 + d) and the sea lies along z = 14, two tiles south of it, with a wider bay at x = 0..3, z = 13..14.
import { describe, expect, test } from 'vitest';
import { TOWER_LIST, TOWERS, towerStats } from '../../src/data/towers';
import { TOWER_IDS, type MapDef, type TowerId, type UnitKind } from '../../src/data/types';
import { world } from '../../src/data/worlds';
import { stageWorld } from '../../src/data/practice';
import { t as tr } from '../../src/i18n/en';
import { MARSHAL } from '../../src/data/marshal';
import { GameMap } from '../../src/sim/map';
import { planMarshal, type MarshalTower } from '../../src/sim/marshal';
import { Sim } from '../../src/sim/sim';
import type { Enemy, SimEvent } from '../../src/sim/types';
import { BENCH_MAP, benchSandbox as sandbox } from './bench';
import { build, run, sandbox as real, spawn } from './helpers';

const SEA = { x: 10, z: 14 }; // open water, two tiles from dist 9
const LAND = { x: 10, z: 11 }; // open ground, one tile from dist 9
const BAY = { x: 2, z: 13 }; // 2×2 of open water: centre (2.5, 13.5), 1.5 from the road
const FLOATS: TowerId[] = ['archer', 'frost', 'bell', 'tide'];
const TIERS = [0, 1, 2, 3, 4];

function dummy(sim: Sim, kind: UnitKind, dist: number, o: { hp?: number; moving?: boolean } = {}): Enemy {
  const e = spawn(sim, kind, dist);
  e.hp = e.maxHp = o.hp ?? 1e6;
  if (!o.moving) e.baseSpeed = 0;
  return e;
}
const lost = (e: Enemy): number => e.maxHp - e.hp;
const fires = (ev: SimEvent[], s: string): SimEvent[] => ev.filter((x) => x.type === 'fire' && x.s === s);

describe('placement: the tile decides', () => {
  test('exactly four towers have a water form, each with every string', () => {
    expect(TOWER_LIST.filter((d) => d.water).map((d) => d.id)).toEqual(FLOATS);
    for (const id of FLOATS) {
      const keys = ['name', 'blurb', 'card', 'active.name', 'active.effect', 'alwaysOn.name', 'alwaysOn.effect', ...[0, 1, 2, 3].flatMap((i) => [`upgrades.${i}.name`, `upgrades.${i}.effect`])];
      for (const k of keys) expect(tr(`tower.${id}.water.${k}`), k).not.toBe(`tower.${id}.water.${k}`);
      // The tiers and powers keep the land tower's names.
      for (let i = 0; i < 4; i++) expect(tr(`tower.${id}.water.upgrades.${i}.name`)).toBe(tr(`tower.${id}.upgrades.${i}.name`));
      for (const p of ['active', 'alwaysOn']) expect(tr(`tower.${id}.water.${p}.name`)).toBe(tr(`tower.${id}.${p}.name`));
    }
  });

  test.each(TOWER_IDS.map((id) => [id]))('%s on open water', (id) => {
    const sim = sandbox();
    const at = TOWERS[id].footprint === 2 ? BAY : SEA;
    const floats = FLOATS.includes(id);
    expect(sim.siteFor(id, at.x, at.z)).toBe(floats ? 'water' : null);
    expect(sim.canPlace(id, at.x, at.z)).toBe(floats);
    const coins = sim.coins;
    const ok = sim.apply({ type: 'PlaceTower', tower: id, x: at.x, z: at.z });
    expect(ok).toBe(floats);
    if (!floats) {
      expect(sim.towers.length).toBe(0);
      expect(sim.coins).toBe(coins);
      expect(sim.drainEvents().some((e) => e.type === 'invalid')).toBe(true);
      return;
    }
    const t = sim.towers[0]!;
    expect(t.water).toBe(true);
    expect(t.def).toBe(id);
    // Same slot, same price as on land.
    expect(coins - sim.coins).toBe(sim.price(TOWERS[id].cost, 'build'));
    expect(t.stats).toEqual(towerStats(TOWERS[id], 0, true));
    // The tile is taken, and sold it is free again at the full practice of any tower.
    expect(sim.canPlace(id, at.x, at.z)).toBe(false);
    expect(sim.apply({ type: 'Sell', id: t.id })).toBe(true);
    expect(sim.canPlace(id, at.x, at.z)).toBe(true);
  });

  test('the same tower on land is the land tower', () => {
    const sim = sandbox();
    for (const id of FLOATS) {
      const at = TOWERS[id].footprint === 2 ? { x: 10, z: 9 } : { x: LAND.x + FLOATS.indexOf(id), z: LAND.z };
      const t = build(sim, id, at.x, at.z);
      expect(t.water).toBe(false);
      expect(t.stats).toEqual(towerStats(TOWERS[id], 0, false));
    }
  });

  test('a 2×2 water form needs open water under all of it', () => {
    const sim = sandbox();
    expect(sim.siteFor('tide', BAY.x, BAY.z)).toBe('water');
    // (3, 13) is water but (4, 13) is shore: half afloat is nowhere.
    expect(sim.siteFor('tide', 3, 13)).toBe(null);
    // (0, 12) is water a step above the bay.
    expect(sim.siteFor('tide', 0, 12)).toBe(null);
  });

  test('water marked as tide carries nothing; nor does water under a deck, or water a prop stands in', () => {
    const tide = BENCH_MAP.terrain.map((row, z) => (z === 14 ? row.replace(/~/g, 't') : row.replace(/./g, ' ')));
    const m = new GameMap({ ...BENCH_MAP, tide } as MapDef);
    expect(m.tile(SEA.x, SEA.z)!.type).toBe('WATER');
    expect(m.floatable(SEA.x, SEA.z, 1)).toBe(false);
    expect(m.floatable(1, 13, 1)).toBe(true);
    // A prop standing in the water keeps its tile: the Norse tarn is all ice, and nothing floats through a moored boat.
    const norse = new GameMap(stageWorld('norse').map);
    for (const tl of norse.tiles) if (tl.type === 'WATER' && tl.y > 0) expect(norse.floatable(tl.x, tl.z, 1)).toBe(false);
    expect(norse.tiles.some((tl) => norse.floatable(tl.x, tl.z, 1))).toBe(true);
    const kanagawa = stageWorld('kanagawa');
    const sea = new GameMap(kanagawa.map);
    for (const it of kanagawa.map.scenery.filter((s) => s.type === 'boat')) {
      expect(sea.mooredAt(Math.round(it.x), Math.round(it.z))).toBe(true);
      expect(sea.floatable(Math.round(it.x), Math.round(it.z), 1)).toBe(false);
    }
    for (const id of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'ink'] as const) {
      const map = new GameMap(stageWorld(id).map);
      const under = map.tiles.filter((tl) => tl.type === 'WATER' && map.bridgeOver(tl.x, tl.z));
      expect(under.length, id).toBeGreaterThan(0);
      for (const tl of under) expect(map.floatable(tl.x, tl.z, 1)).toBe(false);
    }
  });

  test("Kanagawa's tide tiles are land that floods, so they take land towers; its sea is permanent and takes water forms", () => {
    const sim = real('kanagawa');
    const m = sim.map;
    const tideTiles = m.tiles.filter((tl) => tl.tide);
    expect(tideTiles.length).toBeGreaterThan(0);
    expect(tideTiles.every((tl) => tl.type !== 'WATER')).toBe(true);
    const low = tideTiles.find((tl) => sim.canPlace('archer', tl.x, tl.z))!;
    expect(sim.siteFor('archer', low.x, low.z)).toBe('land');
    const sea = m.tiles.find((tl) => m.floatable(tl.x, tl.z, 1))!;
    expect(sim.siteFor('archer', sea.x, sea.z)).toBe('water');
    expect(sim.siteFor('catapult', sea.x, sea.z)).toBe(null);
  });

  test('every stage with water has somewhere for each water form within reach of the road', () => {
    for (const id of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'training', 'paradox', 'ink'] as const) {
      const w = id === 'training' || id === 'paradox' || id === 'ink' ? stageWorld(id) : world(id);
      const m = new GameMap(w.map);
      const road = m.tiles.filter((tl) => tl.type === 'PATH');
      for (const tower of FLOATS) {
        const def = TOWERS[tower], off = (def.footprint - 1) / 2;
        const reach = towerStats(def, 0, true).range ?? 0;
        if (!reach) continue;
        const useful = m.tiles.some((tl) => m.floatable(tl.x, tl.z, def.footprint) && road.some((p) => Math.hypot(p.x - tl.x - off, p.z - tl.z - off) <= reach));
        // The exceptions are both the 2×2 wheel: the Norse tarn is frozen and its fjord is full of pier and longship,
        // and the basin on the Impossible Stair is taken up by its aqueduct.
        expect(useful, `${id} ${tower}`).toBe(!((id === 'norse' || id === 'paradox') && tower === 'tide'));
      }
    }
  });

  test('a water form is its tower for everything else: tiers, the fork, downgrade, targeting, auto-cast', () => {
    const sim = sandbox();
    for (const id of FLOATS) {
      const at = TOWERS[id].footprint === 2 ? BAY : { x: SEA.x + FLOATS.indexOf(id), z: SEA.z };
      const land = build(sandbox(), id, TOWERS[id].footprint === 2 ? 10 : LAND.x, TOWERS[id].footprint === 2 ? 9 : LAND.z, 4, 'active');
      const t = build(sim, id, at.x, at.z, 4, 'active');
      expect(t.tier).toBe(4);
      expect(t.power).toBe('active');
      expect(t.spent).toBe(land.spent);
      expect(sim.apply({ type: 'SetTargeting', id: t.id, mode: 'strongest' })).toBe(true);
      expect(sim.apply({ type: 'SetAutoCast', id: t.id, on: true })).toBe(true);
      expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(true);
      expect(t.power).toBe(null);
      expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(true);
      expect(t.tier).toBe(3);
      expect(t.water).toBe(true);
      expect(t.stats).toEqual(towerStats(TOWERS[id], 3, true));
      expect(sim.apply({ type: 'ChoosePower', id: t.id, choice: 'alwaysOn' })).toBe(false);
      sim.apply({ type: 'Upgrade', id: t.id });
      expect(sim.apply({ type: 'ChoosePower', id: t.id, choice: 'alwaysOn' })).toBe(true);
    }
    expect(sim.towers.filter((t) => t.def === 'bell').length).toBe(1);
  });
});

describe('Ballista barge (Archer on water)', () => {
  test.each(TIERS)('tier %i: more reach, a slower crank and heavier bolts than the Archer', (tier) => {
    const a = sandbox(), b = sandbox();
    const land = build(a, 'archer', LAND.x, LAND.z, tier), barge = build(b, 'archer', SEA.x, SEA.z, tier);
    expect(b.towerRange(barge)).toBeGreaterThan(a.towerRange(land) * 1.35);
    expect(barge.stats.interval!).toBeGreaterThan(land.stats.interval! * 1.5);
    expect(barge.stats.damage!).toBeGreaterThan(land.stats.damage! * 1.5);
    // Everything the tiers add to the Archer they add to the barge.
    for (const k of ['arrows', 'critChance', 'armourPierce', 'secondMul', 'critMul']) expect(barge.stats[k]).toBe(land.stats[k]);
  });

  test.each(TIERS)('tier %i: hits a target the Archer on the same spot could not reach, with a bolt', (tier) => {
    const reach = (water: boolean): { hurt: number; kinds: Set<string>; shots: number } => {
      const sim = sandbox();
      // On land beside the sea, or on the sea itself: both two tiles off the road, the target 4 tiles along it.
      const t = build(sim, 'archer', water ? SEA.x : 10, water ? SEA.z : 13, tier);
      expect(t.water).toBe(water);
      const e = dummy(sim, 'soldier', 13.2);
      const kinds = new Set<string>();
      let shots = 0;
      for (let i = 0; i < 300; i++) {
        sim.step();
        for (const p of sim.projectiles) kinds.add(p.kind);
        shots += fires(sim.drainEvents(), 'archer').length;
      }
      return { hurt: lost(e), kinds, shots };
    };
    const land = reach(false), barge = reach(true);
    // (10, 13) and (10, 14) to (14.2, 12): 4.3 and 4.7 tiles. The Archer reaches 3.5 to 5; the barge 5 to 7.
    if (tier < 3) expect(land.hurt).toBe(0);
    expect(barge.hurt).toBeGreaterThan(0);
    expect([...barge.kinds]).toEqual(['bolt']);
    // One loosing a second at tier 0: five in five seconds, where the Archer has eight or nine.
    expect(barge.shots).toBeGreaterThanOrEqual(4);
    expect(barge.shots).toBeLessThanOrEqual(6);
  });
});

describe('Fishing boat (Frost on water)', () => {
  /** A boat at a tier with one target on the road beside it, one a tile along and one four tiles along (in range, outside the net). */
  function cast(tier: number, seconds = 0.2): { sim: Sim; near: Enemy; beside: Enemy; far: Enemy; ev: SimEvent[] } {
    const sim = sandbox();
    build(sim, 'frost', SEA.x, SEA.z, tier);
    const near = dummy(sim, 'soldier', 9), beside = dummy(sim, 'soldier', 8.2), far = dummy(sim, 'soldier', 6.2);
    for (const e of [near, beside, far]) e.baseSpeed = 1;
    sim.towers[0]!.targeting = 'first';
    const ev: SimEvent[] = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) { sim.step(); ev.push(...sim.drainEvents()); }
    return { sim, near, beside, far, ev };
  }

  test.each(TIERS)('tier %i: the net slows and holds whoever is under it, hurts nobody, and misses those further off', (tier) => {
    const { sim, near, beside, far, ev } = cast(tier);
    const s = sim.towers[0]!.stats;
    expect(s.slow).toBe(tier >= 1 ? 0.5 : 0.4);
    expect(s.net).toBe(tier >= 2 ? 1.5 : 1.2);
    for (const e of [near, beside]) {
      expect(e.slows.find((x) => x.src === 'net')?.pct).toBe(s.slow);
      expect(e.stunUntil).toBeGreaterThan(sim.tick);
      expect(sim.speedOf(e)).toBe(0);
      expect(lost(e)).toBe(0);
    }
    expect(far.slows.length).toBe(0);
    expect(far.stunUntil).toBe(0);
    const shot = fires(ev, 'frost');
    expect(shot.length).toBe(1);
    // The view is told it was a net, where it landed and how wide it is.
    expect(shot[0]!.v).toBe(2);
    expect(shot[0]!.x2).toBe(s.net);
    expect(Math.hypot(shot[0]!.x - near.x, shot[0]!.z - near.z)).toBeLessThan(0.2);
    // Once the hold lets go they walk on, slowed.
    run(sim, s.hold! + 0.1);
    expect(sim.speedOf(near)).toBeCloseTo(1 - s.slow!);
    // Deep Chill's other half is the Obelisk's own: the netted take more.
    expect(near.chillVuln).toBe(tier >= 2 ? 0.1 : 0);
  });

  test.each(TIERS)('tier %i: reaches further than the Obelisk and casts less often', (tier) => {
    const a = sandbox(), b = sandbox();
    const land = build(a, 'frost', LAND.x, LAND.z, tier), boat = build(b, 'frost', SEA.x, SEA.z, tier);
    expect(b.towerRange(boat)).toBeGreaterThan(a.towerRange(land) * 1.3);
    expect(boat.stats.interval!).toBeGreaterThan(land.stats.interval!);
    expect(boat.stats.damage).toBe(0);
  });

  test('a boss is slowed by the net but tears free of the hold', () => {
    const sim = sandbox();
    build(sim, 'frost', SEA.x, SEA.z, 1);
    const boss = dummy(sim, 'boss', 9);
    run(sim, 0.2);
    expect(boss.slows.find((x) => x.src === 'net')?.pct).toBe(0.5);
    expect(boss.stunUntil).toBe(0);
  });

  test('Flash Freeze: every fourth net is iced', () => {
    const count = (tier: number): { frozen: number; iced: number; nets: number } => {
      const { ev } = cast(tier, 2.4 * 8 + 0.5);
      const nets = fires(ev, 'frost');
      return { frozen: ev.filter((x) => x.type === 'status' && x.s === 'frozen').length, iced: nets.filter((x) => x.v === 3).length, nets: nets.length };
    };
    expect(count(3)).toMatchObject({ frozen: 0, iced: 0 });
    const four = count(4);
    expect(four.nets).toBeGreaterThanOrEqual(4);
    expect(four.iced).toBe(Math.floor(four.nets / 4));
    expect(four.frozen).toBeGreaterThan(0);
  });

  test('the net is rope, not cold: a world that shrugs off Frost is slowed for the full time', () => {
    const sim = real('norse');
    expect(sim.world.shrugsOff).toBe('frost');
    const sea = sim.map.tiles.find((tl) => sim.map.floatable(tl.x, tl.z, 1))!;
    build(sim, 'frost', sea.x, sea.z);
    const e = spawn(sim, 'soldier', 0);
    sim.applySlow(e, 'net', 0.4, 2.5);
    sim.applySlow(e, 'frost', 0.3, 2.5, 'frost');
    const until = (src: string): number => e.slows.find((x) => x.src === src)!.until - sim.tick;
    expect(until('net')).toBe(150);
    expect(until('frost')).toBeLessThan(150);
  });
});

describe('Lantern raft (Bell on water)', () => {
  const LANTERN = [0.12, 0.16, 0.16, 0.2, 0.2];

  test.each(TIERS)('tier %i: towers in its ring reach further, on land and on water alike, and gain nothing else', (tier) => {
    const sim = sandbox();
    const raft = build(sim, 'bell', SEA.x, SEA.z, tier);
    const land = build(sim, 'archer', 10, 13), barge = build(sim, 'archer', 11, 14), far = build(sim, 'archer', 16, 9);
    const alone = (t: typeof land): number => sim.towerRange({ ...t, auraLantern: 0 });
    dummy(sim, 'soldier', 9);
    run(sim, 0.1);
    expect(raft.water).toBe(true);
    expect(raft.stats.lantern).toBe(LANTERN[tier]);
    for (const t of [land, barge]) {
      expect(t.auraLantern).toBe(LANTERN[tier]);
      expect(sim.towerRange(t)).toBeCloseTo(alone(t) * (1 + LANTERN[tier]!));
      // The Bell's own aura is not in the lantern: no speed, no damage, none of the Bell's range.
      expect(t.auraRate).toBe(0);
      expect(t.auraDamage).toBe(0);
      expect(t.auraRange).toBe(0);
    }
    expect(far.auraLantern).toBe(0);
    // Its ring is wider than a Bell's at the same tier.
    expect(raft.stats.aura!).toBeGreaterThan(towerStats(TOWERS.bell, tier).aura!);
  });

  test('two rafts do not stack: the stronger light wins', () => {
    const sim = sandbox();
    build(sim, 'bell', SEA.x, SEA.z, 3);
    build(sim, 'bell', 12, 14, 0);
    const a = build(sim, 'archer', 11, 14);
    dummy(sim, 'soldier', 9);
    run(sim, 0.1);
    expect(a.auraLantern).toBe(0.2);
    expect(sim.towerRange(a)).toBeCloseTo(sim.towerRange({ ...a, auraLantern: 0 }) * 1.2);
  });

  test('a raft and a Bell Tower add up, whichever was built first', () => {
    const ranges = [true, false].map((raftFirst) => {
      const sim = sandbox();
      const order = raftFirst ? ['raft', 'bell'] : ['bell', 'raft'];
      for (const what of order) {
        if (what === 'raft') build(sim, 'bell', SEA.x, SEA.z, 3);
        else build(sim, 'bell', 10, 13, 3);
      }
      const a = build(sim, 'archer', 11, 13);
      dummy(sim, 'soldier', 9);
      run(sim, 0.1);
      // Resonance gives +10% range, the raft at the same tier +20%: together +30%, and the Bell's speed is still there.
      expect(a.auraRange).toBe(0.1);
      expect(a.auraLantern).toBe(0.2);
      expect(a.auraRate).toBe(0.15);
      const bare = sim.towerRange({ ...a, auraLantern: 0, auraRange: 0 });
      expect(sim.towerRange(a)).toBeCloseTo(bare * 1.3);
      return sim.towerRange(a);
    });
    expect(ranges[0]).toBe(ranges[1]);
  });

  test('bells of either kind do not light or ring for each other', () => {
    const sim = sandbox();
    const raft = build(sim, 'bell', SEA.x, SEA.z, 3), bell = build(sim, 'bell', 10, 13, 3), other = build(sim, 'bell', 11, 14, 3);
    dummy(sim, 'soldier', 9);
    run(sim, 0.1);
    for (const t of [raft, bell, other]) {
      expect(t.auraLantern).toBe(0);
      expect(t.auraRange).toBe(0);
      expect(t.auraRate).toBe(0);
    }
  });

  test('Harmony on a raft is a stronger light and the same takings; the Toll and the coins are the Bell\'s', () => {
    const sim = sandbox();
    const raft = build(sim, 'bell', SEA.x, SEA.z, 4, 'alwaysOn');
    const a = build(sim, 'archer', 10, 13);
    const e = dummy(sim, 'soldier', 9);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 60; i++) { sim.step(); ev.push(...sim.drainEvents()); }
    expect(a.auraLantern).toBe(TOWERS.bell.powers.alwaysOn.params.lantern);
    expect(a.auraRate).toBe(0);
    // The Toll rang at once: the enemy in the ring is stunned and the archer's next hit is a critical.
    expect(fires(ev, 'bell').length).toBe(1);
    expect(e.stunUntil).toBeGreaterThan(0);
    expect(raft.stats.coins).toBe(towerStats(TOWERS.bell, 4).coins);
  });
});

describe('Water wheel (Tide on water)', () => {
  /** Ticks out of `seconds` that a still target beside the tower spends Soaked, and how far it was pushed. */
  function soakTime(water: boolean, tier: number, seconds: number): { soaked: number; pushed: number; e: Enemy; sim: Sim; splashes: number } {
    const sim = sandbox();
    const t = water ? build(sim, 'tide', BAY.x, BAY.z, tier) : build(sim, 'tide', 2, 9, tier);
    expect(t.water).toBe(water);
    const e = dummy(sim, 'brute', 3);
    let soaked = 0, splashes = 0;
    for (let i = 0; i < seconds * 60; i++) {
      sim.step();
      if (sim.tick < e.soakedUntil) soaked++;
      splashes += fires(sim.drainEvents(), 'tide').length;
    }
    return { soaked, pushed: 3 - e.dist, e, sim, splashes };
  }

  test.each(TIERS)('tier %i: everyone on the ground in reach stays Soaked, and nobody is pushed back', (tier) => {
    const wheel = soakTime(true, tier, 14);
    // Soaked from the first tick to the last.
    expect(wheel.soaked).toBe(14 * 60);
    expect(wheel.pushed).toBe(0);
    expect(lost(wheel.e)).toBeGreaterThan(0);
    expect(wheel.sim.towers[0]!.stats.push).toBe(0);
    const engine = soakTime(false, tier, 14);
    expect(engine.pushed).toBeGreaterThan(0);
    // It splashes more often than the Engine sends a wave.
    expect(wheel.splashes).toBeGreaterThan(engine.splashes);
    if (tier < 2) expect(engine.soaked).toBeLessThan(wheel.soaked);
    // Undertow: in reach of a wheel the slow never lets up.
    expect(wheel.e.slows.some((s) => s.src === 'millrace' && s.pct === 0.2 && s.until > wheel.sim.tick)).toBe(tier >= 2);
  });

  test.each(TIERS)('tier %i: reaches further than the Engine', (tier) => {
    const a = sandbox(), b = sandbox();
    const land = build(a, 'tide', 10, 9, tier), wheel = build(b, 'tide', BAY.x, BAY.z, tier);
    expect(b.towerRange(wheel)).toBeGreaterThan(a.towerRange(land) * 1.2);
  });

  test('the soak stops at the edge of its reach and leaves Flyers alone', () => {
    const sim = sandbox();
    const t = build(sim, 'tide', BAY.x, BAY.z);
    const inside = dummy(sim, 'soldier', 3), outside = dummy(sim, 'soldier', 12), flyer = dummy(sim, 'flyer', 0);
    run(sim, 0.5);
    expect(Math.hypot(outside.x - t.cx, outside.z - t.cz)).toBeGreaterThan(sim.towerRange(t));
    expect(inside.soakedUntil).toBeGreaterThan(sim.tick);
    expect(outside.soakedUntil).toBe(0);
    expect(flyer.soakedUntil).toBe(0);
  });

  test('a wheel is beside water by definition: it turns at the faster rate', () => {
    const sim = sandbox();
    const t = build(sim, 'tide', BAY.x, BAY.z);
    expect(t.nearWater).toBe(true);
  });
});

describe('the Marshal and the water forms', () => {
  const plan = (towers: MarshalTower[]): string[] => {
    const p = planMarshal(towers);
    return towers.map((t) => p.modes.get(t.id)!);
  };
  const aimless = (towers: MarshalTower[]): number => planMarshal(towers).aimless;

  test('the barge aims as the Archer does: same plan, tower for tower', () => {
    const land: MarshalTower[] = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id, def: id % 2 ? 'archer' : 'sun', toHer: id }));
    const afloat = land.map((t) => ({ ...t, water: t.def === 'archer' }));
    expect(plan(afloat)).toEqual(plan(land));
    expect(aimless(afloat)).toBe(0);
  });

  test('the Fishing boat picks an enemy for its net, so it joins the spread as control; the Obelisk still does not', () => {
    expect(aimless([{ id: 1, def: 'frost', toHer: 1 }])).toBe(1);
    expect(aimless([{ id: 1, def: 'frost', toHer: 1, water: true }])).toBe(0);
    expect(plan([{ id: 1, def: 'frost', toHer: 1, water: true }])).toEqual([MARSHAL.prefer.control[0]]);
    // In a crowd it is dealt a mode like any aiming tower, and what it is dealt the net follows.
    const crowd: MarshalTower[] = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id, def: 'frost', toHer: id, water: true }));
    const p = planMarshal(crowd);
    for (const m of MARSHAL.modes) expect(p.counts[m]).toBeGreaterThan(0);
  });

  test('the raft and the wheel aim at nobody, like the Bell and the Engine', () => {
    const towers: MarshalTower[] = [{ id: 1, def: 'bell', toHer: 1, water: true }, { id: 2, def: 'tide', toHer: 2, water: true }];
    expect(aimless(towers)).toBe(2);
    expect(plan(towers)).toEqual([MARSHAL.idle, MARSHAL.idle]);
  });

  test("a boat set to Strongest nets the strongest enemy in reach, not the first", () => {
    const sim = sandbox();
    const boat = build(sim, 'frost', SEA.x, SEA.z);
    const lead = dummy(sim, 'runner', 10.5), big = dummy(sim, 'brute', 7.5);
    sim.apply({ type: 'SetTargeting', id: boat.id, mode: 'strongest' });
    big.hp = big.maxHp = 2e6;
    run(sim, 0.2);
    expect(big.slows.some((s) => s.src === 'net')).toBe(true);
    expect(lead.slows.length).toBe(0);
  });
});

describe('reefs', () => {
  test("Kanagawa's sea rocks are the map's: each is on open water, clear of the boats, and nothing floats there", () => {
    const def = stageWorld('kanagawa').map;
    const m = new GameMap(def);
    expect(def.reefs!.length).toBeGreaterThan(0);
    for (const [x, z] of def.reefs!) {
      expect(m.tile(x, z)!.type).toBe('WATER');
      expect(m.mooredAt(x, z)).toBe(true);
      expect(m.floatable(x, z, 1)).toBe(false);
      for (const dx of [-1, 0]) for (const dz of [-1, 0]) expect(m.floatable(x + dx, z + dz, 2)).toBe(false);
    }
  });
});

describe('determinism', () => {
  function play(): { sim: Sim; hashes: string[] } {
    const sim = sandbox({ seed: 7 });
    const hashes: string[] = [];
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: SEA.x, z: SEA.z });
    sim.apply({ type: 'PlaceTower', tower: 'frost', x: 8, z: 14 });
    sim.apply({ type: 'PlaceTower', tower: 'bell', x: 9, z: 14 });
    sim.apply({ type: 'PlaceTower', tower: 'tide', x: BAY.x, z: BAY.z });
    sim.apply({ type: 'PlaceTower', tower: 'archer', x: 9, z: 13 });
    for (const t of [...sim.towers]) for (let i = 0; i < 4; i++) sim.apply({ type: 'Upgrade', id: t.id });
    sim.apply({ type: 'StartWave' });
    for (let i = 0; i < 60 * 60 && sim.waveIndex < 2; i++) {
      if (sim.phase === 'between') sim.apply({ type: 'StartWave' });
      sim.step();
      if (i % 300 === 0) hashes.push(sim.hash());
    }
    return { sim, hashes };
  }

  test('the same commands give the same run, water forms and all', () => {
    const a = play(), b = play();
    expect(a.hashes.length).toBeGreaterThan(3);
    expect(a.hashes).toEqual(b.hashes);
    expect(a.sim.hash()).toBe(b.sim.hash());
    expect(a.sim.towers.filter((t) => t.water).length).toBe(4);
    expect(a.sim.stats.kills).toBeGreaterThan(0);
  });

  test('a run resumed from a save has its water forms back, as water forms', () => {
    const { sim } = play();
    const snap = JSON.parse(JSON.stringify(sim.snapshot())) as ReturnType<Sim['snapshot']>;
    const back = Sim.restore(snap, { world: sim.world, devEnabled: true });
    expect(back.towers.map((t) => [t.id, t.def, t.x, t.z, t.tier, !!t.water])).toEqual(sim.towers.map((t) => [t.id, t.def, t.x, t.z, t.tier, !!t.water]));
    for (const t of back.towers) expect(t.stats).toEqual(sim.tower(t.id)!.stats);
    expect(back.hash()).toBe(Sim.restore(snap, { world: sim.world, devEnabled: true }).hash());
    // And the two play on identically from the boundary.
    const twin = Sim.restore(snap, { world: sim.world, devEnabled: true });
    for (const s of [back, twin]) { s.apply({ type: 'StartWave' }); for (let i = 0; i < 1200; i++) s.step(); }
    expect(back.hash()).toBe(twin.hash());
  });
});
