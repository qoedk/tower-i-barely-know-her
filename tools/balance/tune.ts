// Coarse re-tune of one world's knobs in src/data/balance.ts, by bisection with the bots.
//
//   bun tools/balance/tune.ts --world egypt                      16 seeds, default targets
//   bun tools/balance/tune.ts --world egypt --seeds 30 --lives 1.5 --mini 0.4 --margin 0.8
//   bun tools/balance/tune.ts --world egypt --only boss          keep the file's other values
//
// Three steps, each on Medium (decision 29):
//   1. `bruteHealth`: raised until the Competent bot loses about `--lives` lives over waves 6 to 9, nearly all of
//      them to Brutes. This is what makes a good player bleed a little instead of finishing on 20 of 20.
//   2. `miniBossHealth`: raised until the Naive bot lets the mini-boss through in `--mini` of its runs.
//   3. `bossHealth`: first the health at which the Competent bot starts to lose the boss fight (wins under
//      `--edge`); the boss may not come nearer to that cliff than `--margin`. Below it, the health at which the
//      Naive bot wins Medium at the `--naive` rate.
// It prints the values and a table of every cell; it does not edit any file. Use it after a map, wave or tower
// change, then confirm with `bun run balance --world <id> --bot competent,naive --leaks`.
import { stageBalance, stageTier } from '../../src/data/balance';
import { BONUS_IDS, WORLD_IDS, type DifficultyId, type PlayId as WorldId } from '../../src/data/types';
import { makeBot, type BotName } from '../sim/bots';
import { makeConfig, runStage, type RunResult } from '../sim/runner';
import { median, MID_CAMPAIGN_BOOSTS } from './stats';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const worldId = arg('world', 'greece') as WorldId;
if (!([...WORLD_IDS, ...BONUS_IDS] as string[]).includes(worldId)) throw new Error(`unknown world ${worldId}`);
const seeds = Number(arg('seeds', '16'));
// A bonus stage is tuned as the campaign world whose tier it shares.
const step = stageTier(worldId) / (WORLD_IDS.length - 1);
// Both targets step through the campaign: Greece is the gentlest, Kanagawa the hardest.
const livesTarget = Number(arg('lives', String(4 + 3 * step)));
const miniTarget = Number(arg('mini', '0.5'));
const edge = Number(arg('edge', '0.85'));
const margin = Number(arg('margin', '0.85'));
/** The boss is never set below this share of the cliff: a boss a casual player cannot reach is no reason to gut it. */
const floor = Number(arg('floor', '0.45'));
// The Naive target steps down through the campaign: Greece is the gentlest, Kanagawa the hardest.
const naiveTarget = Number(arg('naive', String(0.45 - 0.15 * step)));
const only = arg('only', 'brute,mini,boss').split(',');
const knobs = stageBalance(worldId)!;
// The ranges below reach past the row's own value, so a world tuned far from 1 can still be bisected.
const HALVINGS = 8;

function runs(difficulty: DifficultyId, bot: BotName, boosts = false, untilWave = Infinity): RunResult[] {
  return Array.from({ length: seeds }, (_, i) => runStage(makeConfig(worldId, difficulty, i + 1, boosts ? MID_CAMPAIGN_BOOSTS : {}), makeBot(bot, i + 1), 40, untilWave));
}
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);

/** Geometric bisection: `tooHard(value)` is true when the knob should come down. */
function bisect(lo: number, hi: number, set: (v: number) => void, tooHard: () => boolean): number {
  for (let i = 0; i < HALVINGS; i++) {
    const mid = Math.sqrt(lo * hi);
    set(mid);
    if (tooHard()) hi = mid;
    else lo = mid;
  }
  const v = Math.round(Math.sqrt(lo * hi) * 100) / 100;
  set(v);
  return v;
}

if (only.includes('brute'))
  bisect(Math.min(0.5, knobs.bruteHealth / 4), Math.max(24, knobs.bruteHealth * 3), (v) => { knobs.bruteHealth = v; }, () => mean(runs('medium', 'competent', false, 9).map((r) => (r.livesByWave ?? []).slice(5, 9).reduce((a, b) => a + b, 0))) > livesTarget);
if (only.includes('mini'))
  bisect(0.3, Math.max(8, knobs.miniBossHealth * 3), (v) => { knobs.miniBossHealth = v; }, () => {
    const reached = runs('medium', 'naive', false, 5).filter((r) => r.wave >= 5 && (r.won || r.lives > 0 || (r.livesByKind?.miniBoss ?? 0) > 0));
    return mean(reached.map((r) => ((r.livesByKind?.miniBoss ?? 0) > 0 ? 1 : 0))) > miniTarget;
  });
if (only.includes('boss')) {
  const cliff = bisect(0.3, Math.max(12, knobs.bossHealth * 3), (v) => { knobs.bossHealth = v; }, () => mean(runs('medium', 'competent').map((r) => (r.won ? 1 : 0))) < edge);
  // Below the cliff, the boss is set by the casual player: the Naive bot should win Medium at the `--naive` rate.
  bisect(cliff * floor, cliff * margin, (v) => { knobs.bossHealth = v; }, () => mean(runs('medium', 'naive').map((r) => (r.won ? 1 : 0))) < naiveTarget);
  console.log(`boss cliff (Competent on Medium under ${Math.round(edge * 100)}%) at ${cliff}; margin ${margin}`);
}
console.log(`${worldId}: bruteHealth ${knobs.bruteHealth}, miniBossHealth ${knobs.miniBossHealth}, bossHealth ${knobs.bossHealth}  (${seeds} seeds)`);

const rows: [DifficultyId, BotName, boolean][] = [
  ['easy', 'competent', false], ['easy', 'naive', false], ['medium', 'competent', false], ['medium', 'naive', false],
  ['hard', 'competent', false], ['hard', 'competent', true], ['hard', 'naive', false],
];
for (const [difficulty, bot, boosts] of rows) {
  const all = runs(difficulty, bot, boosts);
  const wins = all.filter((r) => r.won);
  const by = (pick: (r: RunResult) => number[] | undefined): string => Array.from({ length: 10 }, (_, i) => mean(all.map((r) => pick(r)?.[i] ?? 0)).toFixed(1)).join(' ');
  console.log(
    `${(difficulty + (boosts ? '+boosts' : '')).padEnd(12)} ${bot.padEnd(9)} ${String(Math.round((wins.length / all.length) * 100)).padStart(3)}%  ` +
      `lives ${median(all.map((r) => (r.won ? r.lives : 0)))}/${all[0]!.maxLives}  ${wins.length ? median(wins.map((r) => r.minutes)).toFixed(1) : ' n/a'} min  lives lost by wave ${by((r) => r.livesByWave)}`,
  );
}
