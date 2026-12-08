import { expect, test } from '@playwright/test';
import type { BattleReport, BattleSpec } from '../../src/audio/lab';
import type { SoundReport } from '../../src/audio/measure';
import { combatFamily } from '../../src/audio/sounds';
import { captureBattle } from '../../tools/audio/battle';
import { boot, call } from './helpers';

/**
 * Nobody who built the audio can hear it (BRIEF §15.6), so these tests listen with numbers: every sound
 * definition must construct, render non-silent output below full scale in an OfflineAudioContext, and last
 * as long as it was designed to. The same goes for the procedural bed of every world.
 */
interface Stats {
  peak: number;
  rms: number;
  designed: number;
  lastAudible: number;
  coverage: number;
}
interface AudioDebug {
  sounds(): string[];
  scenes(): string[];
  renderSound(id: string): Promise<Stats>;
  renderBed(scene: string): Promise<Stats>;
  state(): { context: string; scene: string | null; manifest: boolean; tracks: number };
  yesterday(): Promise<boolean>;
  yesterdayWhy(): string;
  rotation(times?: { lead?: number; hold?: number; fade?: number; preload?: number }): {
    bed: string | null;
    count: number;
    held: number;
  };
  analyse(id: string): Promise<SoundReport>;
  battle(spec: BattleSpec): Promise<BattleReport>;
  api: {
    listSounds(): { id: string; group: string }[];
    playSound(id: string): void;
    ui(name: string): void;
    listTracks(): { id: string; world: string; role: string; source: string }[];
    playTrack(id: string): void;
    stopTrack(): void;
    setScene(s: string | null): void;
  };
}
declare global {
  interface Window {
    __audio: AudioDebug;
  }
}

test('every sound definition renders audibly, below full scale, for its designed length', async ({
  page,
}) => {
  const problems = await boot(page);
  const results = await page.evaluate(async () => {
    const out: Record<string, Stats | { error: string }> = {};
    for (const id of window.__audio.sounds()) {
      try {
        out[id] = await window.__audio.renderSound(id);
      } catch (e) {
        out[id] = { error: String(e) };
      }
    }
    return out;
  });
  const ids = Object.keys(results);
  expect(ids.length).toBeGreaterThanOrEqual(80);
  for (const id of ids) {
    const r = results[id]!;
    expect('error' in r ? r.error : '', `${id} failed to construct`).toBe('');
    const s = r as Stats;
    expect(s.peak, `${id} is silent`).toBeGreaterThan(0.01);
    expect(s.rms, `${id} is silent`).toBeGreaterThan(0.0005);
    expect(s.peak, `${id} reaches full scale`).toBeLessThan(0.89); // -1 dBFS before the master chain
    expect(s.lastAudible, `${id} rings past its designed length`).toBeLessThanOrEqual(s.designed + 0.06);
    expect(s.lastAudible, `${id} ends long before its designed length`).toBeGreaterThanOrEqual(
      s.designed * 0.3,
    );
  }
  expect(problems).toEqual([]);
});

/**
 * The calm mix (1.2.2). The owner played on a phone and found the battle "too loud and shrill", so the sounds a
 * busy wave repeats are held to ceilings here, measured as they are heard: through the effects bus at full
 * effects volume. docs/audio/mix-after.md has the figures these limits were set from; the ceilings leave room
 * for a retune, not for a return to the bright set (which measured 1.9 to 2.9 kHz, 14 to 23% above 4 kHz).
 */
