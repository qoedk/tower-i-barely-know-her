import type { SoundCall } from './mapping';
import { panOf } from './mapping';
import { mulberry32 } from './scale';
import { SOUNDS, combatFamily, resolvePatch, type CombatFamily } from './sounds';
import { makeReverb, playPatch } from './synth';
import type { Patch, Voicing } from './types';
import { VoiceLimiter } from './voices';

/**
 * The sound-effect mixer: every effect in the game goes through `SfxBus.play`. It takes a BaseAudioContext
 * and an explicit clock, so exactly the same code plays live and renders a whole battle offline for the mix
 * measurements (tools/audio/mix.ts, docs/audio/).
 *
 * Effects are of two kinds. A CUE is heard once and is meant to be noticed: a boss arriving, a leak, a
 * superpower, an upgrade, the interface. COMBAT sounds are the ones a busy wave repeats many times a second:
 * tower fire, impacts, deaths, footsteps, the coin of each kill (`combatFamily` in sounds/index.ts). Cues go
 * straight to the effects volume. Combat sounds go through their own bus, which keeps the battle soft, warm
 * and under the music however much is happening:
 *
 *   voices ─> crowd gain ─> low-pass ─> high-shelf cut ─> soft limiter ─> trim ─┐
 *        └──> reverb send (trimmed, band-limited) ─> reverb ───────────────────┼─> effects volume ─> master
 *   cues ─> pace gain ─────────────────────────────────────────────────────────┘
 *
 * and through a density budget before they are played at all (`FAMILY`, `COMBAT`).
 */

/**
 * The combat bus, in one place. These numbers were set by measurement (docs/audio/mix-after.md) to answer
 * the owner's "too loud and shrill": the effects of a busy wave sit 6 to 10 dB under the music.
 */
export const COMBAT = {
  /** Level of the whole combat bus against cues, linear. */
  trim: 1.25,
  /** 12 dB per octave low-pass, in hertz, and a shelf that takes more off above `shelfHz`. Phone speakers exaggerate 2 to 5 kHz. */
  lowpass: 3400,
  shelfHz: 2500,
  shelfDb: -5,
  /** The soft limiter leaves the signal alone below `knee` and bends it so that it never passes `ceiling` (linear, before the trim). */
  knee: 0.3,
  ceiling: 0.7,
  /** Share of each combat sound's reverb send that is kept, and the band that reaches the reverb, so tails cannot build into a roar. */
  sendTrim: 0.6,
  sendHighpass: 180,
  /** Each new voice is turned down as more combat voices are already sounding: gain = 1 / sqrt(1 + crowd * voices). */
  crowd: 0.5,
  /** A sound refused within `mergeWindow` seconds of its twin makes the twin a little fuller instead: `mergeBoost` each time, at most `mergeMax`. */
  mergeWindow: 0.07,
  mergeBoost: 1.12,
  mergeMax: 1.4,
  /** At game speed s every minimum gap is stretched by 1 + speedGap * (s - 1) and every family budget cut by speedRate * (s - 1): fast-forward is thinner, not denser. */
  speedGap: 0.5,
  speedRate: 0.1,
  /** Cues are not thinned, so at game speed s they are turned down instead, by cuePace * (s - 1) of their level: three superpowers in a breath are not three times as loud. */
  cuePace: 0.25,
  /** A voice cut to make room fades over this many seconds. */
  stealFade: 0.03,
} as const;

/** Per family: voices at once, and a budget of plays per second with a small allowance for a burst. */
export const FAMILY: Record<CombatFamily, { voices: number; rate: number; burst: number }> = {
  fire: { voices: 4, rate: 4, burst: 3 },
  impact: { voices: 3, rate: 3.5, burst: 2 },
  death: { voices: 2, rate: 2, burst: 2 },
  other: { voices: 3, rate: 3, burst: 2 },
};

/** What the bus needs from the MusicDirector. */
export interface SfxClock {
  voicing: Voicing;
  quantise(now: number): number;
}

export interface Played {
  t: number;
  patch: Patch;
  gain: number;
  pan: number;
  shift: number;
  cents: number;
  seed: number;
  voicing: Voicing;
}

/** One started voice, kept only when `log` is switched on (the mix report counts simultaneous voices from it). */
export interface VoiceLog {
  id: string;
  start: number;
  end: number;
}

interface Handle {
  out: GainNode;
  level: number;
  log: VoiceLog | null;
  cut?: boolean;
}

/**
 * Level of the effects reverb's return, linear. The generated impulse (synth.ts `makeReverb`) has a gain of
 * 21 to 27 dB on anything sustained, so at full return a sound that sent a third of itself to the reverb came
 * back four times louder than it went in: most cues peaked above full scale before the master limiter and sat
 * 5 to 16 dB over the music. This return takes 10 dB off every tail.
 */
export const REVERB_RETURN = 0.3;

