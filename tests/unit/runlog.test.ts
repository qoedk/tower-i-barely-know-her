// The run log (decision 51): what is kept of each stage played, how it is summed, and that it lives beside the
// profile without ever being able to cost the player the profile.
import { afterEach, describe, expect, test } from 'vitest';
import { RunTracker } from '../../src/app/runTracker';
import { Meta } from '../../src/meta';
import { MemoryBackend } from '../../src/save/backend';
import { RUNLOG_MAX, RunRecordSchema, appendRun, decodeRunLog, encodeRunLog, exportRuns, summarise, type RunRecord } from '../../src/save/runlog';
import { KEYS } from '../../src/save/store';
import type { Sim } from '../../src/sim/sim';
import type { SimEvent } from '../../src/sim/types';

const rec = (over: Partial<RunRecord> = {}): RunRecord => RunRecordSchema.parse({
  at: '2026-11-30T10:00:00.000Z', app: '1.11.0', world: 'venice', difficulty: 'hard', outcome: 'won', wave: 10, lives: 6, maxLives: 10,
  seconds: 780, lost: [0, 0, 1, 0, 3, 0, 0, 0, 0, 0], towers: { archer: 4, catapult: 2 }, afloat: 2, tiers: 9, ...over,
});

const metas: Meta[] = [];
function open(backend = new MemoryBackend()): Meta {
  const m = new Meta(backend, () => new Date('2026-11-30T12:00:00.000Z'));
  metas.push(m);
  return m;
}
afterEach(() => { for (const m of metas.splice(0)) m.dispose(); });

describe('the stored log', () => {
  test('comes back as it went in', () => {
    const runs = [rec(), rec({ outcome: 'lost', wave: 5, lives: 0 })];
    expect(decodeRunLog(encodeRunLog(runs))).toEqual(runs);
  });

  test('keeps only the newest runs', () => {
    let runs: RunRecord[] = [];
    for (let i = 0; i < RUNLOG_MAX + 25; i++) runs = appendRun(runs, rec({ seconds: i }));
    expect(runs.length).toBe(RUNLOG_MAX);
    expect(runs[0]!.seconds).toBe(25);
    expect(runs.at(-1)!.seconds).toBe(RUNLOG_MAX + 24);
  });

  test('a damaged record is dropped by itself; a damaged file is an empty log; neither throws', () => {
    const text = JSON.stringify({ version: 1, runs: [rec(), { world: 'nowhere' }, 7, rec({ difficulty: 'easy' })] });
    expect(decodeRunLog(text).map((r) => r.difficulty)).toEqual(['hard', 'easy']);
    for (const bad of [null, '', '{', '[]', '{"version":9,"runs":[]}', '{"version":1}']) expect(decodeRunLog(bad)).toEqual([]);
  });

  test('a record from a world this build does not know is dropped, and the rest kept', () => {
    const text = JSON.stringify({ version: 1, runs: [{ ...rec(), world: 'chess' }, rec()] });
    expect(decodeRunLog(text).length).toBe(1);
  });

  test('what is copied out names the game and its version and nothing about the player', () => {
    const out = JSON.parse(exportRuns([rec()], '1.11.0', '2026-11-30T12:00:00.000Z')) as Record<string, unknown>;
    expect(Object.keys(out).sort()).toEqual(['app', 'exported', 'game', 'kind', 'runs', 'version']);
    expect(out.game).toBe('1.11.0');
    expect(JSON.stringify(out)).not.toMatch(/name|profile|Rob/);
  });
});

describe('the summary', () => {
  const runs = [
    rec(), rec({ lives: 10, seconds: 660, lost: [] }),
    rec({ outcome: 'lost', wave: 5, lives: 0, lost: [0, 0, 2, 0, 8], afloat: 0, towers: { archer: 6 } }),
    rec({ outcome: 'restarted', wave: 3, lives: 4, lost: [0, 1, 5] }),
    rec({ world: 'greece', difficulty: 'easy', lives: 30, maxLives: 30, lost: [], towers: {}, afloat: 0 }),
  ];
  const rows = summarise(runs, ['greece', 'venice', 'faroe']);

  test('one row per stage played, in the order of the worlds', () => {
    expect(rows.map((r) => `${r.world}/${r.difficulty}`)).toEqual(['greece/easy', 'venice/hard']);
  });

  test('counts how each run ended; a restart is a run that was not won', () => {
    const v = rows[1]!;
    expect([v.runs, v.won, v.lost, v.restarted]).toEqual([4, 2, 1, 1]);
    expect(v.winRate).toBe(0.5);
  });

  test('lives kept and time are over the wins only', () => {
    const v = rows[1]!;
    expect(v.livesKept).toBeCloseTo((0.6 + 1) / 2);
    expect(v.minutes).toBeCloseTo((13 + 11) / 2);
  });

  test('the worst wave is the one that cost the most lives over every run', () => {
    // Wave 5: 3 + 8 = 11. Wave 3: 1 + 2 + 5 = 8.
    expect(rows[1]!.worstWave).toBe(5);
    expect(rows[0]!.worstWave).toBeNull();
  });

  test('the share afloat is over the towers standing at the end', () => {
    // 6 + 6 + 6 + 6 towers, 2 + 2 + 0 + 2 afloat.
    expect(rows[1]!.afloat).toBeCloseTo(6 / 24);
    expect(rows[0]!.afloat).toBeNull();
  });

  test('a stage never won has no lives or time to show', () => {
    const [row] = summarise([rec({ outcome: 'lost', wave: 2, lives: 0 })], ['venice']);
    expect([row!.livesKept, row!.minutes, row!.winRate]).toEqual([null, null, 0]);
  });
});

