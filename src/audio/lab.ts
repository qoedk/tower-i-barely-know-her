import type { StageId, TowerId } from '../data/types';
import type { SimEvent } from '../sim/types';
import { barSeconds, bedBar } from './bed';
import { DUCK, MusicDirector, layerTargets, voicingFor, type LayerTargets } from './director';
import { bruteStep, playBeat, trackEnemies } from './engine';
import { ManifestSchema, sceneInfo, trackFor, type Manifest } from './manifest';
import { createMapContext, mapEvent } from './mapping';
import { mixReport, report, voiceCount, type MixReport, type SoundReport } from './measure';
import { mulberry32 } from './scale';
import { SfxBus, buildMaster } from './sfx';
import { SOUNDS, combatFamily, resolvePatch } from './sounds';
import { patchDuration, playPatch } from './synth';
import type { Voicing } from './types';

/**
 * The listening lab (§15.6): renders single effects and whole busy battles offline through the same effects
 * bus, master chain, event mapping and beat as the live engine, and measures the result. Loaded only by the
 * debug hooks (`window.__audio.analyse`, `.battle`), which tools/audio/mix.ts and the browser tests call.
 */
const RATE = 44100;

/** One effect as it is heard at full effects volume: through the effects bus and its reverb, before the master chain. */
export async function analyseSound(id: string, voicing: Voicing = { key: 'D', scale: 'dorian' }): Promise<SoundReport> {
  const def = SOUNDS[id];
  if (!def) throw new Error(`Unknown sound ${id}`);
  const designed = patchDuration(resolvePatch(def, { n: def.demo ?? 1, seed: 1, scale: voicing.scale }));
  const ctx = new OfflineAudioContext(2, Math.ceil((designed + 2) * RATE), RATE);
  const bus = new SfxBus(ctx, ctx.destination, false);
  bus.play({ id, own: true }, 0.01, { voicing, quantise: (t) => t });
  const buf = await ctx.startRendering();
  return report([buf.getChannelData(0), buf.getChannelData(1)], RATE);
}

export interface BattleSpec {
  world: StageId; wave: number;
  /** Game speed: the events arrive this many times faster. */
  speed: number;
  /** Real seconds to render. */
  seconds: number;
  /** Simulation events with their time in simulation seconds from the start of the window; negative times only set the scene. */
  events: [number, SimEvent][];
  /** Tower type by tower id, for effects that name only the tower. */
  towers: Record<number, TowerId>;
  levels?: { master: number; music: number; sfx: number };
  /** Where in the recorded bed to start, in seconds. */
  bedOffset?: number;
  /** Also return the three renders as base64 32-bit float stereo, for the tool to encode. */
  pcm?: boolean;
}

export interface BattleReport {
  sfx: MixReport; music: MixReport; sum: MixReport;
  /** The effects stem again with only the repeated battle sounds in it: no superpowers, upgrades or other single cues. */
  combat: MixReport;
  /** Effects loudness minus music loudness, in dB: negative means the effects sit under the music. `combatRatio` is the same for the combat-only stem. */
  ratio: number; combatRatio: number;
  /** The sounds played most, with how many times. */
  top: [string, number][];
  /** Effects asked for and actually played, per real second, and the voices sounding at once. */
  requestedPerSecond: number; playedPerSecond: number; voicesMax: number; voicesMean: number;
  bed: string;
  pcm?: { sfx: string; music: string; sum: string };
}

let manifest: Promise<Manifest | null> | null = null;
const loadManifest = (): Promise<Manifest | null> => (manifest ??= fetch(`${import.meta.env.BASE_URL}audio/manifest.json`).then(async (r) => ManifestSchema.parse(await r.json())).catch(() => null));

