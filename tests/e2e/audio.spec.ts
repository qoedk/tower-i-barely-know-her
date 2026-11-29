import { expect, test } from '@playwright/test';
import { boot, call } from './helpers';

/**
 * Nobody who built the audio can hear it (BRIEF §15.6), so these tests listen with numbers: every sound
 * definition must construct, render non-silent output below full scale in an OfflineAudioContext, and last
 * as long as it was designed to. The same goes for the procedural bed of every world.
 */
interface Stats { peak: number; rms: number; designed: number; lastAudible: number; coverage: number }
interface AudioDebug {
  sounds(): string[]; scenes(): string[];
  renderSound(id: string): Promise<Stats>; renderBed(scene: string): Promise<Stats>;
  state(): { context: string; scene: string | null; manifest: boolean; tracks: number };
  yesterday(): Promise<boolean>;
  api: {
    listSounds(): { id: string; group: string }[]; playSound(id: string): void; ui(name: string): void;
    listTracks(): { id: string; world: string; role: string; source: string }[]; playTrack(id: string): void; stopTrack(): void; setScene(s: string | null): void;
  };
}
declare global { interface Window { __audio: AudioDebug } }

test('every sound definition renders audibly, below full scale, for its designed length', async ({ page }) => {
  const problems = await boot(page);
  const results = await page.evaluate(async () => {
    const out: Record<string, Stats | { error: string }> = {};
    for (const id of window.__audio.sounds()) {
      try { out[id] = await window.__audio.renderSound(id); } catch (e) { out[id] = { error: String(e) }; }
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
    expect(s.lastAudible, `${id} ends long before its designed length`).toBeGreaterThanOrEqual(s.designed * 0.3);
  }
  expect(problems).toEqual([]);
});

test('the procedural bed renders for the menu and every world', async ({ page }) => {
  const problems = await boot(page);
  const results = await page.evaluate(async () => {
    const out: Record<string, Stats> = {};
    for (const scene of window.__audio.scenes()) out[scene] = await window.__audio.renderBed(scene);
    return out;
  });
  expect(Object.keys(results).sort()).toEqual(['aztec', 'china', 'egypt', 'greece', 'japan', 'kanagawa', 'menu', 'norse']);
  for (const [scene, s] of Object.entries(results)) {
    expect(s.peak, `${scene} bed is silent`).toBeGreaterThan(0.02);
    expect(s.peak, `${scene} bed is too loud`).toBeLessThan(0.7);
    expect(s.rms, `${scene} bed is silent`).toBeGreaterThan(0.003);
    // A bed is continuous: the pad and drone leave no long holes.
    expect(s.coverage, `${scene} bed has gaps`).toBeGreaterThan(0.8);
  }
  expect(problems).toEqual([]);
});

test('live: unlocks on a gesture, loads the manifest, plays every sound and track without errors', async ({ page }) => {
  const problems = await boot(page);
  await page.mouse.click(5, 5);
  // Unlocking decodes nothing yet, but on a loaded machine the context can take a long while to start.
  await page.waitForFunction(() => window.__audio.state().context === 'running' && window.__audio.state().manifest, null, { timeout: 90_000 });
  const s = await page.evaluate(() => window.__audio.state());
  expect(s.scene).toBe('menu');
  expect(s.tracks).toBeGreaterThanOrEqual(8);
  const tracks = await page.evaluate(() => window.__audio.api.listTracks());
  expect(tracks.map((t) => t.world).sort()).toEqual(['aztec', 'china', 'egypt', 'greece', 'japan', 'kanagawa', 'menu', 'norse']);
  // Every recording named in the manifest is served and decodes.
  const decoded = await page.evaluate(async () => {
    const m = (await (await fetch('audio/manifest.json')).json()) as { tracks: { id: string; file: string | null; seconds: number }[] };
    const ctx = new OfflineAudioContext(2, 1, 44100);
    const out: Record<string, number> = {};
    for (const t of m.tracks) if (t.file) out[t.id] = Math.abs((await ctx.decodeAudioData(await (await fetch(`audio/${t.file}`)).arrayBuffer())).duration - t.seconds);
    return out;
  });
  for (const [id, drift] of Object.entries(decoded)) expect(drift, `${id} length differs from the manifest`).toBeLessThan(0.2);
  await page.evaluate(async () => {
    const a = window.__audio.api;
    for (const { id } of a.listSounds()) a.playSound(id);
    for (const name of ['hover', 'click', 'coin']) a.ui(name);
    for (const t of a.listTracks()) { a.playTrack(t.id); await new Promise((r) => setTimeout(r, 60)); }
    a.stopTrack();
    for (const scene of ['greece', 'japan', null, 'menu']) { a.setScene(scene); await new Promise((r) => setTimeout(r, 60)); }
  });
  // The Hourglass's reversed replay has something to replay after all of that.
  expect(await page.evaluate(() => window.__audio.yesterday())).toBe(true);
  // A real battle drives the event mapping end to end.
  await call(page, 'start', 'greece', 'superEasy', 7);
  for (const [x, z] of [[8, 11], [9, 11]] as const) await call(page, 'place', 'archer', x, z);
  await call(page, 'play');
  await call(page, 'advance', 60 * 40);
  await expect.poll(() => page.evaluate(() => window.__audio.state().scene)).toBe('greece');
  expect(problems).toEqual([]);
});
