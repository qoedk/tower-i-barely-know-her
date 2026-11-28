import { STARTER_TOWERS, TOWER_LIST } from '../../src/data/towers';
import type { BoostId, DifficultyId, TowerId, WorldId } from '../../src/data/types';
import { WORLD_LIST, world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { StageConfig } from '../../src/sim/types';

/** A bot looks at the sim and issues the same commands a player could. Called every `BOT_PERIOD` ticks. */
export type Bot = (sim: Sim) => void;
export const BOT_PERIOD = 20;

export interface RunResult {
  world: WorldId; difficulty: DifficultyId; seed: number; won: boolean; lives: number; maxLives: number; wave: number;
  ticks: number; minutes: number; hash: string; towers: { def: TowerId; tier: number; power: string | null }[];
  coinsEarned: number; kills: number; fifthTier: boolean;
}

/** Towers a player would own on reaching this world (§7.11); everything on Super Easy. */
export function towersFor(worldId: WorldId, difficulty: DifficultyId): TowerId[] {
  if (difficulty === 'superEasy') return TOWER_LIST.map((t) => t.id);
  const out = [...STARTER_TOWERS];
  for (const w of WORLD_LIST) {
    if (w.id === worldId) break;
    out.push(...w.unlocks);
  }
  return out.filter((id) => TOWER_LIST.some((t) => t.id === id));
}

export function makeConfig(worldId: WorldId, difficulty: DifficultyId, seed: number, boosts: Partial<Record<BoostId, number>> = {}): StageConfig {
  return {
    world: worldId, difficulty, seed, boosts, towers: towersFor(worldId, difficulty),
    spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: true, endless: false,
  };
}

/** Play one stage headless to victory or defeat. */
export function runStage(config: StageConfig, bot: Bot, maxMinutes = 40): RunResult {
  const sim = new Sim(config, { world: world(config.world), recordEvents: false });
  const limit = maxMinutes * 3600;
  let guard = 0;
  while (sim.phase !== 'victory' && sim.phase !== 'defeat' && sim.tick < limit && guard++ < limit * 2) {
    if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
    sim.step();
  }
  return {
    world: config.world, difficulty: config.difficulty, seed: config.seed, won: sim.phase === 'victory', lives: sim.lives,
    maxLives: sim.maxLives, wave: sim.waveIndex + (sim.phase === 'victory' ? 0 : 1), ticks: sim.tick, minutes: sim.tick / 3600,
    hash: sim.hash(), towers: sim.towers.map((t) => ({ def: t.def, tier: t.tier, power: t.power })),
    coinsEarned: sim.stats.coinsEarned, kills: sim.stats.kills, fifthTier: sim.towers.some((t) => t.power !== null),
  };
}