async function renderBattle(spec: BattleSpec, stems: { sfx: boolean; music: boolean; combatOnly?: boolean }): Promise<{ buffer: AudioBuffer; bus: SfxBus; bed: string }> {
  const levels = spec.levels ?? { master: 0.8, music: 0.6, sfx: 0.8 };
  const m = await loadManifest();
  const ctx = new OfflineAudioContext(2, Math.ceil(spec.seconds * RATE), RATE);
  const master = buildMaster(ctx);
  master.gain.value = levels.master;
  const info = sceneInfo(m, spec.world);
  const director = new MusicDirector();
  director.setScene(info, 0);
  director.wave = spec.wave;
  director.inBattle = true;

  const music = ctx.createGain();
  music.gain.value = stems.music ? levels.music : 0;
  const duck = ctx.createGain();
  duck.connect(music).connect(master);
  const track = trackFor(m, spec.world, false);
  let bed = 'procedural';
  if (stems.music) {
    const file = track?.file ? await fetch(`${import.meta.env.BASE_URL}audio/${track.file}`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null) : null;
    if (file) {
      bed = track!.id;
      const src = ctx.createBufferSource();
      src.buffer = file;
      src.loop = true;
      src.connect(duck);
      src.start(0, spec.bedOffset ?? 20);
    } else {
      const bar = barSeconds(info);
      for (let b = 0; b * bar < spec.seconds; b++) playPatch(ctx, duck, null, bedBar(spec.world, info, b), b * bar, { voicing: voicingFor(info), rng: mulberry32(b + 1) });
    }
  }
  const layer = { pulse: duck, shaker: duck, drone: duck } satisfies Record<keyof LayerTargets, AudioNode>;

  const bus = new SfxBus(ctx, master, false);
  bus.level.gain.value = stems.sfx ? levels.sfx : 0;
  bus.speed = spec.speed;
  bus.log = [];
  const map = createMapContext((id) => spec.towers[id] ?? null);
  const bosses = new Set<number>(), brutes = new Set<number>();
  const rnd = mulberry32(99);
  const six = director.sixteenth;
  let step = 0;
  const beatsUntil = (t: number): void => {
    for (; step * six <= t && step * six < spec.seconds; step++) {
      const at = step * six + 0.05;
      director.bossAlive = bosses.size > 0;
      if (stems.music) playBeat(ctx, layer, step, at, director.voicing, layerTargets(spec.wave, bosses.size > 0, true), barSeconds(info), rnd);
      if (step % 8 === 0 && brutes.size > 0) bus.play(bruteStep(brutes.size), at, director);
    }
  };
  for (const [simSeconds, e] of spec.events) {
    const t = simSeconds / spec.speed;
    if (t >= spec.seconds) break;
    trackEnemies(e, bosses, brutes);
    const calls = mapEvent(e, map);
    if (t < 0) continue;
    beatsUntil(t);
    if (e.type === 'bossEnter') {
      const d = e.v === 1 ? DUCK.boss : DUCK.miniBoss;
      duck.gain.setTargetAtTime(10 ** (-d.db / 20), t + 0.05, 0.08);
      duck.gain.setTargetAtTime(1, t + 0.05 + d.seconds, 0.4);
    }
    for (const call of calls) if (!stems.combatOnly || combatFamily(call.id)) bus.play(call, t + 0.05, director);
  }
  beatsUntil(spec.seconds);
  return { buffer: await ctx.startRendering(), bus, bed };
}

function base64(buf: AudioBuffer): string {
  const l = buf.getChannelData(0), r = buf.getChannelData(1);
  const inter = new Float32Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { inter[i * 2] = l[i]!; inter[i * 2 + 1] = r[i]!; }
  const bytes = new Uint8Array(inter.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Render a busy battle three times (effects alone, music alone, both), each through the whole master chain, and measure. */
export async function analyseBattle(spec: BattleSpec): Promise<BattleReport> {
  const chans = (b: AudioBuffer): Float32Array[] => [b.getChannelData(0), b.getChannelData(1)];
  const sfx = await renderBattle(spec, { sfx: true, music: false });
  const music = await renderBattle(spec, { sfx: false, music: true });
  const sum = await renderBattle(spec, { sfx: true, music: true });
  const combat = mixReport(chans((await renderBattle(spec, { sfx: true, music: false, combatOnly: true })).buffer), RATE);
  const s = mixReport(chans(sfx.buffer), RATE), mu = mixReport(chans(music.buffer), RATE);
  const plays = new Map<string, number>();
  for (const v of sfx.bus.log ?? []) plays.set(v.id, (plays.get(v.id) ?? 0) + 1);
  const voices = voiceCount(sfx.bus.log ?? [], spec.seconds);
  return {
    sfx: s, music: mu, sum: mixReport(chans(sum.buffer), RATE), combat, ratio: s.lufs - mu.lufs, combatRatio: combat.lufs - mu.lufs,
    top: [...plays].sort((a, b) => b[1] - a[1]).slice(0, 60),
    requestedPerSecond: sfx.bus.stats.requested / spec.seconds, playedPerSecond: sfx.bus.stats.played / spec.seconds,
    voicesMax: voices.max, voicesMean: voices.mean, bed: music.bed,
    ...(spec.pcm ? { pcm: { sfx: base64(sfx.buffer), music: base64(music.buffer), sum: base64(sum.buffer) } } : {}),
  };
}
