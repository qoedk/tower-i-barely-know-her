import { describe, expect, test } from 'vitest';
import { ECONOMY } from '../../src/data/economy';
import { PRACTICE, stageWorld } from '../../src/data/practice';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import { ROLES, TOWER_IDS, type DifficultyId, type PowerChoice, type TowerId } from '../../src/data/types';
import { world } from '../../src/data/worlds';
import { Rng } from '../../src/sim/rng';
import { Sim } from '../../src/sim/sim';
import type { Tower } from '../../src/sim/types';
import { build, run, sandbox, spawn } from './helpers';

/** A free tile that takes this tower, away from the ones already built. */
function spot(sim: Sim, id: TowerId): { x: number; z: number } {
  const tl = sim.map.tiles.find((o) => sim.canPlace(id, o.x, o.z));
  if (!tl) throw new Error('no room');
  return tl;
}
const put = (sim: Sim, id: TowerId, tier = 0, power?: PowerChoice): Tower => {
  const s = spot(sim, id);
  return build(sim, id, s.x, s.z, tier, power);
};
const half = (n: number): number => Math.floor(n * ECONOMY.downgradeRefund);

describe('Downgrade (decision 35)', () => {
  test('the share that comes back lives in the economy data and is a half', () => {
    expect(ECONOMY.downgradeRefund).toBe(0.5);
  });

  test('each tier refunds half of what that tier cost, for every tower and difficulty', () => {
    for (const diff of ['superEasy', 'easy', 'medium', 'hard'] as DifficultyId[])
      for (const id of TOWER_IDS) {
        const sim = sandbox('greece', diff);
        const t = put(sim, id, 4);
        const base = sim.price(TOWERS[id].cost, 'build');
        for (let tier = 4; tier >= 1; tier--) {
          const cost = sim.price(TOWERS[id].upgrades[tier - 1]!.cost, 'upgrade');
          const coins = sim.coins, spent = t.spent;
          expect(sim.downgradeValue(t)).toBe(half(cost));
          expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(true);
          expect(t.tier).toBe(tier - 1);
          expect(sim.coins - coins).toBe(half(cost));
          // The whole step leaves `spent`, so a sale cannot return it a second time.
          expect(spent - t.spent).toBe(cost);
        }
        expect(t.spent).toBe(base);
      }
  }, 60_000);

  test('a tower at tier 0 cannot be downgraded', () => {
    const sim = sandbox();
    const t = put(sim, 'archer');
    const coins = sim.coins;
    expect(sim.canDowngrade(t)).toBe(false);
    expect(sim.downgradeValue(t)).toBe(0);
    expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(false);
    expect(sim.apply({ type: 'Downgrade', id: 9999 })).toBe(false);
    expect(sim.coins).toBe(coins);
    expect(t.tier).toBe(0);
  });

  test('the price that comes back is the price that was paid, not the price today', () => {
    const sim = sandbox('greece', 'medium', 1, { boosts: { cleverHands: 3 } });
    const t = put(sim, 'archer', 1);
    const paid = sim.price(TOWERS.archer.upgrades[0]!.cost, 'upgrade');
    // The boost goes (as if the save were loaded on a profile without it): the refund still follows what was paid.
    sim.config.boosts.cleverHands = 0;
    expect(sim.price(TOWERS.archer.upgrades[0]!.cost, 'upgrade')).toBeGreaterThan(paid);
    expect(sim.downgradeValue(t)).toBe(half(paid));
  });

  test.each(['active', 'alwaysOn'] as const)('the fork is undone first: %s is given up for half its cost and the choice reopens', (choice) => {
    for (const id of TOWER_IDS) {
      const sim = sandbox();
      const t = put(sim, id, 4, choice);
      const cost = sim.price(TOWERS[id].powers[choice].cost, 'upgrade');
      sim.apply({ type: 'SetAutoCast', id: t.id, on: true });
      t.powerCd = t.powerMax = 600;
      const coins = sim.coins, spent = t.spent;
      const count = sim.stats.powersActive + sim.stats.powersAlwaysOn;
      expect(sim.downgradeValue(t)).toBe(half(cost));
      expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(true);
      expect(t.power).toBeNull();
      expect(t.tier).toBe(4);
      expect(t.autoCast).toBe(false);
      expect(t.powerCd).toBe(0);
      expect(t.powerMax).toBe(0);
      expect(sim.coins - coins).toBe(half(cost));
      expect(spent - t.spent).toBe(cost);
      expect(sim.stats.powersActive + sim.stats.powersAlwaysOn).toBe(count - 1);
      // The fork is open again: the other power can be chosen, at full price.
      const other: PowerChoice = choice === 'active' ? 'alwaysOn' : 'active';
      expect(sim.nextCost(t, other)).toBe(sim.price(TOWERS[id].powers[other].cost, 'upgrade'));
      expect(sim.apply({ type: 'ChoosePower', id: t.id, choice: other })).toBe(true);
      expect(t.power).toBe(other);
      // And the next step back after giving up a power is tier 4, at tier 4's price.
      sim.apply({ type: 'Downgrade', id: t.id });
      expect(sim.downgradeValue(t)).toBe(half(sim.price(TOWERS[id].upgrades[3]!.cost, 'upgrade')));
    }
  }, 60_000);

  test('a power in mid-use ends cleanly when it is given up', () => {
    // Mountainfall leaves a boulder on the road and Rubble Fields leave rubble: both go with the power.
    const sim = sandbox();
    const cat = put(sim, 'catapult', 4, 'alwaysOn');
    spawn(sim, 'brute', 3);
    for (let i = 0; i < 20; i++) spawn(sim, 'soldier', 2 + i * 0.3);
    run(sim, 12);
    sim.zones.push({ id: 99999, kind: 'rubble', owner: cat.id, x: 1, z: 1, r: 1, until: sim.tick + 600, slow: 0.3, dps: 1, a: 0 });
    cat.s.rolling = 1;
    sim.apply({ type: 'Downgrade', id: cat.id });
    expect(cat.s).toEqual({});
    run(sim, 0.05);
    expect(sim.zones.filter((zn) => zn.owner === cat.id)).toHaveLength(0);
    // A Grand Peal stops ringing when its bell gives the power up, and nothing auto-casts any more.
    const bell = put(sim, 'bell', 4, 'active');
    sim.apply({ type: 'SetAutoCast', id: bell.id, on: true });
    expect(sim.apply({ type: 'UsePower', id: bell.id })).toBe(true);
    expect(sim.g.grandPealUntil).toBeGreaterThan(sim.tick);
    sim.apply({ type: 'Downgrade', id: bell.id });
    expect(sim.g.grandPealUntil).toBe(0);
    expect(sim.apply({ type: 'UsePower', id: bell.id })).toBe(false);
    const hash = sim.hash();
    run(sim, 20);
    expect(bell.powerCd).toBe(0);
    expect(sim.hash()).not.toBe(hash);
  });

  test('stats, range and behaviour equal those of a fresh tower raised to the same tier', () => {
    for (const id of TOWER_IDS)
      for (let tier = 0; tier <= 4; tier++) {
        const a = sandbox(), b = sandbox();
        const s = spot(a, id);
        const fresh = build(a, id, s.x, s.z, tier);
        const down = build(b, id, s.x, s.z, 4, 'alwaysOn');
        for (let i = 0; i < 5 - tier; i++) b.apply({ type: 'Downgrade', id: down.id });
        expect(down.tier).toBe(tier);
        expect(down.power).toBeNull();
        expect(down.stats).toEqual(fresh.stats);
        expect(b.towerRange(down)).toBe(a.towerRange(fresh));
        expect(b.nextCost(down)).toBe(a.nextCost(fresh));
        expect(down.spent).toBe(fresh.spent);
        expect(down.paid).toEqual(fresh.paid);
        // The same road, the same enemies: the two towers then do exactly the same thing.
        for (const sim of [a, b]) {
          for (let i = 0; i < 6; i++) spawn(sim, i % 2 ? 'soldier' : 'runner', 1 + i);
          run(sim, 8);
        }
        expect(b.enemies.map((e) => [e.kind, e.hp, e.dist])).toEqual(a.enemies.map((e) => [e.kind, e.hp, e.dist]));
        expect(Math.round(down.dealt * 1000)).toBe(Math.round(fresh.dealt * 1000));
      }
  }, 60_000);

  test('what a tier granted is taken away with it: aura size and bonuses, extra targets, extra reach', () => {
    const sim = sandbox();
    const bell = put(sim, 'bell', 3);
    expect(bell.stats.aura).toBe(TOWERS.bell.upgrades[2]!.set.aura);
    const wide = sim.towerRange(bell, bell.stats.aura);
    sim.apply({ type: 'Downgrade', id: bell.id });
    expect(bell.stats.aura).toBe(TOWERS.bell.base.aura);
    expect(bell.stats.rangeBonus).toBe(0);
    expect(sim.towerRange(bell, bell.stats.aura)).toBeLessThan(wide);
    const archer = put(sim, 'archer', 2);
    expect(archer.stats.arrows).toBe(2);
    sim.apply({ type: 'Downgrade', id: archer.id });
    expect(archer.stats.arrows).toBe(1);
  });

  test('no order of upgrades, downgrades and sales ever makes coins: 1,000 random sequences', () => {
    const rng = new Rng(20261129);
    const diffs: DifficultyId[] = ['superEasy', 'easy', 'medium', 'hard'];
    for (let round = 0; round < 1000; round++) {
      const sim = new Sim(
        {
          world: 'greece', difficulty: diffs[round % 4]!, seed: round + 1, boosts: round % 3 === 0 ? { kindRefunds: 3, cleverHands: 2, bargainBuilder: 1 } : {},
          towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false, autoStart: false, endless: false,
        },
        { world: world('greece') },
      );
      sim.coins = 5000 + Math.floor(rng.next() * 5000);
      // Some rounds are played in a wave (sales return a share), the rest while preparing (sales return everything).
      if (round % 2) sim.phase = 'wave';
      const start = sim.coins;
      for (let step = 0; step < 40; step++) {
        const roll = rng.next();
        const t = sim.towers.length ? sim.towers[Math.floor(rng.next() * sim.towers.length)]! : undefined;
        if (!t || roll < 0.15) {
          const id = TOWER_IDS[Math.floor(rng.next() * TOWER_IDS.length)]!;
          const tl = sim.map.tiles.find((o) => sim.canPlace(id, o.x, o.z));
          if (tl) sim.apply({ type: 'PlaceTower', tower: id, x: tl.x, z: tl.z });
        } else if (roll < 0.5) sim.apply(t.tier < 4 ? { type: 'Upgrade', id: t.id } : { type: 'ChoosePower', id: t.id, choice: rng.next() < 0.5 ? 'active' : 'alwaysOn' });
        else if (roll < 0.9) sim.apply({ type: 'Downgrade', id: t.id });
        else sim.apply({ type: 'Sell', id: t.id });
        // Everything a tower holds is what was paid into it and not yet handed back.
        for (const o of sim.towers) {
          expect(o.spent).toBeGreaterThanOrEqual(sim.price(TOWERS[o.def].cost, 'build'));
          expect(o.spent).toBe(sim.price(TOWERS[o.def].cost, 'build') + (o.paid ?? []).reduce((n, v) => n + (v ?? 0), 0));
        }
        // Even cashing in every tower this instant could not put the purse above where it started.
        expect(sim.coins + sim.towers.reduce((n, o) => n + sim.sellValue(o), 0)).toBeLessThanOrEqual(start);
      }
      for (const o of [...sim.towers]) sim.apply({ type: 'Sell', id: o.id });
      expect(sim.coins).toBeLessThanOrEqual(start);
    }
  }, 60_000);

  test('a snapshot keeps what was paid, restores to the same refunds, and a snapshot between two bulk steps is valid', () => {
    const sim = sandbox('greece', 'medium', 1, { boosts: { cleverHands: 2 } });
    const a = put(sim, 'archer', 3), b = put(sim, 'sun', 4, 'active'), c = put(sim, 'bell', 2);
    // Half-way through a bulk downgrade: one tower done, two to go.
    sim.apply({ type: 'Downgrade', id: a.id });
    const snap = JSON.parse(JSON.stringify(sim.snapshot())) as ReturnType<Sim['snapshot']>;
    const back = Sim.restore(snap, { world: world('greece') });
    back.coins = sim.coins;
    for (const t of [a, b, c]) {
      const r = back.tower(t.id)!;
      expect([r.tier, r.power, r.spent, r.paid]).toEqual([t.tier, t.power, t.spent, t.paid]);
      expect(r.stats).toEqual(t.stats);
      expect(back.downgradeValue(r)).toBe(sim.downgradeValue(t));
    }
    for (const s of [sim, back]) for (const t of [b, c]) s.apply({ type: 'Downgrade', id: t.id });
    expect(back.coins).toBe(sim.coins);
    expect(back.hash()).toBe(sim.hash());
    expect(JSON.stringify(back.snapshot().towers)).toBe(JSON.stringify(sim.snapshot().towers));
  });

  test('a save from before downgrading existed refunds at today\'s prices and never more than was spent', () => {
    const sim = sandbox();
    const t = put(sim, 'archer', 2);
    const snap = JSON.parse(JSON.stringify(sim.snapshot())) as ReturnType<Sim['snapshot']>;
    for (const s of snap.towers) delete s.paid;
    const back = Sim.restore(snap, { world: world('greece') });
    const r = back.tower(t.id)!;
    expect(back.downgradeValue(r)).toBe(half(back.price(TOWERS.archer.upgrades[1]!.cost, 'upgrade')));
    r.spent = 10;
    expect(back.downgradeValue(r)).toBe(half(10));
    back.apply({ type: 'Downgrade', id: r.id });
    expect(r.spent).toBe(0);
  });

  test('deterministic: the same commands give the same hash, with downgrades among them', () => {
    const play = (): string => {
      const sim = sandbox('egypt', 'medium', 5);
      const a = put(sim, 'archer', 4, 'active'), b = put(sim, 'frost', 3);
      sim.apply({ type: 'StartWave' });
      run(sim, 20);
      sim.apply({ type: 'Downgrade', id: a.id });
      sim.apply({ type: 'Downgrade', id: b.id });
      run(sim, 20);
      sim.apply({ type: 'ChoosePower', id: a.id, choice: 'alwaysOn' });
      run(sim, 20);
      return sim.hash();
    };
    expect(play()).toBe(play());
  });

  test('in the Training Ground a downgrade is free and returns nothing', () => {
    const sim = new Sim(
      {
        world: 'training', difficulty: PRACTICE.difficulty, seed: 7, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: [], champion: false,
        autoStart: false, endless: false, practice: { roles: [...ROLES], toughness: 'normal' },
      },
      { world: stageWorld('training') },
    );
    const t = put(sim, 'archer', 4, 'active');
    expect(sim.downgradeValue(t)).toBe(0);
    for (let i = 0; i < 5; i++) {
      expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(true);
      expect(sim.coins).toBe(PRACTICE.coins);
    }
    expect(t.tier).toBe(0);
    expect(sim.apply({ type: 'Downgrade', id: t.id })).toBe(false);
  });
});