// @mix: the long offline renders run in `bun run test:mix` (CI and the tag deploy), not in `bun run verify`.
test('the sounds a battle repeats are dark, soft-edged and quiet', { tag: '@mix' }, async ({ page }) => {
  const problems = await boot(page);
  const results = await page.evaluate(async () => {
    const out: Record<string, SoundReport> = {};
    for (const id of window.__audio.sounds()) out[id] = await window.__audio.analyse(id);
    return out;
  });
  const combat = Object.keys(results).filter((id) => combatFamily(id) !== null);
  expect(combat.length).toBeGreaterThanOrEqual(30);
  const mean = (ids: string[], f: (r: SoundReport) => number): number =>
    ids.reduce((a, id) => a + f(results[id]!), 0) / ids.length;
  for (const id of combat) {
    const r = results[id]!;
    expect(r.peakDb, `${id} is silent`).toBeGreaterThan(-45);
    expect(r.centroid, `${id} spectral centroid in Hz`).toBeLessThan(1500);
    expect(r.phoneCentroid, `${id} centroid on a phone speaker in Hz`).toBeLessThan(1700);
    expect(r.above4k, `${id} share of energy above 4 kHz`).toBeLessThan(0.03);
    expect(r.attackMs, `${id} attack in ms`).toBeGreaterThanOrEqual(4);
    expect(r.sharpness, `${id} has a hard transient`).toBeLessThan(0.8);
    expect(r.peakDb, `${id} peak in dBFS at full effects volume`).toBeLessThan(-10);
    expect(r.lufs, `${id} level in LUFS at full effects volume`).toBeLessThan(-22);
  }
  for (const family of ['fire', 'impact', 'death'] as const) {
    const ids = combat.filter((id) => combatFamily(id) === family);
    expect(
      mean(ids, (r) => r.centroid),
      `${family} family centroid`,
    ).toBeLessThan(1200);
    expect(
      mean(ids, (r) => r.above4k),
      `${family} family energy above 4 kHz`,
    ).toBeLessThan(0.01);
    expect(
      mean(ids, (r) => r.above2k),
      `${family} family energy above 2 kHz`,
    ).toBeLessThan(0.1);
  }
  // Cues are still cues: the ones a player must not miss are well above the battle's own sounds.
  const loudestCombat = Math.max(...combat.map((id) => results[id]!.lufs));
  for (const id of [
    'world.leak',
    'boss.entrance.big',
    'boss.entrance.mini',
    'tower.sun.power',
    'tower.tide.power',
    'ui.power.gold',
  ]) {
    expect(results[id]!.lufs, `${id} is a clear cue`).toBeGreaterThan(loudestCombat + 2);
    expect(results[id]!.lufs, `${id} is a clear cue`).toBeGreaterThan(-24);
  }
  for (const id of [
    'ui.waveStart',
    'ui.waveCleared',
    'ui.egg',
    'ui.victory',
    'tower.archer.upgrade',
    'tower.frost.upgrade',
    'tower.downgrade',
  ])
    expect(results[id]!.lufs, `${id} is audible`).toBeGreaterThan(-36);
  // The owner singled out the Archer and the Hourglass as sharp: everything of theirs, and of the Crane Loft (the
  // same wire pluck), is held to the soft set's limits, upgrades and superpowers included. They measured 1.8 to 8.5 kHz.
  for (const tower of ['archer', 'hourglass', 'crane']) {
    for (const kind of ['fire', 'impact', 'upgrade', 'power']) {
      const r = results[`tower.${tower}.${kind}`]!;
      expect(r.centroid, `tower.${tower}.${kind} centroid in Hz`).toBeLessThan(1800);
      expect(r.above4k, `tower.${tower}.${kind} energy above 4 kHz`).toBeLessThan(0.03);
      expect(r.attackMs, `tower.${tower}.${kind} attack in ms`).toBeGreaterThanOrEqual(3.5);
      expect(r.sharpness, `tower.${tower}.${kind} has a hard transient`).toBeLessThan(0.8);
    }
  }
  expect(results['tower.downgrade']!.lufs).toBeLessThan(results['tower.frost.upgrade']!.lufs);
  expect(problems).toEqual([]);
});

test('a busy battle sits under the music at 1x and at 3x, and never clips', { tag: '@mix' }, async ({ page, browserName }) => {
  // Eight offline renders of twenty seconds each: slow on a loaded machine, so this one test is given longer.
  test.setTimeout(600_000);
  // The master chain's compressors are not the same in every engine; the figures and limits are Chromium's.
  test.skip(browserName !== 'chromium', 'mix figures are measured in Chromium');
  const problems = await boot(page);
  // The busiest 20 seconds of Japan's wave 8 on Medium, as the competent bot really played it (tools/audio/battle.ts).
  const battle = captureBattle('japan', 'medium', 8, 60);
  const mix: Record<number, BattleReport> = {};
  for (const speed of [1, 3]) {
    const spec: BattleSpec = {
      world: 'japan',
      wave: 8,
      speed,
      seconds: 20,
      events: battle.events,
      towers: battle.towers,
    };
    mix[speed] = await page.evaluate((s) => window.__audio.battle(s), spec);
  }
  for (const speed of [1, 3]) {
    const m = mix[speed]!;
    expect(m.bed, 'the recorded bed played').toBe('japan-calm');
    // The repeated battle sounds sit clearly under the music (they were 5 to 7 dB over it).
    expect(m.combatRatio, `${speed}x combat minus music in dB`).toBeLessThan(-6);
    expect(m.combatRatio, `${speed}x combat is still audible`).toBeGreaterThan(-16);
    expect(m.sfx.phone.above4k, `${speed}x effects energy above 4 kHz on a phone`).toBeLessThan(0.02);
    expect(m.sfx.phone.centroid, `${speed}x effects centroid on a phone`).toBeLessThan(1400);
    expect(m.sum.peakDb, `${speed}x mix peak in dBFS`).toBeLessThan(-2);
    // Density: fast-forward asks for twice as much and gets no more.
    expect(m.voicesMax, `${speed}x voices at once`).toBeLessThanOrEqual(12);
    expect(m.voicesMean, `${speed}x voices on average`).toBeLessThan(5);
    expect(m.playedPerSecond, `${speed}x effects per second`).toBeLessThan(14);
    expect(m.playedPerSecond, `${speed}x the battle is not silent`).toBeGreaterThan(4);
  }
  // With the superpowers and purchases that fall in the window the whole effects stem is still under the music at 1x.
  expect(mix[1]!.ratio, '1x effects minus music in dB').toBeLessThan(-3);
  expect(mix[3]!.ratio, '3x effects minus music in dB').toBeLessThan(2);
  expect(mix[3]!.requestedPerSecond).toBeGreaterThan(mix[1]!.requestedPerSecond * 1.5);
  expect(mix[3]!.playedPerSecond).toBeLessThan(mix[1]!.playedPerSecond + 2);
  expect(problems).toEqual([]);
});

