// npm run balance: the three bots of §22.3 across every registered world, difficulty and seed, in parallel.
//
//   npm run balance                                   10 seeds, every world × difficulty × bot, report in docs/balance/
//   npm run balance -- --seeds 50 --pairs             the final tables, with the paired superpower runs
//   npm run balance -- --world greece --difficulty medium,hard --bot competent --seeds 20 --name greece-check
//   npm run balance -- --towers all                   every tower unlocked in every world (for the usage bands)
//   npm run balance -- --smoke                        CI: Competent on Medium, fails only on a gross regression
//
// Other flags: --seed-start <n> (default 1), --jobs <n> worker processes, --out <dir>, --no-write, --min-win <0..1>,
// --set balance.egypt.bossHealth=3,difficulty.hard.enemyHealth=1.2 (what-if overrides for this run only; roots are
// balance, difficulty, economy, worldEconomy, waveScaling, favour, enemies, towers, worlds),
// --leaks (mean wave reached and leaks per wave under each row), --usage (tower usage and damage share under each row).
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BONUS_BALANCE, WORLD_BALANCE } from '../../src/data/balance';
import { DIFFICULTY } from '../../src/data/difficulty';
import { ECONOMY, FAVOUR, WORLD_ECONOMY } from '../../src/data/economy';
import { ENEMIES, WAVE_SCALING } from '../../src/data/enemies';
import { TOWER_LIST, TOWERS } from '../../src/data/towers';
import { BONUS_IDS, DIFFICULTIES, type DifficultyId, type PowerChoice, type TowerId, type PlayId as WorldId } from '../../src/data/types';
import { WORLD_LIST, WORLDS } from '../../src/data/worlds';
import { BOT_NAMES, makeBot, type BotName } from '../sim/bots';
import { makeConfig, runStage, towersFor, type RunResult } from '../sim/runner';
import {
  checkBands, MID_CAMPAIGN_BOOSTS, renderMarkdown, summarise, summarisePairs, type CellKey, type PairSummary, type Report, type Variant,
} from './stats';

interface Job extends CellKey { seeds: number[]; allTowers: boolean; force?: { tower: TowerId; choice: PowerChoice } }
interface Done { job: Job; runs: RunResult[] }

const ALL_TOWERS = TOWER_LIST.map((t) => t.id);

function runJob(job: Job): RunResult[] {
  const boosts = job.variant === 'boosts' ? MID_CAMPAIGN_BOOSTS : {};
  const towers = job.allTowers ? ALL_TOWERS : towersFor(job.world, job.difficulty);
  return job.seeds.map((seed) => runStage(makeConfig(job.world, job.difficulty, seed, boosts, towers), makeBot(job.bot, seed, { force: job.force })));
}

/** Run jobs on a pool of child processes; tsx's loader flags are inherited through execArgv. */
function runAll(jobs: Job[], workers: number, onDone: (done: number) => void): Promise<Done[]> {
  if (workers <= 1) return Promise.resolve(jobs.map((job, i) => { const d = { job, runs: runJob(job) }; onDone(i + 1); return d; }));
  return new Promise((ok, fail) => {
    const out: Done[] = [];
    const queue = jobs.map((job, i) => ({ job, i }));
    let live = 0, finished = 0, failed = false;
    const spawn = (): void => {
      const child = fork(fileURLToPath(import.meta.url), ['--child', '--set', arg('set', '')], { execArgv: process.execArgv });
      live++;
      const next = (): void => {
        const item = queue.shift();
        if (item) child.send(item);
        else child.disconnect();
      };
      child.on('message', (m: { i: number; runs?: RunResult[]; error?: string }) => {
        if (m.error) { failed = true; child.kill(); fail(new Error(m.error)); return; }
        out[m.i] = { job: jobs[m.i]!, runs: m.runs! };
        onDone(++finished);
        next();
      });
      child.on('exit', (code) => {
        live--;
        if (failed) return;
        if (code) { failed = true; fail(new Error(`balance worker exited with code ${code}`)); } else if (live === 0) ok(out);
      });
      next();
    };
    for (let i = 0; i < Math.min(workers, jobs.length); i++) spawn();
  });
}

function childMain(): void {
  process.on('message', (m: { job: Job; i: number }) => {
    try {
      process.send!({ i: m.i, runs: runJob(m.job) });
    } catch (e) {
      process.send!({ i: m.i, error: `${m.job.world}/${m.job.difficulty}/${m.job.bot}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}` });
    }
  });
}

