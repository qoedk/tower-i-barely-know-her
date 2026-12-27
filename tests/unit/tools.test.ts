// The pure parts of the tools in tools/: balance aggregation, the perf table and the offline precache list.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { TOWER_LIST } from '../../src/data/towers';
import { WORLD_LIST } from '../../src/data/worlds';
import { checkBands, median, renderMarkdown, summarise, summarisePairs, type Report } from '../../tools/balance/stats';
import { BUDGETS, judge, percentile, renderTable } from '../../tools/perf/budgets';
import { buildPrecache, pagePolicy, PRECACHE_PLACEHOLDER, registerSnippet } from '../../tools/pwa/plugin';
import { BOT_NAMES, makeBot } from '../../tools/sim/bots';
import { planBuild, planHeavy } from '../../tools/sim/plan';
import { makeConfig, runStage, type RunResult } from '../../tools/sim/runner';

const ALL = TOWER_LIST.map((t) => t.id);
const first = WORLD_LIST[0]!.id;

function fake(over: Partial<RunResult>): RunResult {
  return {
    world: first, difficulty: 'medium', seed: 1, won: true, lives: 12, maxLives: 20, wave: 10, ticks: 36000, minutes: 10, hash: '0', towers: [],
    coinsEarned: 3000, kills: 100, fifthTier: false, coinsSpent: 2800, leaksByWave: [0, 2, 0], damageByTower: {}, timedOut: false, ...over,
  };
}

describe('balance statistics', () => {
  test('median of odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  test('summarise folds runs into a row', () => {
    const key = { world: first, difficulty: 'medium', variant: 'base', bot: 'competent' } as const;
    const s = summarise(key, [
      fake({ lives: 10, minutes: 9, fifthTier: true, towers: [{ def: 'archer', tier: 4, power: 'active' }, { def: 'archer', tier: 1, power: null }], damageByTower: { archer: 300 } }),
      fake({ lives: 14, minutes: 11, towers: [{ def: 'archer', tier: 2, power: null }, { def: 'frost', tier: 0, power: null }], damageByTower: { archer: 50, frost: 50 }, leaksByWave: [1, 0, 0] }),
      fake({ won: false, lives: 0, wave: 6, coinsEarned: 1500, coinsSpent: 1600, towers: [{ def: 'catapult', tier: 0, power: null }] }),
    ]);
    expect(s.runs).toBe(3);
    expect(s.wins).toBe(2);
    expect(s.winRate).toBeCloseTo(2 / 3);
    expect(s.medianLives).toBe(10);
    expect(s.medianLivesInWins).toBe(12);
    expect(s.medianMinutes).toBe(10);
    expect(s.meanCoinsEarned).toBe(2500);
    expect(s.meanCoinsSpent).toBe(2400);
    expect(s.leaksByWave).toEqual([1 / 3, 4 / 3, 0]);
    expect(s.fifthTierRate).toBe(0.5);
    // A tower counts once per build however many of it stand.
    expect(s.usage.archer).toBeCloseTo(2 / 3);
    expect(s.usageInWins.archer).toBe(1);
    expect(s.usageInWins.catapult).toBeUndefined();
    expect(s.damageShare.archer).toBeCloseTo(350 / 400);
  });

  test('a cell with no wins reports nulls, not NaN', () => {
    const s = summarise({ world: first, difficulty: 'hard', variant: 'base', bot: 'naive' }, [fake({ won: false, lives: 0 })]);
    expect(s.medianMinutes).toBeNull();
    expect(s.fifthTierRate).toBeNull();
    expect(s.medianLives).toBe(0);
  });

  test('pairs count only runs that took the forced power, and a tie favours neither', () => {
    const took = (power: 'active' | 'alwaysOn', lives: number): RunResult => fake({ lives, towers: [{ def: 'frost', tier: 4, power }] });
    const p = summarisePairs(first, 'frost', [
      { active: took('active', 15), alwaysOn: took('alwaysOn', 10) },
      { active: took('active', 5), alwaysOn: took('alwaysOn', 10) },
      { active: took('active', 7), alwaysOn: took('alwaysOn', 7) },
      { active: fake({}), alwaysOn: took('alwaysOn', 7) },
    ]);
    expect(p).toMatchObject({ pairs: 4, compared: 3, activeBetter: 1, alwaysOnBetter: 1, ties: 1 });
    const band = checkBands([], [p], ALL, false).find((b) => b.rule.startsWith('frost'))!;
    expect(band.ok).toBe(true);
    expect(checkBands([], [{ ...p, activeBetter: 0, ties: 2 }], ALL, false)[0]!.ok).toBe(false);
  });

  test('bands follow the brief: Medium Competent needs 90% wins, 8 to 16 lives, 9 to 13 minutes', () => {
    const key = { world: first, difficulty: 'medium', variant: 'base', bot: 'competent' } as const;
    const good = summarise(key, Array.from({ length: 10 }, () => fake({ fifthTier: true })));
    expect(checkBands([good], [], ALL, false).every((b) => b.ok)).toBe(true);
    const bad = summarise(key, [...Array.from({ length: 8 }, () => fake({ lives: 20, minutes: 6 })), fake({ won: false }), fake({ won: false })]);
    const failed = checkBands([bad], [], ALL, false).filter((b) => !b.ok).map((b) => b.rule);
    expect(failed).toHaveLength(4);
    // Usage is only judged when every tower was available.
    expect(checkBands([good], [], ALL, true).some((b) => b.rule.includes('winning builds'))).toBe(true);
    expect(checkBands([good], [], ALL, false).some((b) => b.rule.includes('winning builds'))).toBe(false);
  });

  test('a run that never ends is always flagged', () => {
    const s = summarise({ world: first, difficulty: 'easy', variant: 'base', bot: 'explorer' }, [fake({ timedOut: true, won: false })]);
    expect(checkBands([s], [], ALL, false).some((b) => !b.ok && b.value.includes('timed out'))).toBe(true);
  });

  test('the Markdown report has a section per world and no dates', () => {
    const cell = summarise({ world: first, difficulty: 'medium', variant: 'base', bot: 'competent' }, [fake({ towers: [{ def: 'archer', tier: 1, power: null }], damageByTower: { archer: 10 } })]);
    const report: Report = { seeds: 1, seedStart: 1, towers: 'campaign', worlds: [first], difficulties: ['medium'], bots: ['competent'], cells: [cell], pairs: [], bands: checkBands([cell], [], ALL, false) };
    const md = renderMarkdown(report, ALL);
    expect(md).toContain(`## ${first}`);
    expect(md).toContain('| medium | competent | 1/1 | 100% |');
    expect(md).toContain('## Against the targets');
    expect(md).not.toMatch(/20\d\d-\d\d-\d\d/);
  });
});