test('the procedural bed renders for the menu and every world', { tag: '@mix' }, async ({ page }) => {
  const problems = await boot(page);
  const results = await page.evaluate(async () => {
    const out: Record<string, Stats> = {};
    for (const scene of window.__audio.scenes()) out[scene] = await window.__audio.renderBed(scene);
    return out;
  });
  expect(Object.keys(results).sort()).toEqual([
    'atlantis',
    'aztec',
    'barcelona',
    'budapest',
    'capetown',
    'china',
    'copenhagen',
    'egypt',
    'faroe',
    'greece',
    'hamburg',
    'helsingor',
    'india',
    'japan',
    'kanagawa',
    'menu',
    'milan',
    'norse',
    'oslo',
    'paris',
    'saintmichel',
    'strasbourg',
    'tromso',
    'venice',
    'vienna',
  ]);
  for (const [scene, s] of Object.entries(results)) {
    expect(s.peak, `${scene} bed is silent`).toBeGreaterThan(0.02);
    expect(s.peak, `${scene} bed is too loud`).toBeLessThan(0.7);
    expect(s.rms, `${scene} bed is silent`).toBeGreaterThan(0.003);
    // A bed is continuous: the pad and drone leave no long holes.
    expect(s.coverage, `${scene} bed has gaps`).toBeGreaterThan(0.8);
  }
  expect(problems).toEqual([]);
});

test('the Training Ground drifts through the other beds with slow cross-fades, and stops cleanly', async ({
  page,
}) => {
  const problems = await boot(page);
  await page.mouse.click(5, 5);
  await page.waitForFunction(
    () => window.__audio.state().context === 'running' && window.__audio.state().manifest,
    null,
    { timeout: 90_000 },
  );
  // Outside the Training Ground nothing rotates.
  expect(await page.evaluate(() => window.__audio.rotation())).toMatchObject({ bed: null, count: 0 });
  // The real timings are 20 s, then 105 s a bed with 10 s cross-fades; the test runs the same machinery in seconds.
  const beds = await page.evaluate(async () => {
    const a = window.__audio;
    a.rotation({ lead: 1.5, hold: 3, fade: 1, preload: 1.2 });
    a.api.setScene('training');
    const seen: string[] = [a.rotation().bed ?? 'none'];
    let held = 0;
    const until = Date.now() + 60_000;
    while (a.rotation().count < 5 && Date.now() < until) {
      await new Promise((r) => setTimeout(r, 100));
      const s = a.rotation();
      if (s.bed && s.bed !== seen[seen.length - 1]) seen.push(s.bed);
      held = Math.max(held, s.held);
    }
    return { seen, held, scene: a.state().scene, count: a.rotation().count };
  });
  // It starts on the Training Ground's own bed, and the scene is still the Training Ground throughout.
  expect(beds.seen[0]).toBe('training');
  expect(beds.scene).toBe('training');
  expect(beds.count).toBeGreaterThanOrEqual(5);
  const worlds = beds.seen.slice(1);
  expect(worlds.length).toBeGreaterThanOrEqual(5);
  for (const w of worlds)
    expect(['menu', 'greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown']).toContain(w);
  // No bed twice in the first round, so none twice running.
  expect(new Set(worlds.slice(0, 8)).size).toBe(worlds.slice(0, 8).length);
  // Recordings are fetched one at a time and let go: never the whole set (the menu theme may still be held from the title).
  expect(beds.held).toBeLessThanOrEqual(4);
  // Leaving stops it: the menu theme is the scene again and nothing rotates on.
  const after = await page.evaluate(async () => {
    const a = window.__audio;
    a.api.setScene('menu');
    await new Promise((r) => setTimeout(r, 4000));
    return { now: a.rotation(), scene: a.state().scene };
  });
  expect(after.scene).toBe('menu');
  expect(after.now).toMatchObject({ bed: null, count: 0 });
  // The Sound Test still auditions a bed over it.
  await page.evaluate(async () => {
    const a = window.__audio.api;
    a.setScene('training');
    a.playTrack('japan-calm');
    await new Promise((r) => setTimeout(r, 300));
    a.stopTrack();
    a.setScene('menu');
  });
  expect(problems).toEqual([]);
});