describe('the tracker', () => {
  const ev = (type: SimEvent['type'], v = 0): SimEvent => ({ type, s: '', id: 0, v, x: 0, z: 0, x2: 0, z2: 0 });
  const sim = (over: Record<string, unknown> = {}): Sim => ({
    waveIndex: 0, tick: 0, lives: 20, maxLives: 20, towers: [], stats: { kills: 0, leaks: 0 },
    config: { world: 'faroe', difficulty: 'medium', boosts: { thickWalls: 2, deepPockets: 1 } }, ...over,
  }) as never as Sim;

  test('files lives lost under the wave they were lost in, and counts what was cast', () => {
    const t = new RunTracker(false);
    t.on([ev('leak', 1), ev('spell')], sim({ waveIndex: 0 }));
    t.on([ev('leak', 2), ev('leak', 1), ev('powerUsed'), ev('champion')], sim({ waveIndex: 3 }));
    const r = t.finish('lost', sim({
      waveIndex: 4, tick: 60 * 301, lives: 0, stats: { kills: 80, leaks: 9 },
      towers: [{ def: 'archer', tier: 2 }, { def: 'archer', tier: 0 }, { def: 'catapult', tier: 3, water: true }],
    }), '2026-11-30T12:00:00.000Z');
    expect(RunRecordSchema.parse(r)).toEqual(r);
    expect(r).toMatchObject({
      world: 'faroe', difficulty: 'medium', outcome: 'lost', wave: 5, lives: 0, maxLives: 20, seconds: 301, lost: [1, 0, 0, 3, 0],
      towers: { archer: 2, catapult: 1 }, afloat: 1, tiers: 5, kills: 80, leaks: 9, spells: 1, powers: 1, champion: true, boosts: 3, resumed: false,
    });
  });

  test('a win ends on the wave it cleared; a second ending of the same run is not a second record', () => {
    const t = new RunTracker(true);
    const r = t.finish('won', sim({ waveIndex: 10 }), 'now');
    expect([r.wave, r.lost.length, r.resumed]).toEqual([10, 10, true]);
    expect(t.done).toBe(true);
    expect(t.started(sim({ waveIndex: 12 }))).toBe(false);
  });

  test('a restart before anything has happened is not worth a record', () => {
    const t = new RunTracker(false);
    expect(t.started(sim())).toBe(false);
    expect(t.started(sim({ stats: { kills: 1, leaks: 0 } }))).toBe(true);
    expect(t.started(sim({ waveIndex: 1 }))).toBe(true);
  });
});

describe('beside the profile', () => {
  test('a run is kept for the profile that played it and is there after a reload', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    m.createProfile(0, 'Rob');
    m.logRun(rec());
    m.createProfile(1, 'Guest');
    expect(m.runs.value).toEqual([]);
    m.logRun(rec({ world: 'greece' }));
    m.selectProfile(0);
    expect(m.runs.value.map((r) => r.world)).toEqual(['venice']);
    const again = open(backend);
    expect(again.runs.value.map((r) => r.world)).toEqual(['venice']);
  });

  test('the log is its own key: the profile is the same text with or without it', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    m.createProfile(0, 'Rob');
    const before = backend.get(KEYS.profile(0));
    m.logRun(rec());
    expect(backend.get(KEYS.profile(0))).toBe(before);
    expect(backend.get(KEYS.runs(0))).not.toBeNull();
  });

  test('a damaged log is an empty one and the profile opens as ever', () => {
    const backend = new MemoryBackend();
    open(backend).createProfile(0, 'Rob');
    backend.set(KEYS.runs(0), '{not json');
    const m = open(backend);
    expect(m.profile.value?.name).toBe('Rob');
    expect(m.runs.value).toEqual([]);
  });

  test('deleting or resetting a profile takes its log with it; with no profile nothing is kept', () => {
    const backend = new MemoryBackend();
    const m = open(backend);
    m.logRun(rec());
    expect(backend.keys().filter((k) => k.startsWith('runs'))).toEqual([]);
    m.createProfile(0, 'Rob');
    m.logRun(rec());
    m.resetProfile(0);
    expect(backend.get(KEYS.runs(0))).toBeNull();
    m.logRun(rec());
    m.deleteProfile(0);
    expect(backend.get(KEYS.runs(0))).toBeNull();
    expect(m.runs.value).toEqual([]);
  });

  test('the exported save does not carry the log', () => {
    const m = open();
    m.createProfile(0, 'Rob');
    m.logRun(rec());
    expect(m.exportSave()!.json).not.toContain('"lost"');
  });
});