/** Roots that `--set` may reach into. The data objects are plain and mutable, so an override is just an assignment. */
const SETTABLE: Record<string, unknown> = { balance: { ...WORLD_BALANCE, ...BONUS_BALANCE }, difficulty: DIFFICULTY, economy: ECONOMY, worldEconomy: WORLD_ECONOMY, favour: FAVOUR, enemies: ENEMIES, waveScaling: WAVE_SCALING, towers: TOWERS, worlds: WORLDS };

/**
 * Apply `--set a.b.c=1.2,d.e=3` to the loaded data for this process only: a what-if run without editing a file.
 * Every segment must already exist and the leaf must be a number, so a typo fails loudly.
 */
function applyOverrides(spec: string): void {
  for (const pair of spec.split(',').map((p) => p.trim()).filter(Boolean)) {
    const [path, raw] = pair.split('=');
    const keys = (path ?? '').split('.');
    const value = Number(raw);
    let node: unknown = SETTABLE;
    for (const k of keys.slice(0, -1)) node = (node as Record<string, unknown> | undefined)?.[k];
    const leaf = keys[keys.length - 1]!;
    const now = (node as Record<string, unknown> | undefined)?.[leaf];
    // A wave group's spacing is optional in the data, so it may be set where it is absent.
    if (!node || Number.isNaN(value) || (typeof now !== 'number' && !(now === undefined && leaf === 'spacing'))) throw new Error(`--set: cannot set ${pair}`);
    (node as Record<string, number>)[leaf] = value;
  }
}

const flag = (name: string): boolean => process.argv.includes(`--${name}`);
const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};

/** Parse a comma list flag against the allowed values; 'all' or absence means every value. */
function list<T extends string>(name: string, allowed: readonly T[]): T[] {
  const raw = arg(name, 'all');
  if (raw === 'all') return [...allowed];
  const picked = raw.split(',').map((s) => s.trim()).filter(Boolean) as T[];
  const bad = picked.filter((p) => !allowed.includes(p));
  if (bad.length) throw new Error(`--${name}: unknown ${bad.join(', ')}. Choose from ${allowed.join(', ')}.`);
  return picked;
}

