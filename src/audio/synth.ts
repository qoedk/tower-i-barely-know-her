import { mulberry32, noteInScale } from './scale';
import type {
  BellLayer,
  Env,
  GrainsLayer,
  Layer,
  NoiseLayer,
  OscLayer,
  Patch,
  Pitch,
  PluckLayer,
  Voicing,
} from './types';

/**
 * The synthesis toolkit (§15.2): oscillators, noise, filters, envelopes, a plucked string, an inharmonic
 * bell and a short reverb, all on the Web Audio API with no sample files. Everything takes a
 * BaseAudioContext, so the same code plays live and renders in an OfflineAudioContext for the tests and
 * for the Hourglass's reversed playback.
 */

const SILENT = 1e-4;
const MIN_ATTACK = 0.002;

export interface PlayOptions {
  voicing: Voicing;
  /** Linear level for the whole patch. */
  gain?: number;
  pan?: number;
  /** Scale degrees added to every `note`, and cents added to every pitch. */
  shift?: number;
  cents?: number;
  rng?: () => number;
}

export interface Voice {
  out: GainNode;
  end: number;
}

const envLength = (e: Env): number => Math.max(MIN_ATTACK, e.a) + e.d + (e.h ?? 0) + e.r;

export function layerLength(l: Layer): number {
  switch (l.k) {
    case 'osc':
    case 'noise':
      return (l.at ?? 0) + envLength(l);
    case 'pluck':
      return (l.at ?? 0) + l.decay;
    case 'bell':
      return (l.at ?? 0) + (l.a ?? 0) + l.decay;
    case 'grains':
      return (l.at ?? 0) + l.over + layerLength({ ...l.layer, at: 0 });
  }
}

/** The designed length of a patch in seconds, before any reverb tail. */
export function patchDuration(p: Patch): number {
  return p.layers.reduce((m, l) => Math.max(m, layerLength(l)), 0);
}

// ---- shared buffers ----------------------------------------------------------------------------------

const noiseCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

function noiseBuffer(ctx: BaseAudioContext, colour: NoiseLayer['colour']): AudioBuffer {
  let m = noiseCache.get(ctx);
  if (!m) noiseCache.set(ctx, (m = new Map()));
  let b = m.get(colour);
  if (b) return b;
  const n = Math.floor(ctx.sampleRate * 2);
  b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  const rnd = mulberry32(colour.length * 7919);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    last = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    if (colour === 'white') d[i] = w;
    else if (colour === 'pink') {
      // Paul Kellet's economy pink filter.
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  m.set(colour, b);
  return b;
}

const pluckCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

/**
 * Karplus-Strong string. The delay line is a whole number of samples, so the buffer is slightly off pitch;
 * the caller corrects that with the playback rate.
 */
function pluckBuffer(ctx: BaseAudioContext, period: number, bright: number, decay: number): AudioBuffer {
  let m = pluckCache.get(ctx);
  if (!m) pluckCache.set(ctx, (m = new Map()));
  const key = `${period}:${bright.toFixed(2)}:${decay.toFixed(2)}`;
  let b = m.get(key);
  if (b) return b;
  if (m.size > 160) m.clear();
  const sr = ctx.sampleRate;
  const n = Math.max(period + 2, Math.floor(decay * sr));
  b = ctx.createBuffer(1, n, sr);
  const d = b.getChannelData(0);
  const rnd = mulberry32(period * 31 + 7);
  // A softer pick is a darker burst of noise.
  let lp = 0;
  const k = 0.15 + 0.85 * bright;
  for (let i = 0; i < period; i++) {
    lp += k * (rnd() * 2 - 1 - lp);
    d[i] = lp;
  }
  // Loss per period chosen so the string falls 60 dB across `decay`.
  const loss = 10 ** (-3 / (decay * (sr / period)));
  for (let i = period; i < n; i++) d[i] = loss * 0.5 * (d[i - period]! + d[i - period + 1]!);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]!));
  const fade = Math.min(n, Math.floor(sr * 0.02));
  for (let i = 0; i < n; i++) d[i] = (d[i]! / (peak || 1)) * Math.min(1, (n - i) / fade);
  m.set(key, b);
  return b;
}

/** A feedback-free reverb: convolution with a generated, darkening noise tail. */
export function makeReverb(ctx: BaseAudioContext, seconds = 1.6): ConvolverNode {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const rnd = mulberry32(977 + ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += (0.5 - 0.42 * t) * (rnd() * 2 - 1 - lp);
      d[i] = lp * (1 - t) ** 2 * 10 ** (-2.2 * t) * 0.5;
    }
  }
  const c = ctx.createConvolver();
  c.normalize = false;
  c.buffer = buf;
  return c;
}

// ---- layers ------------------------------------------------------------------------------------------

