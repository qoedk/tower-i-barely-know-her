import { STARTER_TOWERS, TOWER_LIST } from '../../src/data/towers';
import { stageWorld } from '../../src/data/practice';
// The tools take any stage with waves: a campaign world or a bonus stage.
import type { BoostId, DifficultyId, TowerId, UnitKind, PlayId as WorldId } from '../../src/data/types';
import { WORLD_LIST } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { StageConfig } from '../../src/sim/types';

/** A bot looks at the sim and issues the same commands a player could. Called every `BOT_PERIOD` ticks. */
export type Bot = (sim: Sim) => void;
export const BOT_PERIOD = 20;

export interface RunResult {
  world: WorldId; difficulty: DifficultyId; seed: number; won: boolean; lives: number; maxLives: number; wave: number;
  ticks: number; minutes: number; hash: string; towers: { def: TowerId; tier: number; power: string | null }[];
  coinsEarned: number; kills: number; fifthTier: boolean;
  /** Coins paid for towers, upgrades and powers, net of sell refunds. */
  coinsSpent: number;
  /** Enemies that reached Her, per wave (index 0 is wave 1). */
  leaksByWave: number[];
  /** Lives lost in each wave (index 0 is wave 1), and over the whole run to each kind of enemy. */
  livesByWave?: number[];
  livesByKind?: Partial<Record<UnitKind, number>>;
  /** Damage dealt by the towers still standing at the end, summed per tower type. */
  damageByTower: Partial<Record<TowerId, number>>;
  /** True if the run hit the time limit instead of ending; always a bug in a world or a bot. */
  timedOut: boolean;
}

/** Towers a player would own on reaching this world (§7.11); everything on Super Easy, and on a bonus stage (which opens after the last world). */
export function towersFor(worldId: WorldId, difficulty: DifficultyId): TowerId[] {
  if (difficulty === 'superEasy') return TOWER_LIST.map((t) => t.id);
  const out = [...STARTER_TOWERS];
  for (const w of WORLD_LIST) {
    if (w.id === worldId) break;
    out.push(...w.unlocks);
  }
  return out.filter((id) => TOWER_LIST.some((t) => t.id === id));
}

export function makeConfig(
  worldId: WorldId, difficulty: DifficultyId, seed: number, boosts: Partial<Record<BoostId, number>> = {}, towers: TowerId[] = towersFor(worldId, difficulty),
): StageConfig {
  return {
    world: worldId, difficulty, seed, boosts, towers,
    spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: true, endless: false,
  };
}

/** Play one stage headless to victory or defeat, or (for the wave probe) only until `untilWave` waves are done. */
export function runStage(config: StageConfig, bot: Bot, maxMinutes = 40, untilWave = Infinity): RunResult {
  const sim = new Sim(config, { world: stageWorld(config.world), recordEvents: false });
  const limit = maxMinutes * 3600;
  const startCoins = sim.coins;
  const leaksByWave: number[] = [], livesByWave: number[] = [];
  const livesByKind: Partial<Record<UnitKind, number>> = {};
  // The sim reports a leak as an event; listening here keeps the per-kind tally out of the game code.
  const emit = sim.emit.bind(sim);
  sim.emit = (type, s, id, v, ...rest) => {
    if (type === 'leak') {
      const kind = s as UnitKind;
      livesByKind[kind] = (livesByKind[kind] ?? 0) + Math.min(v ?? 0, sim.maxLives);
    }
    emit(type, s, id, v, ...rest);
  };
  let guard = 0, leaks = 0;
  while (sim.phase !== 'victory' && sim.phase !== 'defeat' && sim.waveIndex < untilWave && sim.tick < limit && guard++ < limit * 2) {
    if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
    const wave = sim.waveIndex, lives = sim.lives;
    sim.step();
    if (sim.lives < lives) livesByWave[wave] = (livesByWave[wave] ?? 0) + lives - sim.lives;
    if (sim.stats.leaks !== leaks) {
      leaksByWave[wave] = (leaksByWave[wave] ?? 0) + sim.stats.leaks - leaks;
      leaks = sim.stats.leaks;
    }
  }
  const ended = sim.phase === 'victory' || sim.phase === 'defeat' || sim.waveIndex >= untilWave;
  const waves = sim.waveIndex + (sim.phase === 'victory' ? 0 : 1);
  const damageByTower: Partial<Record<TowerId, number>> = {};
  for (const t of sim.towers) damageByTower[t.def] = (damageByTower[t.def] ?? 0) + t.dealt;
  return {
    coinsSpent: startCoins + sim.stats.coinsEarned - sim.coins, timedOut: !ended, damageByTower,
    leaksByWave: Array.from({ length: waves }, (_, i) => leaksByWave[i] ?? 0),
    livesByWave: Array.from({ length: waves }, (_, i) => livesByWave[i] ?? 0), livesByKind,
    world: config.world as WorldId, difficulty: config.difficulty, seed: config.seed, won: sim.phase === 'victory', lives: sim.lives,
    maxLives: sim.maxLives, wave: sim.waveIndex + (sim.phase === 'victory' ? 0 : 1), ticks: sim.tick, minutes: sim.tick / 3600,
    hash: sim.hash(), towers: sim.towers.map((t) => ({ def: t.def, tier: t.tier, power: t.power })),
    coinsEarned: sim.stats.coinsEarned, kills: sim.stats.kills, fifthTier: sim.towers.some((t) => t.power !== null),
  };
}