/** How long the record of played effects is kept, in seconds (the Hourglass replays the last six). */
const RECENT_SECONDS = 7;

/** Master: volume, then a gentle compressor, then a limiter so nothing can clip (§15.4). Returns the volume node. */
export function buildMaster(ctx: BaseAudioContext): GainNode {
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 14;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.012;
  comp.release.value = 0.3;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  master.connect(comp).connect(limiter).connect(ctx.destination);
  return master;
}

/** The soft limiter's transfer curve: a straight line up to the knee, then a tanh bend towards the ceiling. */
export function softLimit(x: number, knee: number = COMBAT.knee, ceiling: number = COMBAT.ceiling): number {
  const a = Math.abs(x);
  return a <= knee ? x : Math.sign(x) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
}

/** The crowd gain for a new combat voice when `voices` are already sounding. */
export const crowdGain = (voices: number): number => 1 / Math.sqrt(1 + COMBAT.crowd * voices);

/**
 * A budget of plays per second for one family: it refills at `rate` and holds at most `burst`. Pure arithmetic on
 * the caller's clock, so the unit tests can run a whole battle through it.
 */
export class Budget {
  private tokens: number;
  private last = -Infinity;
  constructor(
    readonly rate: number,
    readonly burst: number,
  ) {
    this.tokens = burst;
  }
  /** True if a play is affordable at `now` with the rate scaled by `scale`. Does not spend. */
  has(now: number, scale = 1): boolean {
    if (now > this.last) {
      this.tokens = Math.min(
        this.burst,
        this.tokens + (this.last === -Infinity ? 0 : (now - this.last) * this.rate * scale),
      );
      this.last = now;
    }
    return this.tokens >= 1;
  }
  spend(): void {
    this.tokens -= 1;
  }
}

export class SfxBus {
  /** The effects volume from the settings. */
  readonly level: GainNode;
  /** Where cues go, and their reverb send. */
  readonly cues: GainNode;
  readonly send: GainNode;
  /** Where combat voices go, and their (trimmed, band-limited) reverb send. */
  readonly combat: GainNode;
  readonly combatSend: GainNode;
  readonly recent: Played[] = [];
  /** Requests and plays so far, and (if `log` is an array) every voice started. */
  readonly stats = { requested: 0, played: 0 };
  log: VoiceLog[] | null = null;
  private pace = 1;
  private limiter = new VoiceLimiter<Handle>();
  private budgets: Record<CombatFamily, Budget> = {
    fire: new Budget(FAMILY.fire.rate, FAMILY.fire.burst),
    impact: new Budget(FAMILY.impact.rate, FAMILY.impact.burst),
    death: new Budget(FAMILY.death.rate, FAMILY.death.burst),
    other: new Budget(FAMILY.other.rate, FAMILY.other.burst),
  };
  private twins = new Map<string, { h: Handle; t: number; boost: number }>();
  private plays = 0;

  constructor(
    readonly ctx: BaseAudioContext,
    dest: AudioNode,
    private readonly live = true,
  ) {
    this.level = ctx.createGain();
    this.level.connect(dest);
    const reverb = makeReverb(ctx);
    const back = ctx.createGain();
    back.gain.value = REVERB_RETURN;
    reverb.connect(back).connect(this.level);
    this.send = ctx.createGain();
    this.send.connect(reverb);
    this.cues = ctx.createGain();
    this.cues.connect(this.level);

    this.combat = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = COMBAT.lowpass;
    lp.Q.value = 0.6;
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = COMBAT.shelfHz;
    shelf.gain.value = COMBAT.shelfDb;
    const soft = ctx.createWaveShaper();
    const N = 2049;
    soft.curve = Float32Array.from({ length: N }, (_, i) => softLimit((i / (N - 1)) * 2 - 1));
    soft.oversample = '2x';
    const trim = ctx.createGain();
    trim.gain.value = COMBAT.trim;
    // Voices come and go in mono and stereo; a filter whose input width changes can click (Firefox warns of it),
    // so the bus filters are fixed at two channels.
    for (const f of [lp, shelf]) {
      f.channelCount = 2;
      f.channelCountMode = 'explicit';
    }
    this.combat.connect(lp).connect(shelf).connect(soft).connect(trim).connect(this.level);

    this.combatSend = ctx.createGain();
    this.combatSend.gain.value = COMBAT.sendTrim * COMBAT.trim;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = COMBAT.sendHighpass;
    hp.Q.value = 0.7;
    const slp = ctx.createBiquadFilter();
    slp.type = 'lowpass';
    slp.frequency.value = COMBAT.lowpass;
    slp.Q.value = 0.6;
    for (const f of [hp, slp]) {
      f.channelCount = 2;
      f.channelCountMode = 'explicit';
    }
    this.combatSend.connect(hp).connect(slp).connect(reverb);
  }

