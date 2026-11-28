// Coarse re-tune of one world's two boss knobs in src/data/balance.ts, by bisection with the bots.
//
//   npx tsx tools/balance/tune.ts --world egypt                      10 seeds, default targets
//   npx tsx tools/balance/tune.ts --world egypt --seeds 30 --hard 0.6 --naive 0.4
//
// The mini-boss health is moved until the Competent bot wins Hard at the `--hard` rate (a mini-boss that gets
// through costs all ten lives there), then the boss health until the Naive bot wins Medium at the `--naive` rate.
// It prints the two values and a table of every cell; it does not edit any file. Use it after a map, wave or tower
// change, then confirm with `npm run balance -- --world <id> --bot competent,naive --leaks`.
import { WORLD_BALANCE } from '../../src/data/balance';
import { WORLD_IDS, type DifficultyId, type WorldId } from '../../src/data/types';
import { makeBot, type BotName } from '../sim/bots';
import { makeConfig, runStage } from '../sim/runner';
import { median, MID_CAMPAIGN_BOOSTS } from './stats';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const worldId = arg('world', 'greece') as WorldId;
if (!WORLD_IDS.includes(worldId)) throw new Error(`unknown world ${worldId}`);
const seeds = Number(arg('seeds', '10'));
// Default targets step down through the campaign: Greece is the gentlest, Kanagawa the hardest.
const step = WORLD_IDS.indexOf(worldId) / (WORLD_IDS.length - 1);
const hardTarget = Number(arg('hard', String(0.66 - 0.22 * step)));
const naiveTarget = Number(arg('naive', String(0.42 - 0.2 * step)));
const knobs = WORLD_BALANCE[worldId];
/** Search range for a boss multiplier and the number of halvings (2% of the range at 7). */
const RANGE = [0.3, 8] as const, HALVINGS = 7;

function cell(difficulty: DifficultyId, bot: BotName, boosts = false): { rate: number; lives: number; maxLives: number; minutes: number; leaks: string } {
  const runs = Array.from({ length: seeds }, (_, i) => runStage(makeConfig(worldId, difficulty, i + 1, boosts ? MID_CAMPAIGN_BOOSTS : {}), makeBot(bot, i + 1)));
  const wins = runs.filter((r) => r.won);
  return {
    rate: wins.length / runs.length, lives: median(runs.map((r) => (r.won ? r.lives : 0))), maxLives: runs[0]!.maxLives,
    minutes: wins.length ? median(wins.map((r) => r.minutes)) : NaN,
    leaks: Array.from({ length: 10 }, (_, i) => (runs.reduce((n, r) => n + (r.leaksByWave[i] ?? 0), 0) / runs.length).toFixed(1)).join(' '),
  };
}

/** The win rate falls as the health rises; home in on the health at which it crosses the target. */
function bisect(knob: 'miniBossHealth' | 'bossHealth', difficulty: DifficultyId, bot: BotName, target: number): void {
  let [lo, hi] = RANGE as readonly [number, number];
  for (let i = 0; i < HALVINGS; i++) {
    const mid = (lo + hi) / 2;
    knobs[knob] = mid;
    if (cell(difficulty, bot).rate > target) lo = mid;
    else hi = mid;
  }
  knobs[knob] = Math.round(((lo + hi) / 2) * 100) / 100;
}

// The boss starts low so that it does not decide Hard while the mini-boss is being placed; two rounds settle both.
knobs.bossHealth = 0.5;
for (let round = 0; round < 2; round++) {
  bisect('miniBossHealth', 'hard', 'competent', hardTarget);
  bisect('bossHealth', 'medium', 'naive', naiveTarget);
}
console.log(`${worldId}: miniBossHealth ${knobs.miniBossHealth}, bossHealth ${knobs.bossHealth}  (targets: Hard competent ${Math.round(hardTarget * 100)}%, Medium naive ${Math.round(naiveTarget * 100)}%, ${seeds} seeds)`);
const rows: [DifficultyId, BotName, boolean][] = [
  ['easy', 'competent', false], ['easy', 'naive', false], ['medium', 'competent', false], ['medium', 'naive', false],
  ['hard', 'competent', false], ['hard', 'competent', true], ['hard', 'naive', false],
];
for (const [difficulty, bot, boosts] of rows) {
  const c = cell(difficulty, bot, boosts);
  console.log(
    `${(difficulty + (boosts ? '+boosts' : '')).padEnd(12)} ${bot.padEnd(9)} ${String(Math.round(c.rate * 100)).padStart(3)}%  lives ${c.lives}/${c.maxLives}  ` +
      `${Number.isNaN(c.minutes) ? ' n/a' : c.minutes.toFixed(1)} min  leaks by wave ${c.leaks}`,
  );
}
