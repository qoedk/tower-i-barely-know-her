import { barSeconds, bedBar } from './bed';
import { voicingFor } from './director';
import { FALLBACK_SCENES, type SceneId, type SceneInfo } from './manifest';
import { mulberry32 } from './scale';
import { SOUNDS, resolvePatch } from './sounds';
import { patchDuration, playPatch } from './synth';
import type { Voicing } from './types';

/**
 * Offline rendering. Nobody building this game can hear it, so the browser tests render every sound and
 * every procedural bed here and measure the result (§15.6). The Hourglass uses the same path at run time.
 */
export interface RenderStats {
  /** Largest absolute sample value; 1 is full scale. */
  peak: number;
  rms: number;
  /** Designed length of the patch in seconds. */
  designed: number;
  /** Time of the last sample above -60 dB relative to the peak. */
  lastAudible: number;
  /** Share of 50 ms windows that contain audible signal. */
  coverage: number;
}

const RATE = 44100;

export function measure(buf: AudioBuffer, designed: number): RenderStats {
  let peak = 0;
  let sum = 0;
  const n = buf.length;
  const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
  for (const d of chans) for (let i = 0; i < n; i++) { const v = Math.abs(d[i]!); if (v > peak) peak = v; sum += v * v; }
  const floor = Math.max(1e-5, peak * 0.001);
  let last = 0;
  const win = Math.floor(buf.sampleRate * 0.05);
  const windows = Math.ceil(n / win);
  const loud = new Uint8Array(windows);
  for (const d of chans) for (let i = 0; i < n; i++) if (Math.abs(d[i]!) > floor) { if (i > last) last = i; loud[Math.floor(i / win)] = 1; }
  return { peak, rms: Math.sqrt(sum / (n * chans.length)), designed, lastAudible: last / buf.sampleRate, coverage: loud.reduce((a, b) => a + b, 0) / windows };
}

/** Render one sound effect dry (no reverb, no master chain) with its demonstration parameters. */
export async function renderSound(id: string, voicing: Voicing = { key: 'D', scale: 'dorian' }, n?: number, seed = 1): Promise<{ buffer: AudioBuffer; stats: RenderStats }> {
  const def = SOUNDS[id];
  if (!def) throw new Error(`Unknown sound ${id}`);
  const patch = resolvePatch(def, { n: n ?? def.demo ?? 1, seed, scale: voicing.scale });
  const designed = patchDuration(patch);
  const ctx = new OfflineAudioContext(2, Math.ceil((designed + 0.5) * RATE), RATE);
  playPatch(ctx, ctx.destination, null, patch, 0, { voicing, rng: mulberry32(seed) });
  const buffer = await ctx.startRendering();
  return { buffer, stats: measure(buffer, designed) };
}

/** Render the first `bars` bars of a scene's procedural bed. */
export async function renderBed(scene: SceneId, bars = 8, info: SceneInfo = FALLBACK_SCENES[scene]): Promise<{ buffer: AudioBuffer; stats: RenderStats }> {
  const bar = barSeconds(info);
  // Pads ring for three bars from the last even bar.
  const seconds = (bars + 2) * bar + 1;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const voicing = voicingFor(info);
  for (let b = 0; b < bars; b++) playPatch(ctx, ctx.destination, null, bedBar(scene, info, b), b * bar, { voicing, rng: mulberry32(b + 1) });
  const buffer = await ctx.startRendering();
  return { buffer, stats: measure(buffer, seconds - 1) };
}
