import { mulberry32 } from '../scale';
import type { Layer, Patch, SoundDef, SoundParams } from '../types';

/**
 * Enemy and boss sounds (§15.3). One death per role, footsteps for Brutes only, and for bosses an entrance
 * motif, an ability cue and a death sequence. Boss sounds take the boss id's hash as a seed, so each boss
 * has its own motif without a separate definition.
 */
export const ENEMY_SOUNDS: Record<string, SoundDef> = {
  // A paper puff and two soft falling notes.
  'enemy.runner.death': {
    group: 'enemy', gap: 110, prio: 0, quant: true, cents: 80,
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1400, fTo: 600, q: 0.9, a: 0.008, d: 0.09, r: 0.04, gain: 0.08 },
      { k: 'osc', wave: 'sine', note: [2, 5], a: 0.006, d: 0.06, r: 0.03, gain: 0.04 },
      { k: 'osc', wave: 'sine', note: [0, 5], at: 0.07, a: 0.006, d: 0.09, r: 0.04, gain: 0.035 },
    ] },
  },
  // Two wooden taps, falling.
  'enemy.soldier.death': {
    group: 'enemy', gap: 110, prio: 0, quant: true, cents: 60,
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: [4, 4], to: 0.8, a: 0.006, d: 0.05, r: 0.02, gain: 0.08 },
      { k: 'osc', wave: 'sine', note: [2, 4], to: 0.8, at: 0.08, a: 0.006, d: 0.07, r: 0.03, gain: 0.07 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 800, q: 2, a: 0.006, d: 0.05, r: 0.02, gain: 0.06 },
    ] },
  },
  // Two small muted bells, falling, as the shield spins away.
  'enemy.shieldbearer.death': {
    group: 'enemy', gap: 120, prio: 0, quant: true, cents: 60,
    patch: { send: 0.15, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, q: 1, a: 0.005, d: 0.025, r: 0.015, gain: 0.07 },
      { k: 'bell', note: [4, 5], bright: 0.35, decay: 0.16, a: 0.005, gain: 0.07 },
      { k: 'bell', note: [2, 5], bright: 0.35, decay: 0.14, a: 0.005, at: 0.07, gain: 0.05 },
    ] },
  },
  // A soft falling flutter.
  'enemy.flyer.death': {
    group: 'enemy', gap: 120, prio: 0, quant: true,
    patch: { layers: [
      { k: 'grains', n: 5, over: 0.35, fade: 8, cents: 200, layer: { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, fTo: 800, q: 1.3, a: 0.006, d: 0.025, r: 0.012, gain: 0.1 } },
      { k: 'osc', wave: 'sine', note: [4, 4], to: 0.5, a: 0.012, d: 0.36, r: 0.06, gain: 0.05 },
    ] },
  },
  // A heavy stone thud.
  'enemy.brute.death': {
    group: 'enemy', gap: 160, prio: 1, quant: true,
    patch: { send: 0.1, layers: [
      { k: 'osc', wave: 'sine', hz: 82, to: 0.5, a: 0.008, d: 0.3, r: 0.06, gain: 0.16 },
      { k: 'osc', wave: 'triangle', hz: 164, to: 0.5, lp: 450, a: 0.008, d: 0.16, r: 0.05, gain: 0.06 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 300, a: 0.008, d: 0.25, r: 0.08, gain: 0.1 },
      { k: 'grains', at: 0.05, n: 5, over: 0.3, cents: 500, fade: 8, panSpread: 0.3, layer: { k: 'noise', colour: 'brown', type: 'bandpass', f: 550, q: 1.4, a: 0.006, d: 0.04, r: 0.015, gain: 0.09 } },
    ] },
  },
  'enemy.brute.step': {
    group: 'enemy', gap: 250, prio: 0, cents: 120, jitter: 3,
    patch: { layers: [
      { k: 'osc', wave: 'sine', hz: 62, to: 0.7, a: 0.008, d: 0.09, r: 0.03, gain: 0.08 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 180, a: 0.008, d: 0.06, r: 0.03, gain: 0.06 },
    ] },
  },
  // A blade turned aside: a boss deflecting a projectile.
  'enemy.parry': {
    group: 'enemy', gap: 120, prio: 0, cents: 80,
    patch: { send: 0.2, layers: [
      { k: 'bell', note: [4, 4], bright: 0.5, decay: 0.2, a: 0.005, gain: 0.07 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1800, q: 1, a: 0.005, d: 0.02, r: 0.015, gain: 0.03 },
    ] },
  },
};

/** A short low motif chosen by the boss's seed: `count` scale degrees that wander by small steps. */
function motif(p: SoundParams, count: number): number[] {
  const rnd = mulberry32(p.seed || 1);
  const out = [0];
  for (let i = 1; i < count; i++) out.push(Math.max(-2, Math.min(5, out[i - 1]! + (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 2)))));
  return out;
}

const horn = (deg: number, at: number, len: number, gain: number): Layer[] => [
  { k: 'osc', wave: 'sawtooth', note: [deg, 2], lp: 380, lpTo: 700, at, a: 0.08, d: 0.1, s: 0.8, h: len, r: 0.25, gain },
  { k: 'osc', wave: 'triangle', note: [deg, 3], detune: 5, at, a: 0.1, d: 0.1, s: 0.7, h: len, r: 0.25, gain: gain * 0.5 },
];