test('live: unlocks on a gesture, loads the manifest, plays every sound and track without errors', async ({
  page,
}) => {
  const problems = await boot(page);
  await page.mouse.click(5, 5);
  // Unlocking decodes nothing yet, but on a loaded machine the context can take a long while to start.
  await page.waitForFunction(
    () => window.__audio.state().context === 'running' && window.__audio.state().manifest,
    null,
    { timeout: 90_000 },
  );
  const s = await page.evaluate(() => window.__audio.state());
  expect(s.scene).toBe('menu');
  expect(s.tracks).toBeGreaterThanOrEqual(8);
  const tracks = await page.evaluate(() => window.__audio.api.listTracks());
  expect(tracks.map((t) => t.world).sort()).toEqual([
    'atlantis',
    'aztec',
    'barcelona',
    'budapest',
    'capetown',
    'china',
    'copenhagen',
    'egypt',
    'faroe',
    'greece',
    'hamburg',
    'helsingor',
    'india',
    'japan',
    'kanagawa',
    'menu',
    'milan',
    'norse',
    'oslo',
    'paris',
    'saintmichel',
    'strasbourg',
    'tromso',
    'venice',
    'vienna',
  ]);
  // Every recording named in the manifest is served and decodes.
  const decoded = await page.evaluate(async () => {
    const m = (await (await fetch('audio/manifest.json')).json()) as {
      tracks: { id: string; file: string | null; seconds: number }[];
    };
    const ctx = new OfflineAudioContext(2, 1, 44100);
    const out: Record<string, number> = {};
    for (const t of m.tracks)
      if (t.file)
        out[t.id] = Math.abs(
          (await ctx.decodeAudioData(await (await fetch(`audio/${t.file}`)).arrayBuffer())).duration -
            t.seconds,
        );
    return out;
  });
  for (const [id, drift] of Object.entries(decoded))
    expect(drift, `${id} length differs from the manifest`).toBeLessThan(0.2);
  await page.evaluate(async () => {
    const a = window.__audio.api;
    for (const { id } of a.listSounds()) a.playSound(id);
    for (const name of ['hover', 'click', 'coin']) a.ui(name);
    for (const t of a.listTracks()) {
      a.playTrack(t.id);
      await new Promise((r) => setTimeout(r, 60));
    }
    a.stopTrack();
    for (const scene of ['greece', 'japan', null, 'menu']) {
      a.setScene(scene);
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  // The Hourglass's reversed replay covers the last six seconds only. Starting every sound and every track at
  // once can keep a slow machine busy for longer than that (16 s were measured in CI), so the replay is asked
  // for straight after a few fresh sounds, once the first of them has had time to sound.
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const a = window.__audio.api;
          for (const { id } of a.listSounds().slice(0, 3)) a.playSound(id);
          await new Promise((r) => setTimeout(r, 400));
          return (await window.__audio.yesterday()) || window.__audio.yesterdayWhy();
        }),
      { timeout: 20_000 },
    )
    .toBe(true);
  // A real battle drives the event mapping end to end.
  await call(page, 'start', 'greece', 'superEasy', 7);
  for (const [x, z] of [
    [8, 11],
    [9, 11],
  ] as const)
    await call(page, 'place', 'archer', x, z);
  await call(page, 'play');
  await call(page, 'advance', 60 * 40);
  await expect.poll(() => page.evaluate(() => window.__audio.state().scene)).toBe('greece');
  expect(problems).toEqual([]);
});
