import { describe, expect, test } from 'vitest';
import { WORLD_BALANCE } from '../../src/data/balance';
import { DIFFICULTY } from '../../src/data/difficulty';
import { BOOSTS, coinScale, ECONOMY, startCoins, WORLD_ECONOMY } from '../../src/data/economy';
import { ENEMIES, WAVE_SCALING, WORLD_SCALING, worldGrowth } from '../../src/data/enemies';
import { TOWERS } from '../../src/data/towers';
import { WORLD_IDS, type DifficultyId, type WorldId } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';
import { world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import { makeConfig } from '../../tools/sim/runner';
import { build, run, sandbox, spawn } from './helpers';

const fresh = (w: WorldId, d: DifficultyId, boosts = {}): Sim => new Sim(makeConfig(w, d, 1, boosts), { world: world(w) });

describe('coins keep pace with the worlds (decision 17)', () => {
  test('the starting purse compounds per world and Greece keeps the difficulty table', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) expect(fresh('greece', d).coins).toBe(DIFFICULTY[d].startCoins);
    let last = 0;
    for (const [i, w] of WORLD_IDS.entries()) {
      // A world that is named but not yet built (decision 44) has no stage to open.
      if (!WORLDS[w]) continue;
      const coins = fresh(w, 'medium').coins;
      expect(coins).toBe(startCoins(DIFFICULTY.medium, i));
      expect(coins % WORLD_ECONOMY.startCoinsRoundTo).toBe(0);
      expect(coins / DIFFICULTY.medium.startCoins).toBeCloseTo(coinScale('startCoins', i), 1);
      expect(coinScale('startCoins', i)).toBeGreaterThanOrEqual(worldGrowth(i, WORLD_ECONOMY.startCoins));
      expect(coins).toBeGreaterThan(last);
      last = coins;
    }
  });
  test('Deep Pockets applies on top of the scaled purse', () => {
    const base = fresh('norse', 'medium').coins;
    expect(fresh('norse', 'medium', { deepPockets: 3 }).coins).toBe(Math.round(base * (1 + BOOSTS.deepPockets.values[2]!)));
  });
  test('a kill pays the role bounty scaled to the world, so coins per point of health stay level', () => {
    const paid = (w: WorldId): { coins: number; hp: number } => {
      const sim = sandbox(w);
      const e = spawn(sim, 'soldier');
      const before = sim.coins, hp = e.maxHp;
      sim.kill(e, null);
      return { coins: sim.coins - before, hp };
    };
    const greece = paid('greece'), japan = paid('japan');
    expect(greece.coins).toBe(ENEMIES.soldier.bounty);
    expect(japan.coins).toBe(Math.round(ENEMIES.soldier.bounty * coinScale('bounty', 5)));
    // Health and bounty grow at the same rate (within the rounding of a single coin).
    expect(WORLD_ECONOMY.bounty).toBe(WORLD_SCALING.health);
    expect(japan.coins / japan.hp).toBeCloseTo(greece.coins / greece.hp, 1);
  });
  test('the wave bonus and the Bell Tower takings scale with the world', () => {
    const cleared = (w: WorldId, bell: boolean): number => {
      const sim = sandbox(w);
      if (bell) {
        const spot = [...Array(sim.map.depth * sim.map.width).keys()].map((k) => ({ x: k % sim.map.width, z: Math.floor(k / sim.map.width) })).find((s) => sim.canPlace('bell', s.x, s.z))!;
        build(sim, 'bell', spot.x, spot.z);
      }
      sim.apply({ type: 'StartWave' });
      run(sim, ECONOMY.countdownSeconds + 1);
      const before = sim.coins;
      sim.apply({ type: 'Dev', action: 'skipWave' });
      run(sim, 0.1);
      expect(sim.waveIndex).toBe(1);
      return sim.coins - before;
    };
    const bonus = ECONOMY.waveBonusBase + ECONOMY.waveBonusPerWave;
    expect(cleared('greece', false)).toBe(bonus);
    expect(cleared('china', false)).toBe(Math.round(bonus * coinScale('waveBonus', 4)));
    expect(cleared('china', true) - cleared('china', false)).toBe(Math.round(TOWERS.bell.base.coins! * coinScale('waveBonus', 4)));
    expect(cleared('greece', true) - cleared('greece', false)).toBe(TOWERS.bell.base.coins);
  });
});

describe('enemies toughen through the stage', () => {
  test('the five roles gain health wave by wave; bosses do not', () => {
    const hp = (wave: number, kind: 'soldier' | 'brute' | 'miniBoss' | 'boss'): number => {
      const sim = sandbox('greece');
      sim.apply({ type: 'Dev', action: 'jumpWave', n: wave });
      return spawn(sim, kind).maxHp;
    };
    expect(hp(1, 'soldier')).toBe(ENEMIES.soldier.health);
    expect(hp(4, 'soldier')).toBeCloseTo(ENEMIES.soldier.health * WAVE_SCALING.healthByWave[3]!);
    expect(hp(10, 'brute')).toBeCloseTo(ENEMIES.brute.health * WAVE_SCALING.healthByWave[9]! * WORLD_BALANCE.greece.lateHealth[3] * WORLD_BALANCE.greece.bruteHealth);
    expect(hp(5, 'miniBoss')).toBeCloseTo(hp(1, 'miniBoss'));
    expect(hp(10, 'boss')).toBeCloseTo(hp(1, 'boss'));
  });
  test('Hard scales the mini-boss and the boss by their own multipliers', () => {
    const hard = sandbox('greece', 'hard'), medium = sandbox('greece', 'medium');
    expect(DIFFICULTY.hard.miniBossHealth).toBeDefined();
    expect(spawn(hard, 'miniBoss').maxHp / spawn(medium, 'miniBoss').maxHp).toBeCloseTo(DIFFICULTY.hard.miniBossHealth!);
    expect(spawn(hard, 'boss').maxHp / spawn(medium, 'boss').maxHp).toBeCloseTo(DIFFICULTY.hard.bossHealth);
    // Where no mini-boss multiplier is given, the boss multiplier covers both.
    const easy = sandbox('greece', 'easy');
    expect(DIFFICULTY.easy.miniBossHealth).toBeUndefined();
    expect(spawn(easy, 'miniBoss').maxHp / spawn(medium, 'miniBoss').maxHp).toBeCloseTo(DIFFICULTY.easy.bossHealth);
  });
});

describe('dread has its own field', () => {
  test("the Nian's dread and a tower's own timed rate boost multiply instead of overwriting each other", () => {
    const sim = sandbox('china');
    const near = build(sim, 'archer', 3, 11), far = build(sim, 'archer', 18, 11);
    const nian = spawn(sim, 'boss', 0);
    run(sim, 3.1);
    nian.dist = 2;
    sim.map.posAt(nian.route, nian.dist, nian);
    for (const t of [near, far]) {
      t.rateMul = 2;
      t.rateMulUntil = sim.tick + 600;
    }
    run(sim, 0.05);
    const dread = world('china').boss.abilities.find((a) => a.type === 'dread')!.params.rate!;
    expect(near.rateMul).toBe(2);
    expect(sim.towerRate(far)).toBeCloseTo(2);
    expect(sim.towerRate(near)).toBeCloseTo(2 * dread);
    // Out of his reach the dread lapses within two ticks and the boost is untouched.
    nian.dist = 30;
    sim.map.posAt(nian.route, nian.dist, nian);
    run(sim, 0.1);
    expect(sim.towerRate(near)).toBeCloseTo(2);
  });
});