async function main(): Promise<void> {
  const smoke = flag('smoke');
  // `all` is the campaign, so the report is the seven worlds as before; a bonus stage is asked for by name
  // (`--world paradox`). The smoke gate covers both.
  const registered: WorldId[] = WORLD_LIST.map((w) => w.id);
  const worlds = arg('world', 'all') === 'all' ? [...registered, ...(smoke ? BONUS_IDS : [])] : list<WorldId>('world', [...registered, ...BONUS_IDS]);
  const difficulties = smoke && !flag('difficulty') ? (['medium'] as DifficultyId[]) : list<DifficultyId>('difficulty', DIFFICULTIES);
  const bots = smoke && !flag('bot') ? (['competent'] as BotName[]) : list<BotName>('bot', BOT_NAMES);
  const seeds = Math.max(1, Number(arg('seeds', '10')));
  const seedStart = Number(arg('seed-start', '1'));
  const allTowers = arg('towers', 'campaign') === 'all';
  const workers = Math.max(1, Number(arg('jobs', String(Math.min(8, availableParallelism())))));
  const seedList = Array.from({ length: seeds }, (_, i) => seedStart + i);
  // Small chunks keep every worker busy to the end; a chunk is a few hundred milliseconds of work.
  const chunks: number[][] = [];
  for (let i = 0; i < seedList.length; i += 5) chunks.push(seedList.slice(i, i + 5));

  const jobs: Job[] = [];
  for (const world of worlds)
    for (const difficulty of difficulties)
      for (const bot of bots) {
        const variants: Variant[] = difficulty === 'hard' && bot === 'competent' && !smoke ? ['base', 'boosts'] : ['base'];
        for (const variant of variants) for (const chunk of chunks) jobs.push({ world, difficulty, variant, bot, seeds: chunk, allTowers });
      }
  if (flag('pairs'))
    for (const world of worlds)
      for (const tower of allTowers ? ALL_TOWERS : towersFor(world, 'medium'))
        for (const choice of ['active', 'alwaysOn'] as const)
          for (const chunk of chunks) jobs.push({ world, difficulty: 'medium', variant: 'base', bot: 'competent', seeds: chunk, allTowers, force: { tower, choice } });

  const t0 = performance.now();
  const total = jobs.reduce((n, j) => n + j.seeds.length, 0);
  const tty = process.stderr.isTTY;
  const done = await runAll(jobs, workers, (n) => { if (tty) process.stderr.write(`\r${n}/${jobs.length} jobs`); });
  if (tty) process.stderr.write('\r');

  const cellRuns = new Map<string, { key: CellKey; runs: RunResult[] }>();
  const pairRuns = new Map<string, { world: WorldId; tower: TowerId; active: Map<number, RunResult>; alwaysOn: Map<number, RunResult> }>();
  for (const { job, runs } of done) {
    if (job.force) {
      const k = `${job.world}/${job.force.tower}`;
      const entry = pairRuns.get(k) ?? { world: job.world, tower: job.force.tower, active: new Map(), alwaysOn: new Map() };
      for (const r of runs) entry[job.force.choice].set(r.seed, r);
      pairRuns.set(k, entry);
    } else {
      const k = `${job.world}/${job.difficulty}/${job.variant}/${job.bot}`;
      const entry = cellRuns.get(k) ?? { key: { world: job.world, difficulty: job.difficulty, variant: job.variant, bot: job.bot }, runs: [] };
      entry.runs.push(...runs);
      cellRuns.set(k, entry);
    }
  }
  const cells = [...cellRuns.values()].map((c) => summarise(c.key, c.runs));
  const pairs: PairSummary[] = [...pairRuns.values()].map((p) =>
    summarisePairs(p.world, p.tower, [...p.active.keys()].filter((s) => p.alwaysOn.has(s)).map((s) => ({ active: p.active.get(s)!, alwaysOn: p.alwaysOn.get(s)! }))));
  const report: Report = { seeds, seedStart, towers: allTowers ? 'all' : 'campaign', worlds, difficulties, bots, cells, pairs, bands: checkBands(cells, pairs, ALL_TOWERS, allTowers) };

  for (const c of cells) {
    console.log(
      `${c.world.padEnd(9)} ${(c.difficulty + (c.variant === 'boosts' ? '+boosts' : '')).padEnd(12)} ${c.bot.padEnd(9)} ` +
        `${String(c.wins).padStart(3)}/${c.runs} wins  lives ${c.medianLives.toFixed(1).padStart(5)}/${c.maxLives}  ` +
        `${c.medianMinutes === null ? '  n/a' : c.medianMinutes.toFixed(1).padStart(5)} min  earned ${Math.round(c.meanCoinsEarned)}  spent ${Math.round(c.meanCoinsSpent)}`,
    );
    if (flag('leaks')) console.log(`    wave ${c.meanWaveReached.toFixed(1)}  fifth ${c.fifthTierRate === null ? 'n/a' : Math.round(c.fifthTierRate * 100) + '%'}  leaks ${c.leaksByWave.map((v) => v.toFixed(1)).join(' ')}\n    lives lost by wave ${c.livesByWave.map((v) => v.toFixed(1)).join(' ')}  by kind ${Object.entries(c.livesByKind).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
    if (flag('usage')) console.log(`    ${ALL_TOWERS.filter((id) => c.usage[id]).map((id) => `${id} ${Math.round(c.usage[id]! * 100)}%/${Math.round((c.damageShare[id] ?? 0) * 100)}%`).join('  ')}`);
  }
  const secs = (performance.now() - t0) / 1000;
  console.log(`${total} runs across ${worlds.length} world(s) in ${secs.toFixed(1)}s on ${Math.min(workers, jobs.length)} process(es).`);

  if (!flag('no-write') && (!smoke || flag('out'))) {
    const dir = resolve(arg('out', 'docs/balance'));
    const name = arg('name', 'report');
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, `${name}.md`), renderMarkdown(report, ALL_TOWERS));
    writeFileSync(resolve(dir, `${name}.json`), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`wrote ${resolve(dir, name)}.md and .json`);
  }

  // The gate is deliberately loose (§19.4): a stage that cannot end, or a sensible player who almost never wins.
  const minWin = Number(arg('min-win', smoke ? '0.2' : '0'));
  const gross = cells.filter((c) => c.timeouts > 0 || (c.bot === 'competent' && c.variant === 'base' && c.difficulty !== 'hard' && c.winRate < minWin));
  if (gross.length) {
    for (const c of gross) console.error(`GROSS REGRESSION: ${c.world}/${c.difficulty}/${c.bot} won ${c.wins}/${c.runs}, ${c.timeouts} timed out (minimum win rate ${minWin}).`);
    process.exit(1);
  }
}

applyOverrides(arg('set', ''));
if (process.argv.includes('--child')) childMain();
else main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