  /** Game speed, 1 to 3. Fast-forward thins the battle's repeats and turns the cues down a little. */
  get speed(): number {
    return this.pace;
  }
  set speed(s: number) {
    this.pace = s;
    const g = Math.max(0.5, 1 - COMBAT.cuePace * (s - 1));
    if (this.live) this.cues.gain.setTargetAtTime(g, this.ctx.currentTime, 0.1);
    else this.cues.gain.value = g;
  }

  /** Play one effect at clock time `now` (seconds on this context's clock). */
  play(call: SoundCall, now: number, clock: SfxClock): void {
    const ctx = this.ctx;
    const def = SOUNDS[call.id];
    if (!def) return;
    this.stats.requested++;
    const prio = def.prio ?? 1;
    const isUi = def.group === 'ui';
    // The player's own interface sounds (a coin spent in a menu, a Sound Test press) are cues, whatever their family.
    const family = call.own && isUi ? null : combatFamily(call.id);
    // The Sound Test and the player's own actions always sound; the battle's own repeats are budgeted.
    const budgeted = family !== null && !call.own;
    // Power sounds are also triggered by the effects that announce them, so they share one long gap.
    let gap = def.gap ?? (call.id.endsWith('.power') ? 800 : 0);
    if (budgeted) gap *= 1 + COMBAT.speedGap * (this.speed - 1);
    const budget = budgeted ? this.budgets[family] : null;
    if (budget && !budget.has(now, Math.max(0.5, 1 - COMBAT.speedRate * (this.speed - 1))))
      return this.merge(call.id, now);
    const grant = this.limiter.request(
      call.id,
      now,
      prio,
      gap,
      family,
      family ? FAMILY[family].voices : Infinity,
    );
    if (!grant) return this.merge(call.id, now);
    budget?.spend();
    if (grant.stolen) this.fade(grant.stolen, now, COMBAT.stealFade);

    const seed = ++this.plays * 2654435761;
    const rnd = mulberry32(seed);
    // Nothing repeats mechanically (§15.1): each play differs a little in pitch, level and timing.
    const shift = def.degs ? def.degs[Math.floor(rnd() * def.degs.length)]! : 0;
    const cents = (rnd() * 2 - 1) * (def.cents ?? 6);
    // A crowded battle turns each newcomer down, so that ten soft sounds are not one loud one.
    const crowd = family ? crowdGain(this.limiter.count(now)) : 1;
    const level = (call.gain ?? 1) * crowd * 10 ** (((rnd() * 2 - 1) * (def.jitter ?? 1.5)) / 20);
    // Interface feedback and the player's own actions are never delayed.
    const start =
      call.own || isUi ? now : (def.quant ? clock.quantise(now) : now) + (def.quant ? 0 : rnd() * 0.008);
    const voicing = clock.voicing;
    const patch = resolvePatch(def, {
      n: call.n ?? def.demo ?? 1,
      seed: call.seed ?? 1,
      scale: voicing.scale,
    });
    const pan = panOf(call.x, call.z);
    const voice = playPatch(
      ctx,
      family ? this.combat : this.cues,
      family ? this.combatSend : this.send,
      patch,
      start + 0.004,
      { voicing, gain: level, pan, shift, cents, rng: rnd },
    );
    const entry = this.log ? { id: call.id, start: start + 0.004, end: voice.end } : null;
    if (entry) this.log!.push(entry);
    const handle: Handle = { out: voice.out, level, log: entry };
    this.limiter.add(call.id, voice.end, prio, handle, family);
    if (family) this.twins.set(call.id, { h: handle, t: now, boost: 1 });
    this.stats.played++;
    if (this.live) setTimeout(() => voice.out.disconnect(), (voice.end - now + 2.5) * 1000);

    this.recent.push({ t: start, patch, gain: level, pan, shift, cents, seed, voicing });
    while (this.recent.length && this.recent[0]!.t < now - RECENT_SECONDS) this.recent.shift();
  }

  /** A combat sound that was refused: if its twin has only just started, the twin becomes a slightly fuller hit. */
  private merge(id: string, now: number): void {
    const twin = this.twins.get(id);
    if (
      !twin ||
      twin.h.cut ||
      now - twin.t > COMBAT.mergeWindow ||
      twin.boost * COMBAT.mergeBoost > COMBAT.mergeMax
    )
      return;
    twin.boost *= COMBAT.mergeBoost;
    twin.h.level *= COMBAT.mergeBoost;
    twin.h.out.gain.setTargetAtTime(twin.h.level, now, 0.01);
  }

  private fade(h: Handle, now: number, seconds: number): void {
    const g = h.out.gain;
    h.cut = true;
    g.cancelScheduledValues(now);
    g.setValueAtTime(h.level, now);
    g.linearRampToValueAtTime(0, now + seconds);
    // For counting, a voice being faded out to make room has already gone.
    if (h.log) h.log.end = Math.min(h.log.end, now);
  }
}
