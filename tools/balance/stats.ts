// Pure aggregation and report rendering for the balance runner. No I/O here, so it can be unit-tested.
import type { BoostId, DifficultyId, TowerId, UnitKind, PlayId as WorldId } from '../../src/data/types';
import type { BotName } from '../sim/bots';
import type { RunResult } from '../sim/runner';

/** 'boosts' is the "Hard, mid-campaign boosts" row of §22.3; everything else runs with an empty shop. */
export type Variant = 'base' | 'boosts';

/** A plausible shop for a player halfway through the campaign (about a dozen stars spent), for the Hard row of §22.3. */
export const MID_CAMPAIGN_BOOSTS: Partial<Record<BoostId, number>> = {
  deepPockets: 2, thickWalls: 2, bountyHunter: 1, bargainBuilder: 1, cleverHands: 1, heavyHitters: 1, quickDraw: 1, keenSight: 1,
};

export interface CellKey { world: WorldId; difficulty: DifficultyId; variant: Variant; bot: BotName }

export interface CellSummary extends CellKey {
  runs: number; wins: number; winRate: number; timeouts: number;
  /** Medians over every run; a loss counts as zero lives. */
  medianLives: number; maxLives: number;
  /** Median lives and minutes at 1× over wins only; null when nothing was won. */
  medianLivesInWins: number | null; medianMinutes: number | null;
  meanWaveReached: number; meanCoinsEarned: number; meanCoinsSpent: number;
  /** Mean enemies leaked in each wave, index 0 is wave 1. */
  leaksByWave: number[];
  /** Mean lives lost in each wave, and mean lives lost over a run to each kind of enemy. */
  livesByWave: number[];
  livesByKind: Partial<Record<UnitKind, number>>;
  /** Share of wins that had taken at least one superpower. */
  fifthTierRate: number | null;
  /** Share of runs (and of wins) whose final build includes each tower. */
  usage: Partial<Record<TowerId, number>>;
  usageInWins: Partial<Record<TowerId, number>>;
  /** Each tower's share of all damage dealt by towers standing at the end. */
  damageShare: Partial<Record<TowerId, number>>;
}

export interface PairSummary {
  world: WorldId; tower: TowerId; pairs: number;
  /** Pairs in which both runs really took the forced power; the rest never afforded it. */
  compared: number; activeBetter: number; alwaysOnBetter: number; ties: number;
}

export interface Report {
  seeds: number; seedStart: number; towers: 'campaign' | 'all';
  worlds: WorldId[]; difficulties: DifficultyId[]; bots: BotName[];
  cells: CellSummary[]; pairs: PairSummary[]; bands: BandCheck[];
}

