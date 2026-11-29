// How strong is a defence at each wave? For every ordinary wave of a world this finds, by bisection, the health
// multiplier on that wave alone at which the Competent bot starts to lose lives in it, and shows what the Naive
// bot loses at the same value. Use it to shape `WAVE_SCALING.healthByWave` and a world's wave list: a wave whose
// threshold is far above 1 is a wave nobody notices.
//
//   npx tsx tools/balance/probe.ts --world norse [--seeds 12] [--lives 1.5] [--difficulty medium]
//
// It prints a table and edits nothing.
import { WAVE_SCALING } from '../../src/data/enemies';
import { BONUS_IDS, WORLD_IDS, type DifficultyId, type PlayId as WorldId } from '../../src/data/types';
import { makeBot, type BotName } from '../sim/bots';
import { makeConfig, runStage } from '../sim/runner';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const worldId = arg('world', 'greece') as WorldId;
if (!([...WORLD_IDS, ...BONUS_IDS] as string[]).includes(worldId)) throw new Error(`unknown world ${worldId}`);
const seeds = Number(arg('seeds', '12'));
const target = Number(arg('lives', '1.5'));
const difficulty = arg('difficulty', 'medium') as DifficultyId;
const base = [...WAVE_SCALING.healthByWave];

/** Mean lives lost in wave `w` (0-based) with that wave's health at `mul` times its present value. */
function lost(bot: BotName, w: number, mul: number): number {
  WAVE_SCALING.healthByWave[w] = base[w]! * mul;
  let sum = 0;
  for (let seed = 1; seed <= seeds; seed++) sum += runStage(makeConfig(worldId, difficulty, seed), makeBot(bot, seed), 40, w + 1).livesByWave?.[w] ?? 0;
  WAVE_SCALING.healthByWave[w] = base[w]!;
  return sum / seeds;
}

console.log(`${worldId} on ${difficulty}, ${seeds} seeds: multiplier on one wave's health at which Competent loses about ${target} lives in it`);
for (let w = 0; w < 9; w++) {
  if (w === 4) continue;
  let lo = 0.5, hi = 12;
  for (let i = 0; i < 7; i++) {
    const mid = Math.sqrt(lo * hi);
    if (lost('competent', w, mid) > target) hi = mid;
    else lo = mid;
  }
  const mul = Math.sqrt(lo * hi);
  console.log(`wave ${w + 1}: x${mul.toFixed(2)} (table value ${(base[w]! * mul).toFixed(2)})  competent ${lost('competent', w, mul).toFixed(1)}  naive ${lost('naive', w, mul).toFixed(1)}  naive now ${lost('naive', w, 1).toFixed(1)}`);
}