interface Build {
  ctx: BaseAudioContext;
  out: AudioNode;
  t0: number;
  o: PlayOptions;
  rng: () => number;
}

function hz(p: Pitch, b: Build, extraDegrees = 0, extraCents = 0): number {
  const base = p.note
    ? noteInScale(
        b.o.voicing.key,
        b.o.voicing.scale,
        typeof p.note[0] === 'number' ? p.note[0] + (b.o.shift ?? 0) + extraDegrees : p.note[0],
        p.note[1] + (b.o.voicing.oct ?? 0),
      )
    : (p.hz ?? 440);
  // Fixed-frequency layers are unpitched thuds and ticks: they take the random detune but not the scale shift.
  return base * 2 ** (((p.detune ?? 0) + (b.o.cents ?? 0) + extraCents) / 1200);
}

function envelope(g: AudioParam, e: Env, peak: number, t: number): number {
  const a = Math.max(MIN_ATTACK, e.a);
  const s = Math.max(SILENT, (e.s ?? 0) * peak);
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + a);
  g.exponentialRampToValueAtTime(Math.min(peak, s), t + a + e.d);
  if (e.h) g.setValueAtTime(Math.min(peak, s), t + a + e.d + e.h);
  const end = t + a + e.d + (e.h ?? 0) + e.r;
  g.linearRampToValueAtTime(0, end);
  return end;
}

function output(b: Build, pan: number | undefined): AudioNode {
  const p = Math.max(-1, Math.min(1, (pan ?? 0) + (b.o.pan ?? 0)));
  if (Math.abs(p) < 0.01) return b.out;
  const n = b.ctx.createStereoPanner();
  n.pan.value = p;
  n.connect(b.out);
  return n;
}

function osc(l: OscLayer, b: Build, dDeg = 0, dCents = 0, level = 1): void {
  const t = b.t0 + (l.at ?? 0);
  const o = b.ctx.createOscillator();
  o.type = l.wave;
  const f = hz(l, b, dDeg, dCents);
  o.frequency.setValueAtTime(f, t);
  const len = envLength(l);
  if (l.to) o.frequency.exponentialRampToValueAtTime(Math.max(10, f * l.to), t + (l.glide ?? len));
  const g = b.ctx.createGain();
  const end = envelope(g.gain, l, l.gain * level, t);
  let head: AudioNode = o;
  if (l.lp) {
    const lp = b.ctx.createBiquadFilter();
    // A fixed width: a filter whose input changes between mono and stereo can click (Firefox warns of it).
    lp.channelCount = 2;
    lp.channelCountMode = 'explicit';
    lp.type = 'lowpass';
    lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(l.lp, t);
    if (l.lpTo) lp.frequency.exponentialRampToValueAtTime(l.lpTo, end);
    head.connect(lp);
    head = lp;
  }
  head.connect(g);
  let tail: AudioNode = g;
  if (l.trem) {
    const tg = b.ctx.createGain();
    tg.gain.value = 1 - l.trem[1] / 2;
    const lfo = b.ctx.createOscillator();
    lfo.frequency.value = l.trem[0];
    const depth = b.ctx.createGain();
    depth.gain.value = l.trem[1] / 2;
    lfo.connect(depth).connect(tg.gain);
    lfo.start(t);
    lfo.stop(end + 0.05);
    g.connect(tg);
    tail = tg;
  }
  tail.connect(output(b, l.pan));
  o.start(t);
  o.stop(end + 0.05);
}

function noise(l: NoiseLayer, b: Build, level = 1): void {
  const t = b.t0 + (l.at ?? 0);
  const src = b.ctx.createBufferSource();
  src.buffer = noiseBuffer(b.ctx, l.colour);
  src.loop = true;
  const f = b.ctx.createBiquadFilter();
  // A fixed width: a filter whose input changes between mono and stereo can click (Firefox warns of it).
  f.channelCount = 2;
  f.channelCountMode = 'explicit';
  f.type = l.type;
  f.Q.value = l.q ?? 0.8;
  f.frequency.setValueAtTime(l.f, t);
  const g = b.ctx.createGain();
  const end = envelope(g.gain, l, l.gain * level, t);
  if (l.fTo) f.frequency.exponentialRampToValueAtTime(l.fTo, end);
  src.connect(f).connect(g).connect(output(b, l.pan));
  src.start(t, b.rng() * 1.5);
  src.stop(end + 0.05);
}