describe('headless runner and bots', () => {
  test.each(BOT_NAMES)('%s plays a whole stage and the result adds up', (name) => {
    const r = runStage(makeConfig(first, 'easy', 2), makeBot(name, 2));
    expect(r.timedOut).toBe(false);
    expect(r.leaksByWave).toHaveLength(r.wave);
    expect(r.coinsSpent).toBeGreaterThan(0);
    expect(r.coinsSpent).toBeLessThanOrEqual(r.coinsEarned + 5000);
    expect(Object.keys(r.damageByTower).length).toBeGreaterThan(0);
  });

  test('the Competent bot fields every tower when all are available, with superpowers', () => {
    const r = runStage(makeConfig(first, 'superEasy', 1), makeBot('competent', 1));
    expect(r.won).toBe(true);
    expect([...new Set(r.towers.map((t) => t.def))].sort()).toEqual([...ALL].sort());
    expect(r.fifthTier).toBe(true);
  });

  test('a forced power is the one taken', () => {
    for (const choice of ['active', 'alwaysOn'] as const) {
      const r = runStage(makeConfig(first, 'easy', 3), makeBot('competent', 3, { force: { tower: 'archer', choice } }));
      const powers = r.towers.filter((t) => t.def === 'archer' && t.power).map((t) => t.power);
      expect(powers.length).toBeGreaterThan(0);
      expect(new Set(powers)).toEqual(new Set([choice]));
    }
  });

  test.each(WORLD_LIST.map((w) => w.id))('%s: plans for the browser tools fit the map', (worldId) => {
    const build = planBuild(worldId, 5);
    expect(build.length).toBeGreaterThan(1);
    const heavy = planHeavy(worldId, BUDGETS.towers);
    expect(heavy.length).toBeGreaterThan(20);
    expect(new Set(heavy.map((t) => `${t.x},${t.z}`)).size).toBe(heavy.length);
  });
});

