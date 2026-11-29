import type { SoundCall } from './mapping';
import { panOf } from './mapping';
import { mulberry32 } from './scale';
import { SOUNDS, resolvePatch } from './sounds';
import { makeReverb, playPatch } from './synth';
import type { Patch, Voicing } from './types';
import { VoiceLimiter } from './voices';

/**
 * The sound-effect mixer: every effect in the game goes through `SfxBus.play`. It takes a BaseAudioContext
 * and an explicit clock, so exactly the same code plays live and renders a whole battle offline for the mix
 * measurements (tools/audio/mix.ts, docs/audio/).
 */

/** What the bus needs from the MusicDirector. */
export interface SfxClock { voicing: Voicing; quantise(now: number): number }

export interface Played { t: number; patch: Patch; gain: number; pan: number; shift: number; cents: number; seed: number; voicing: Voicing }

/** One started voice, kept only when `log` is switched on (the mix report counts simultaneous voices from it). */
export interface VoiceLog { id: string; start: number; end: number }

interface Handle { out: GainNode; level: number; log: VoiceLog | null }

/** How long the record of played effects is kept, in seconds (the Hourglass replays the last six). */
const RECENT_SECONDS = 7;

/** Master: volume, then a gentle compressor, then a limiter so nothing can clip (§15.4). Returns the volume node. */
export function buildMaster(ctx: BaseAudioContext): GainNode {
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 2.5; comp.attack.value = 0.012; comp.release.value = 0.3;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.12;
  master.connect(comp).connect(limiter).connect(ctx.destination);
  return master;
}

export class SfxBus {
  /** The effects volume from the settings. */
  readonly level: GainNode;
  readonly send: GainNode;
  readonly recent: Played[] = [];
  /** Requests and plays so far, and (if `log` is an array) every voice started. */
  readonly stats = { requested: 0, played: 0 };
  log: VoiceLog[] | null = null;
  /** Game speed (1 to 3). */
  speed = 1;
  private limiter = new VoiceLimiter<Handle>();
  private plays = 0;

  constructor(readonly ctx: BaseAudioContext, dest: AudioNode, private readonly live = true) {
    this.level = ctx.createGain();
    this.level.connect(dest);
    this.send = ctx.createGain();
    this.send.connect(makeReverb(ctx)).connect(this.level);
  }

  /** Play one effect at clock time `now` (seconds on this context's clock). */
  play(call: SoundCall, now: number, clock: SfxClock): void {
    const ctx = this.ctx;
    const def = SOUNDS[call.id];
    if (!def) return;
    this.stats.requested++;
    const prio = def.prio ?? 1;
    // Power sounds are also triggered by the effects that announce them, so they share one long gap.
    const gap = def.gap ?? (call.id.endsWith('.power') ? 800 : 0);
    const grant = this.limiter.request(call.id, now, prio, gap);
    if (!grant) return;
    if (grant.stolen) this.fade(grant.stolen, now, 0.02);

    const seed = ++this.plays * 2654435761;
    const rnd = mulberry32(seed);
    // Nothing repeats mechanically (§15.1): each play differs a little in pitch, level and timing.
    const shift = def.degs ? def.degs[Math.floor(rnd() * def.degs.length)]! : 0;
    const cents = (rnd() * 2 - 1) * (def.cents ?? 6);
    const level = (call.gain ?? 1) * 10 ** (((rnd() * 2 - 1) * (def.jitter ?? 1.5)) / 20);
    const isUi = def.group === 'ui';
    // Interface feedback and the player's own actions are never delayed.
    const start = call.own || isUi ? now : (def.quant ? clock.quantise(now) : now) + (def.quant ? 0 : rnd() * 0.008);
    const voicing = clock.voicing;
    const patch = resolvePatch(def, { n: call.n ?? def.demo ?? 1, seed: call.seed ?? 1, scale: voicing.scale });
    const pan = panOf(call.x, call.z);
    const voice = playPatch(ctx, this.level, this.send, patch, start + 0.004, { voicing, gain: level, pan, shift, cents, rng: rnd });
    const entry = this.log ? { id: call.id, start: start + 0.004, end: voice.end } : null;
    if (entry) this.log!.push(entry);
    this.limiter.add(call.id, voice.end, prio, { out: voice.out, level, log: entry });
    this.stats.played++;
    if (this.live) setTimeout(() => voice.out.disconnect(), (voice.end - now + 2.5) * 1000);

    this.recent.push({ t: start, patch, gain: level, pan, shift, cents, seed, voicing });
    while (this.recent.length && this.recent[0]!.t < now - RECENT_SECONDS) this.recent.shift();
  }

  private fade(h: Handle, now: number, seconds: number): void {
    const g = h.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(h.level, now);
    g.linearRampToValueAtTime(0, now + seconds);
    // For counting, a voice being faded out to make room has already gone.
    if (h.log) h.log.end = Math.min(h.log.end, now);
  }
}