const gong = (at: number, gain: number, decay: number): Layer[] => [
  { k: 'bell', note: [0, 2], bright: 0.6, decay, at, gain },
  { k: 'osc', wave: 'sine', note: [0, 1], at, a: 0.004, d: decay * 0.4, r: 0.2, gain: gain * 0.5 },
  { k: 'noise', colour: 'pink', type: 'bandpass', f: 500, q: 0.6, at, a: 0.004, d: 0.4, r: 0.2, gain: gain * 0.2 },
];

function entrance(big: boolean): (p: SoundParams) => Patch {
  return (p) => {
    const notes = motif(p, big ? 5 : 3);
    const step = big ? 0.5 : 0.36;
    const layers: Layer[] = [...gong(0, big ? 0.26 : 0.22, big ? 3 : 1.5)];
    notes.forEach((deg, i) => layers.push(...horn(deg, 0.25 + i * step, step * 0.5, 0.11)));
    return { layers, send: 0.4 };
  };
}

function death(big: boolean): (p: SoundParams) => Patch {
  return (p) => {
    // The entrance motif backwards, falling apart, then (for a boss) the single bell of §5.7.
    const notes = motif(p, big ? 5 : 3).reverse();
    const step = big ? 0.45 : 0.3;
    const span = notes.length * step;
    const layers: Layer[] = [
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 160, fTo: 60, a: 0.2, d: span, s: 0.3, r: 0.6, gain: 0.26 },
      { k: 'grains', at: 0.1, n: big ? 14 : 6, over: span, cents: 500, panSpread: 0.6, layer: { k: 'osc', wave: 'sine', hz: 70, to: 0.5, a: 0.004, d: 0.16, r: 0.04, gain: 0.16 } },
      { k: 'grains', at: 0.2, n: big ? 16 : 6, over: span, cents: 600, panSpread: 0.7, layer: { k: 'noise', colour: 'brown', type: 'bandpass', f: 700, q: 1.5, a: 0.003, d: 0.05, r: 0.02, gain: 0.12 } },
    ];
    notes.forEach((deg, i) => layers.push(...horn(deg, i * step, step * 0.4, 0.1 - i * 0.012)));
    if (big) layers.push({ k: 'bell', note: [0, 4], bright: 0.7, decay: 3.2, at: span + 0.9, gain: 0.2 });
    return { layers, send: 0.45 };
  };
}

export const BOSS_SOUNDS: Record<string, SoundDef> = {
  'boss.entrance.mini': { group: 'boss', prio: 2, demo: 1, patch: entrance(false) },
  'boss.entrance.big': { group: 'boss', prio: 2, demo: 1, patch: entrance(true) },
  // The wind-up before an ability: a held low note leaning up to its neighbour.
  'boss.telegraph': {
    group: 'boss', prio: 2, gap: 300, demo: 1,
    patch: (p) => {
      const deg = motif(p, 2)[1]!;
      return { send: 0.3, layers: [
        ...horn(deg, 0, 0.35, 0.09),
        ...horn(deg + 1, 0.5, 0.25, 0.1),
        { k: 'noise', colour: 'pink', type: 'bandpass', f: 300, fTo: 1200, q: 1, a: 0.8, d: 0.05, s: 1, r: 0.05, gain: 0.04 },
      ] };
    },
  },
  'boss.ability': {
    group: 'boss', prio: 2, gap: 250, demo: 1,
    patch: (p) => {
      const deg = motif(p, 2)[1]!;
      return { send: 0.35, layers: [
        { k: 'osc', wave: 'sawtooth', note: [deg, 2], lp: 700, lpTo: 250, a: 0.01, d: 0.5, r: 0.15, gain: 0.16 },
        { k: 'osc', wave: 'sawtooth', note: ['V', 2], lp: 600, lpTo: 250, a: 0.01, d: 0.45, r: 0.15, gain: 0.09 },
        { k: 'osc', wave: 'sine', hz: 90, to: 0.5, a: 0.003, d: 0.2, r: 0.05, gain: 0.2 },
        { k: 'noise', colour: 'brown', type: 'lowpass', f: 350, a: 0.003, d: 0.2, r: 0.08, gain: 0.16 },
      ] };
    },
  },
  // An ability cancelled by a control effect: the cue deflates.
  'boss.cancel': {
    group: 'boss', prio: 1, gap: 250,
    patch: { send: 0.2, layers: [
      { k: 'osc', wave: 'triangle', note: [2, 3], to: 0.5, a: 0.01, d: 0.3, r: 0.08, gain: 0.1 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 2500, fTo: 500, q: 1.2, a: 0.01, d: 0.28, r: 0.08, gain: 0.05 },
    ] },
  },
  'boss.death.mini': { group: 'boss', prio: 2, demo: 1, patch: death(false) },
  'boss.death.big': { group: 'boss', prio: 2, demo: 1, patch: death(true) },
};