describe('performance table', () => {
  const ok = { frameMsMean: 10, frameMsP95: 20, drawCallsMax: 120, heapStart: 100, heapEnd: 105, initialJsGzip: 300_000, firstLoad: 2_000_000 };

  test('everything inside its budget passes', () => {
    const t = renderTable(judge(ok), ['frame', 'draws', 'heap', 'size']);
    expect(t.failed).toBe(false);
    expect(t.text).not.toContain('FAIL');
  });

  test('a failing row only fails the run when its group is gated', () => {
    const rows = judge({ ...ok, frameMsMean: 70, frameMsP95: 90, drawCallsMax: BUDGETS.drawCalls + 1 });
    expect(renderTable(rows, []).failed).toBe(false);
    expect(renderTable(rows, ['size', 'heap']).failed).toBe(false);
    expect(renderTable(rows, ['draws']).failed).toBe(true);
    expect(renderTable(rows, []).text).toContain('FAIL (not gated)');
    // A looser frame budget for slow machines.
    expect(judge({ ...ok, frameMsMean: 70, frameMsP95: 90 }, 80).every((r) => r.pass)).toBe(true);
  });

  test('heap growth over 10% fails; missing measurements are left out', () => {
    expect(judge({ ...ok, heapEnd: 120 }).find((r) => r.gate === 'heap')!.pass).toBe(false);
    expect(judge({ ...ok, heapStart: null, heapEnd: null, initialJsGzip: null, firstLoad: null })).toHaveLength(3);
  });

  test('percentile', () => {
    expect(percentile([5, 1, 4, 2, 3], 0.95)).toBe(5);
    expect(percentile([5, 1, 4, 2, 3], 0.5)).toBe(3);
  });
});

describe('offline build', () => {
  test('the precache list splits shell from music and skips maps, legacy fonts and the worker', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tower-pwa-'));
    try {
      mkdirSync(join(dir, 'assets'));
      mkdirSync(join(dir, 'audio'));
      mkdirSync(join(dir, 'promo'));
      writeFileSync(join(dir, 'promo', 'teaser.mp4'), 'preview');
      for (const f of ['index.html', 'sw.js', 'assets/a.js', 'assets/a.js.map', 'assets/f.woff', 'assets/f.woff2', 'audio/manifest.json', 'audio/one.mp3']) writeFileSync(join(dir, f), f);
      const a = buildPrecache(dir);
      expect(a.shell).toEqual(['assets/a.js', 'assets/f.woff2', 'audio/manifest.json', 'index.html']);
      expect(a.audio).toEqual(['audio/one.mp3']);
      // Only a changed file needs replacing, even when it kept the same length.
      writeFileSync(join(dir, 'index.html'), 'changed');
      const b = buildPrecache(dir);
      expect(b.version).not.toBe(a.version);
      expect(b.tracks).toEqual(a.tracks);
      writeFileSync(join(dir, 'audio/one.mp3'), 'audio/two.mp3');
      const c = buildPrecache(dir);
      expect(c.tracks['audio/one.mp3']?.bytes).toBe(a.tracks['audio/one.mp3']!.bytes);
      expect(c.tracks['audio/one.mp3']?.hash).not.toBe(a.tracks['audio/one.mp3']!.hash);
      expect(c.version).toBe(b.version);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the worker still has the placeholder the build fills in', () => {
    expect(readFileSync('public/sw.js', 'utf8')).toContain(PRECACHE_PLACEHOLDER);
  });

  test('the manifest is installable and its icons exist, with relative paths for any base', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { name: string; start_url: string; scope: string; display: string; icons: { src: string; sizes: string; purpose: string }[] };
    expect(m.name.length).toBeGreaterThan(0);
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
    for (const icon of m.icons) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(existsSync(join('public', icon.src))).toBe(true);
    }
  });

  test('only the exact worker registration has inline script permission on each deployment path', () => {
    const local = pagePolicy(registerSnippet('./'));
    const pages = pagePolicy(registerSnippet('/tower-i-barely-know-her/'));
    expect(pages).not.toBe(local);
    for (const policy of [local, pages]) {
      const rules = policy.split('; ');
      expect(rules.find((rule) => rule.startsWith('script-src '))).toMatch(/^script-src 'self' 'sha256-[A-Za-z0-9+/]{43}='$/);
      expect(rules).toContain("script-src-attr 'none'");
      expect(rules).toContain("connect-src 'self'");
      expect(rules).toContain("form-action 'none'");
      expect(rules).toContain("base-uri 'none'");
      expect(rules).toContain("default-src 'none'");
    }
  });

  test('registration follows the base path and stays out of automated browsers', () => {
    const s = registerSnippet('/tower-i-barely-know-her/');
    expect(s).toContain('"/tower-i-barely-know-her/sw.js"');
    expect(s).toContain('navigator.webdriver');
    expect(s).not.toContain('precache-audio');
  });
});