function pluck(l: PluckLayer, b: Build, dDeg = 0, dCents = 0, level = 1): void {
  const t = b.t0 + (l.at ?? 0);
  const f = hz(l, b, dDeg, dCents);
  const period = Math.max(2, Math.round(b.ctx.sampleRate / f));
  const src = b.ctx.createBufferSource();
  src.buffer = pluckBuffer(b.ctx, period, l.bright, l.decay);
  src.playbackRate.value = (f * period) / b.ctx.sampleRate;
  const g = b.ctx.createGain();
  if (l.a) {
    // A soft pick: the string fades in instead of snapping.
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(l.gain * level, t + l.a);
  } else g.gain.value = l.gain * level;
  let head: AudioNode = src;
  if (l.lp) {
    const lp = b.ctx.createBiquadFilter();
    // A fixed width: a filter whose input changes between mono and stereo can click (Firefox warns of it).
    lp.channelCount = 2;
    lp.channelCountMode = 'explicit';
    lp.type = 'lowpass';
    lp.Q.value = 0.7;
    lp.frequency.value = l.lp;
    head.connect(lp);
    head = lp;
  }
  head.connect(g).connect(output(b, l.pan));
  src.start(t);
}

/** Partial frequency ratios and levels of a small cast bell: hum, prime, tierce, quint, nominal and up. */
const BELL = [
  [0.5, 0.3],
  [1, 1],
  [1.183, 0.55],
  [1.506, 0.4],
  [2, 0.65],
  [2.514, 0.28],
  [2.662, 0.22],
  [3.011, 0.18],
  [4.166, 0.1],
  [5.433, 0.06],
] as const;

function bell(l: BellLayer, b: Build, dDeg = 0, dCents = 0, level = 1): void {
  const t = b.t0 + (l.at ?? 0);
  const f = hz(l, b, dDeg, dCents);
  const count = Math.min(BELL.length, 4 + Math.round(l.bright * 6));
  const dest = output(b, l.pan);
  let total = 0;
  for (let i = 0; i < count; i++) total += BELL[i]![1] * l.bright ** (i / 4);
  const a = Math.max(MIN_ATTACK, l.a ?? 0);
  for (let i = 0; i < count; i++) {
    const [ratio, amp] = BELL[i]!;
    if (f * ratio > b.ctx.sampleRate * 0.45) continue;
    const o = b.ctx.createOscillator();
    o.frequency.value = f * ratio;
    const g = b.ctx.createGain();
    const peak = (l.gain * level * amp * l.bright ** (i / 4)) / total;
    // Upper partials die sooner, which is what makes a struck bell sound struck.
    const end = t + a + l.decay / Math.max(1, ratio) ** 0.8;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(SILENT * peak, 1e-6), end - 0.02);
    g.gain.linearRampToValueAtTime(0, end);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(end + 0.05);
  }
}

function grains(l: GrainsLayer, b: Build): void {
  for (let i = 0; i < l.n; i++) {
    const frac = l.n > 1 ? i / (l.n - 1) : 0;
    const at = (l.at ?? 0) + (l.n > 1 ? (frac * 0.85 + b.rng() * 0.15) * l.over : 0);
    const level = 10 ** ((-(l.fade ?? 0) * frac) / 20) * (0.7 + 0.3 * b.rng());
    const pan = (l.layer.pan ?? 0) + (l.panSpread ?? 0) * (b.rng() * 2 - 1);
    const dDeg = l.degs ? Math.round((b.rng() * 2 - 1) * l.degs) : 0;
    const dCents = l.cents ? (b.rng() * 2 - 1) * l.cents : 0;
    const g = { ...l.layer, at: (l.layer.at ?? 0) + at, pan };
    if (g.k === 'osc') osc(g, b, dDeg, dCents, level);
    else if (g.k === 'noise')
      noise(
        dCents
          ? { ...g, f: g.f * 2 ** (dCents / 1200), fTo: g.fTo ? g.fTo * 2 ** (dCents / 1200) : undefined }
          : g,
        b,
        level,
      );
    else if (g.k === 'pluck') pluck(g, b, dDeg, dCents, level);
    else bell(g, b, dDeg, dCents, level);
  }
}

/**
 * Schedule a patch at time `t0`. Dry signal goes to `dest`; if the patch asks for reverb and a send bus is
 * given, a share goes there too. The returned voice's `out` gain is what the mixer fades when it steals.
 */
export function playPatch(
  ctx: BaseAudioContext,
  dest: AudioNode,
  send: AudioNode | null,
  patch: Patch,
  t0: number,
  o: PlayOptions,
): Voice {
  const out = ctx.createGain();
  out.gain.value = o.gain ?? 1;
  out.connect(dest);
  if (send && patch.send) {
    const s = ctx.createGain();
    s.gain.value = patch.send;
    out.connect(s).connect(send);
  }
  const b: Build = { ctx, out, t0, o, rng: o.rng ?? Math.random };
  for (const l of patch.layers) {
    if (l.k === 'osc') osc(l, b);
    else if (l.k === 'noise') noise(l, b);
    else if (l.k === 'pluck') pluck(l, b);
    else if (l.k === 'bell') bell(l, b);
    else grains(l, b);
  }
  return { out, end: t0 + patchDuration(patch) };
}
