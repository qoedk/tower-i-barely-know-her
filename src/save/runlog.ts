import { z } from 'zod';
import { BONUS_IDS, DIFFICULTIES, TOWER_IDS, WORLD_IDS, type DifficultyId, type PlayId } from '../data/types';

/**
 * The run log (decision 51): one small record for every stage a player finishes or gives up on, kept on the
 * device beside the profile. It is what the "Stage by stage" table is drawn from and what "Copy my stats" hands
 * over, so that balance can be judged from real play as well as from the bots. Nothing here leaves the device
 * unless the player copies it out themselves.
 */
export const RUNLOG_VERSION = 1;
/** The newest runs kept per profile; older ones fall off the front. About 400 bytes each when stored. */
export const RUNLOG_MAX = 400;

export const OUTCOMES = ['won', 'lost', 'restarted'] as const;
export type Outcome = (typeof OUTCOMES)[number];

const count = z.number().int().nonnegative();

export const RunRecordSchema = z.object({
  /** ISO date and time the run ended. */
  at: z.string(),
  /** The game's version when it was played: a balance change makes older runs a different experiment. */
  app: z.string(),
  world: z.enum([...WORLD_IDS, ...BONUS_IDS]),
  difficulty: z.enum(DIFFICULTIES),
  /** 'restarted' is a run given up with Restart after its first wave had begun. */
  outcome: z.enum(OUTCOMES),
  /** The wave the run ended on: 10 for a win, the wave that beat the player for a loss. */
  wave: count,
  lives: z.number().nonnegative(),
  maxLives: z.number().positive(),
  seconds: z.number().nonnegative(),
  /** Lives lost in each wave, wave 1 first. Empty stretches are zeros. */
  lost: z.array(z.number().nonnegative()).default([]),
  /** The defence standing at the end: how many of each tower, how many of them afloat, and tiers bought in all. */
  towers: z.partialRecord(z.enum(TOWER_IDS), count).default({}),
  afloat: count.default(0),
  tiers: count.default(0),
  kills: count.default(0),
  leaks: count.default(0),
  spells: count.default(0),
  powers: count.default(0),
  champion: z.boolean().default(false),
  /** Boost ranks carried in, summed. */
  boosts: count.default(0),
  /** The run was picked up from a save part-way, so `lost`, `spells` and `powers` only cover what came after. */
  resumed: z.boolean().default(false),
});
export type RunRecord = z.infer<typeof RunRecordSchema>;

const RunLogSchema = z.object({ version: z.literal(RUNLOG_VERSION), runs: z.array(z.unknown()) });

/** Read a stored log. A record that no longer parses is dropped by itself; anything unusable gives an empty log. */
export function decodeRunLog(text: string | null): RunRecord[] {
  if (text === null) return [];
  try {
    const file = RunLogSchema.safeParse(JSON.parse(text));
    if (!file.success) return [];
    const out: RunRecord[] = [];
    for (const raw of file.data.runs) {
      const rec = RunRecordSchema.safeParse(raw);
      if (rec.success) out.push(rec.data);
    }
    return out.slice(-RUNLOG_MAX);
  } catch {
    return [];
  }
}

export function encodeRunLog(runs: readonly RunRecord[]): string {
  return JSON.stringify({ version: RUNLOG_VERSION, runs: runs.slice(-RUNLOG_MAX) });
}

export function appendRun(runs: readonly RunRecord[], rec: RunRecord): RunRecord[] {
  return [...runs, rec].slice(-RUNLOG_MAX);
}

export interface StageSummary {
  world: PlayId; difficulty: DifficultyId;
  /** Every recorded run, and how they ended. */
  runs: number; won: number; lost: number; restarted: number;
  /** Wins over runs, 0 to 1. A restart counts as a run that was not won. */
  winRate: number;
  /** Over the wins: the share of lives kept (0 to 1) and the minutes taken. Null with no win yet. */
  livesKept: number | null; minutes: number | null;
  /** The wave that cost the most lives over all runs (1-based), or null if none was ever lost. */
  worstWave: number | null;
  /** Over all runs: the share of towers standing at the end that were afloat. Null with no towers. */
  afloat: number | null;
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** One row per world and difficulty that has been played, in the order given by `worlds` then `difficulties`. */
export function summarise(runs: readonly RunRecord[], worlds: readonly PlayId[], difficulties: readonly DifficultyId[] = DIFFICULTIES): StageSummary[] {
  const groups = new Map<string, RunRecord[]>();
  for (const r of runs) {
    const key = `${r.world}/${r.difficulty}`;
    const g = groups.get(key);
    if (g) g.push(r); else groups.set(key, [r]);
  }
  const out: StageSummary[] = [];
  for (const world of worlds)
    for (const difficulty of difficulties) {
      const g = groups.get(`${world}/${difficulty}`);
      if (!g) continue;
      const wins = g.filter((r) => r.outcome === 'won');
      const perWave: number[] = [];
      for (const r of g) r.lost.forEach((n, i) => { perWave[i] = (perWave[i] ?? 0) + n; });
      let worst: number | null = null;
      perWave.forEach((n, i) => { if (n > 0 && (worst === null || n > (perWave[worst - 1] ?? 0))) worst = i + 1; });
      let towers = 0, afloat = 0;
      for (const r of g) { afloat += r.afloat; for (const n of Object.values(r.towers)) towers += n ?? 0; }
      out.push({
        world, difficulty, runs: g.length, won: wins.length,
        lost: g.filter((r) => r.outcome === 'lost').length, restarted: g.filter((r) => r.outcome === 'restarted').length,
        winRate: wins.length / g.length,
        livesKept: mean(wins.map((r) => r.lives / r.maxLives)), minutes: mean(wins.map((r) => r.seconds / 60)),
        worstWave: worst, afloat: towers ? afloat / towers : null,
      });
    }
  return out;
}

/** What "Copy my stats" hands over: the raw records and nothing that names the player. */
export function exportRuns(runs: readonly RunRecord[], app: string, exported: string): string {
  return JSON.stringify({ app: 'tower-i-barely-know-her', kind: 'runlog', version: RUNLOG_VERSION, game: app, exported, runs });
}