export function median(values: number[]): number {
  if (!values.length) return NaN;
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

const KINDS: UnitKind[] = ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute', 'miniBoss', 'boss'];
const mean = (values: number[]): number => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** Fold the runs of one world × difficulty × variant × bot into a table row. */
export function summarise(key: CellKey, runs: RunResult[]): CellSummary {
  const wins = runs.filter((r) => r.won);
  const waves = Math.max(0, ...runs.map((r) => r.leaksByWave.length));
  const usageOf = (set: RunResult[]): Partial<Record<TowerId, number>> => {
    const out: Partial<Record<TowerId, number>> = {};
    for (const r of set) for (const id of new Set(r.towers.map((t) => t.def))) out[id] = (out[id] ?? 0) + 1 / set.length;
    return out;
  };
  const damage: Partial<Record<TowerId, number>> = {};
  let total = 0;
  for (const r of runs)
    for (const [id, v] of Object.entries(r.damageByTower) as [TowerId, number][]) {
      damage[id] = (damage[id] ?? 0) + v;
      total += v;
    }
  for (const id of Object.keys(damage) as TowerId[]) damage[id] = total ? damage[id]! / total : 0;
  return {
    ...key, runs: runs.length, wins: wins.length, winRate: runs.length ? wins.length / runs.length : 0,
    timeouts: runs.filter((r) => r.timedOut).length,
    medianLives: runs.length ? median(runs.map((r) => (r.won ? r.lives : 0))) : 0, maxLives: runs[0]?.maxLives ?? 0,
    medianLivesInWins: wins.length ? median(wins.map((r) => r.lives)) : null,
    medianMinutes: wins.length ? median(wins.map((r) => r.minutes)) : null,
    meanWaveReached: mean(runs.map((r) => r.wave)), meanCoinsEarned: mean(runs.map((r) => r.coinsEarned)),
    meanCoinsSpent: mean(runs.map((r) => r.coinsSpent)),
    leaksByWave: Array.from({ length: waves }, (_, i) => mean(runs.map((r) => r.leaksByWave[i] ?? 0))),
    livesByWave: Array.from({ length: waves }, (_, i) => mean(runs.map((r) => r.livesByWave?.[i] ?? 0))),
    livesByKind: Object.fromEntries(KINDS.map((k) => [k, mean(runs.map((r) => r.livesByKind?.[k] ?? 0))]).filter(([, v]) => (v as number) > 0)),
    fifthTierRate: wins.length ? wins.filter((r) => r.fifthTier).length / wins.length : null,
    usage: usageOf(runs), usageInWins: usageOf(wins), damageShare: damage,
  };
}

/** Fold paired runs (same seed, one tower forced to each power) into a row per world and tower. */
export function summarisePairs(world: WorldId, tower: TowerId, pairs: { active: RunResult; alwaysOn: RunResult }[]): PairSummary {
  const out: PairSummary = { world, tower, pairs: pairs.length, compared: 0, activeBetter: 0, alwaysOnBetter: 0, ties: 0 };
  const took = (r: RunResult, power: string): boolean => r.towers.some((t) => t.def === tower && t.power === power);
  const score = (r: RunResult): number => (r.won ? r.lives : 0);
  for (const p of pairs) {
    if (!took(p.active, 'active') || !took(p.alwaysOn, 'alwaysOn')) continue;
    out.compared++;
    const d = score(p.active) - score(p.alwaysOn);
    if (d > 0) out.activeBetter++;
    else if (d < 0) out.alwaysOnBetter++;
    else out.ties++;
  }
  return out;
}

// ───────────────────────────── §22.3 bands ─────────────────────────────

export interface BandCheck { world: WorldId | 'all'; rule: string; value: string; ok: boolean }

interface Band { difficulty: DifficultyId; variant: Variant; bot: BotName; min: number; max: number; label: string }

/** The win-rate table of §22.3. These are QA targets for the report, not game numbers. */
export const WIN_BANDS: Band[] = [
  { difficulty: 'superEasy', variant: 'base', bot: 'naive', min: 1, max: 1, label: 'Super Easy, Naive wins 100%' },
  { difficulty: 'superEasy', variant: 'base', bot: 'competent', min: 1, max: 1, label: 'Super Easy, Competent wins 100%' },
  { difficulty: 'easy', variant: 'base', bot: 'naive', min: 0.7, max: 1, label: 'Easy, Naive wins at least 70%' },
  { difficulty: 'easy', variant: 'base', bot: 'competent', min: 1, max: 1, label: 'Easy, Competent wins 100%' },
  { difficulty: 'medium', variant: 'base', bot: 'naive', min: 0.2, max: 0.5, label: 'Medium, Naive wins 20 to 50%' },
  { difficulty: 'medium', variant: 'base', bot: 'competent', min: 0.9, max: 1, label: 'Medium, Competent wins at least 90%' },
  { difficulty: 'hard', variant: 'base', bot: 'naive', min: 0, max: 0.05, label: 'Hard, Naive wins at most 5%' },
  { difficulty: 'hard', variant: 'base', bot: 'competent', min: 0.4, max: 0.7, label: 'Hard, Competent wins 40 to 70%' },
  { difficulty: 'hard', variant: 'boosts', bot: 'competent', min: 0.85, max: 1, label: 'Hard with mid-campaign boosts, Competent wins at least 85%' },
];
export const MEDIUM_LIVES_BAND = [8, 16] as const;
export const MEDIUM_MINUTES_BAND = [9, 13] as const;
export const USAGE_BAND = [0.15, 0.85] as const;
export const FIFTH_TIER_MIN = 0.6;
export const POWER_PAIR_MIN = 0.3;

const pct = (v: number | null | undefined): string => (v == null || Number.isNaN(v) ? 'n/a' : `${Math.round(v * 100)}%`);
const num = (v: number | null | undefined, digits = 0): string => (v == null || Number.isNaN(v) ? 'n/a' : v.toFixed(digits));

/** Compare the cells that were run against §22.3. Rules whose cells were not run are simply absent. */
export function checkBands(cells: CellSummary[], pairs: PairSummary[], allTowers: TowerId[], everyTowerUnlocked: boolean): BandCheck[] {
  const out: BandCheck[] = [];
  for (const c of cells) {
    const band = WIN_BANDS.find((b) => b.difficulty === c.difficulty && b.variant === c.variant && b.bot === c.bot);
    if (band) out.push({ world: c.world, rule: band.label, value: `${c.wins}/${c.runs} (${pct(c.winRate)})`, ok: c.winRate >= band.min && c.winRate <= band.max });
    if (c.difficulty === 'medium' && c.variant === 'base' && c.bot === 'competent') {
      out.push({
        world: c.world, rule: `Medium, Competent median lives left ${MEDIUM_LIVES_BAND[0]} to ${MEDIUM_LIVES_BAND[1]}`, value: num(c.medianLives, 1),
        ok: c.medianLives >= MEDIUM_LIVES_BAND[0] && c.medianLives <= MEDIUM_LIVES_BAND[1],
      });
      out.push({
        world: c.world, rule: `Medium, Competent median length ${MEDIUM_MINUTES_BAND[0]} to ${MEDIUM_MINUTES_BAND[1]} minutes`, value: num(c.medianMinutes, 1),
        ok: c.medianMinutes !== null && c.medianMinutes >= MEDIUM_MINUTES_BAND[0] && c.medianMinutes <= MEDIUM_MINUTES_BAND[1],
      });
      out.push({ world: c.world, rule: `Medium, a fifth tier in at least ${pct(FIFTH_TIER_MIN)} of Competent wins`, value: pct(c.fifthTierRate), ok: (c.fifthTierRate ?? 0) >= FIFTH_TIER_MIN });
    }
    if (c.timeouts) out.push({ world: c.world, rule: `${c.difficulty} ${c.bot}: every run ends`, value: `${c.timeouts} timed out`, ok: false });
  }
  // Tower usage only means something "once every tower is unlocked", and Super Easy builds one of everything.
  const competent = cells.filter((c) => c.bot === 'competent' && c.variant === 'base' && c.difficulty !== 'superEasy' && c.wins > 0);
  const wins = competent.reduce((n, c) => n + c.wins, 0);
  if (everyTowerUnlocked && wins > 0)
    for (const id of allTowers) {
      const share = competent.reduce((n, c) => n + (c.usageInWins[id] ?? 0) * c.wins, 0) / wins;
      out.push({ world: 'all', rule: `${id} in ${pct(USAGE_BAND[0])} to ${pct(USAGE_BAND[1])} of Competent winning builds`, value: pct(share), ok: share >= USAGE_BAND[0] && share <= USAGE_BAND[1] });
    }
  const towers = [...new Set(pairs.map((p) => p.tower))];
  for (const id of towers) {
    const mine = pairs.filter((p) => p.tower === id);
    const compared = mine.reduce((n, p) => n + p.compared, 0);
    if (!compared) { out.push({ world: 'all', rule: `${id}: both powers worth choosing`, value: 'never reached', ok: false }); continue; }
    // A tie is a win for neither power: the brief asks for "more lives left".
    const a = mine.reduce((n, p) => n + p.activeBetter, 0) / compared;
    const b = mine.reduce((n, p) => n + p.alwaysOnBetter, 0) / compared;
    out.push({ world: 'all', rule: `${id}: each power better in at least ${pct(POWER_PAIR_MIN)} of pairs`, value: `active ${pct(a)}, always-on ${pct(b)}, tied ${pct(1 - a - b)}`, ok: a >= POWER_PAIR_MIN && b >= POWER_PAIR_MIN });
  }
  return out;
}

// ───────────────────────────── Markdown ─────────────────────────────

const table = (head: string[], rows: string[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const cellName = (c: CellKey): string => `${c.difficulty}${c.variant === 'boosts' ? ' + boosts' : ''}`;

/** Render the report as Markdown. Deliberately free of dates and timings so that re-runs diff cleanly. */
export function renderMarkdown(r: Report, allTowers: TowerId[]): string {
  const out: string[] = [
    '# Balance report',
    '',
    `Generated by \`bun run balance\`: ${r.seeds} seeds per cell (seeds ${r.seedStart} to ${r.seedStart + r.seeds - 1}), ` +
      `${r.towers === 'all' ? 'every tower unlocked' : 'the towers a player owns on reaching each world'}. ` +
      'Lives are the median over every run with a loss counted as zero; minutes are the median length of a win at 1× speed. ' +
      'The targets are those of `docs/BRIEF.md` §22.3.',
    '',
  ];
  if (!r.cells.length) out.push('No runs.', '');
  for (const world of r.worlds) {
    const cells = r.cells.filter((c) => c.world === world);
    if (!cells.length) continue;
    out.push(`## ${world}`, '');
    out.push(table(
      ['Difficulty', 'Bot', 'Wins', 'Win rate', 'Median lives', 'Lives in wins', 'Minutes', 'Mean wave', 'Coins earned', 'Coins spent', 'Fifth tier'],
      cells.map((c) => [
        cellName(c), c.bot, `${c.wins}/${c.runs}`, pct(c.winRate), `${num(c.medianLives, 1)} of ${c.maxLives}`, num(c.medianLivesInWins, 1), num(c.medianMinutes, 1),
        num(c.meanWaveReached, 1), num(c.meanCoinsEarned), num(c.meanCoinsSpent), pct(c.fifthTierRate),
      ]),
    ), '');
    const waves = Math.max(0, ...cells.map((c) => c.leaksByWave.length));
    out.push('Mean enemies leaked per wave:', '');
    out.push(table(
      ['Difficulty', 'Bot', ...Array.from({ length: waves }, (_, i) => `W${i + 1}`)],
      cells.map((c) => [cellName(c), c.bot, ...Array.from({ length: waves }, (_, i) => num(c.leaksByWave[i] ?? 0, 1))]),
    ), '');
    const used = allTowers.filter((id) => cells.some((c) => (c.usage[id] ?? 0) > 0));
    if (used.length) {
      out.push('Tower usage (share of final builds that include the tower) and, in brackets, its share of damage dealt:', '');
      out.push(table(
        ['Difficulty', 'Bot', ...used],
        cells.map((c) => [cellName(c), c.bot, ...used.map((id) => (c.usage[id] ? `${pct(c.usage[id])} (${pct(c.damageShare[id] ?? 0)})` : '0%'))]),
      ), '');
    }
  }
  if (r.pairs.length) {
    out.push('## Superpower pairs', '', 'Competent on Medium, the same seed twice with one tower forced to each power. "Compared" counts the pairs in which both runs afforded the power.', '');
    out.push(table(
      ['World', 'Tower', 'Pairs', 'Compared', 'ACTIVE better', 'ALWAYS-ON better', 'Tie'],
      r.pairs.map((p) => [p.world, p.tower, String(p.pairs), String(p.compared), String(p.activeBetter), String(p.alwaysOnBetter), String(p.ties)]),
    ), '');
  }
  if (r.bands.length) {
    const bad = r.bands.filter((b) => !b.ok).length;
    out.push('## Against the targets', '', bad ? `${bad} of ${r.bands.length} checks are outside their band.` : `All ${r.bands.length} checks are inside their bands.`, '');
    out.push(table(['World', 'Target', 'Measured', 'Result'], r.bands.map((b) => [b.world, b.rule, b.value, b.ok ? 'ok' : '**out of band**'])), '');
  }
  return out.join('\n');
}
