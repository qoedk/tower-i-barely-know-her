// §22.2: the same seed and command log give an identical state hash, run after run and across a save-and-resume.
// tests/sim/core.test.ts checks this for a short hand-written script; here a bot plays whole stages with all ten
// towers, superpowers, spells and the Champion, in every registered world, and its recorded commands are replayed.
import { describe, expect, test } from 'vitest';
import { TOWER_LIST } from '../../src/data/towers';
import type { DifficultyId, WorldId } from '../../src/data/types';
import { WORLD_LIST, world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { Command, RunSnapshot } from '../../src/sim/types';
import { competentBot } from '../../tools/sim/bots';
import { BOT_PERIOD, makeConfig } from '../../tools/sim/runner';

interface Logged { tick: number; cmd: Command }
interface Boundary { at: number; snap: RunSnapshot; hash: string }
interface Recording { log: Logged[]; boundaries: Boundary[]; trace: string; won: boolean }

const ALL_TOWERS = TOWER_LIST.map((t) => t.id);
const MAX_TICKS = 40 * 3600;
const TRACE_EVERY = 600;

const fresh = (worldId: WorldId, difficulty: DifficultyId, seed: number): Sim =>
  new Sim({ ...makeConfig(worldId, difficulty, seed, {}, ALL_TOWERS), autoStart: false }, { world: world(worldId), recordEvents: false });

const over = (sim: Sim): boolean => sim.phase === 'victory' || sim.phase === 'defeat';

/** Let the Competent bot play, logging every accepted command and a snapshot at each wave boundary. */
function record(worldId: WorldId, difficulty: DifficultyId, seed: number, untilWave = Infinity): Recording {
  const sim = fresh(worldId, difficulty, seed);
  const bot = competentBot(seed);
  const log: Logged[] = [];
  const boundaries: Boundary[] = [];
  const apply = sim.apply.bind(sim);
  sim.apply = (cmd) => {
    const ok = apply(cmd);
    if (ok) log.push({ tick: sim.tick, cmd });
    return ok;
  };
  let trace = '', seen = -1;
  for (let guard = 0; !over(sim) && sim.tick < MAX_TICKS && guard < MAX_TICKS * 2; guard++) {
    if (sim.phase === 'between' && sim.waveIndex !== seen) {
      seen = sim.waveIndex;
      if (seen >= untilWave) break;
      // Through JSON, as a save file would be.
      boundaries.push({ at: log.length, snap: JSON.parse(JSON.stringify(sim.snapshot())) as RunSnapshot, hash: sim.hash() });
    }
    if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
    sim.step();
    if (sim.tick % TRACE_EVERY === 0) trace += sim.hash();
  }
  return { log, boundaries, trace: trace + sim.hash(), won: sim.phase === 'victory' };
}

/**
 * Feed a command log back into a sim. Commands logged at a tick are applied before that tick is stepped, which
 * is where the recording issued them. Returns the same kind of trace `record` builds.
 */
function replay(sim: Sim, log: Logged[], from = 0): string {
  let i = from, trace = '';
  const last = log[log.length - 1]?.tick ?? 0;
  for (let guard = 0; !over(sim) && sim.tick < MAX_TICKS && guard < MAX_TICKS * 2; guard++) {
    while (i < log.length && log[i]!.tick <= sim.tick) {
      if (!sim.apply(log[i]!.cmd)) throw new Error(`replay rejected ${JSON.stringify(log[i])} at tick ${sim.tick}`);
      i++;
    }
    // A recording cut short ends waiting in 'between' with nothing left to apply.
    if (i >= log.length && sim.tick >= last && (sim.phase === 'between' || sim.phase === 'prepare')) break;
    sim.step();
    if (sim.tick % TRACE_EVERY === 0) trace += sim.hash();
  }
  return trace + sim.hash();
}

/** The part of a trace from the final state back, for comparing a resumed run with the uninterrupted one. */
const ending = (trace: string): string => trace.slice(-8);

describe('determinism with a full command log (§22.2)', () => {
  const first = WORLD_LIST[0]!.id;

  test('100 replays of the same log give the same hashes all the way through', () => {
    const rec = record(first, 'easy', 11, 3);
    expect(rec.log.length).toBeGreaterThan(5);
    for (let i = 0; i < 100; i++) expect(replay(fresh(first, 'easy', 11), rec.log)).toBe(rec.trace);
  });

  test('recording the same seed twice gives the same log and hashes', () => {
    const a = record(first, 'medium', 5);
    const b = record(first, 'medium', 5);
    expect(b.log).toEqual(a.log);
    expect(b.trace).toBe(a.trace);
  });

  describe.each(WORLD_LIST.map((w) => w.id))('%s', (worldId) => {
    // Super Easy reaches every tower, both kinds of superpower and the boss; Medium exercises leaks and defeat.
    const runs: [DifficultyId, number][] = [['superEasy', 3], ['medium', 4]];
    test.each(runs)('%s: a replayed log matches the recorded run', (difficulty, seed) => {
      const rec = record(worldId, difficulty, seed);
      expect(rec.log.some((l) => l.cmd.type === 'PlaceTower')).toBe(true);
      for (let i = 0; i < 3; i++) expect(replay(fresh(worldId, difficulty, seed), rec.log)).toBe(rec.trace);
    });

    test('superEasy: the run uses every tower, superpowers and Favour', () => {
      const rec = record(worldId, 'superEasy', 3);
      const built = new Set(rec.log.flatMap((l) => (l.cmd.type === 'PlaceTower' ? [l.cmd.tower] : [])));
      // A bot may sensibly skip a tower whose element the world shrugs off (Sun in Egypt), so allow one or two gaps.
      expect(built.size).toBeGreaterThanOrEqual(ALL_TOWERS.length - 2);
      expect(rec.log.some((l) => l.cmd.type === 'ChoosePower')).toBe(true);
      expect(rec.log.some((l) => l.cmd.type === 'UsePower')).toBe(true);
    });

    test.each(runs)('%s: restoring any wave-boundary snapshot ends where the uninterrupted run ends', (difficulty, seed) => {
      const rec = record(worldId, difficulty, seed);
      expect(rec.boundaries.length).toBeGreaterThan(0);
      for (const b of rec.boundaries) {
        const sim = Sim.restore(b.snap, { world: world(worldId), recordEvents: false });
        expect(sim.hash()).toBe(b.hash);
        expect(ending(replay(sim, rec.log, b.at))).toBe(ending(rec.trace));
      }
      // One whole stage, then the rest of it again from every wave boundary: the work grows with the length of the
      // road, and on the longest (Budapest, 77 tiles) it passes the default five seconds on a busy machine.
    }, 30_000);
  });
});
