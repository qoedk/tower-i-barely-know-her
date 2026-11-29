import { mulberry32 } from '../scale';
import type { Layer, SoundDef } from '../types';
import { REGISTER as R, arp } from './common';

/**
 * Tower sounds (§15.2). Every tower has a family of four: fire, impact, upgrade and power (its ACTIVE
 * superpower). See ../types.ts for what each field means. Levels are deliberately low: a busy battle
 * plays many of these at once.
 */
export const TOWER_SOUNDS: Record<string, SoundDef> = {
  // ---- Archer: a tight "thwip" and a plucked tick; a wooden "tok"; Arrowstorm rains quiet ticks.
  'tower.archer.fire': {
    group: 'archer', gap: 60, degs: [0, 2, 4],
    patch: { layers: [
      { k: 'noise', colour: 'white', type: 'bandpass', f: 3200, fTo: 700, q: 1.4, a: 0.002, d: 0.05, r: 0.02, gain: 0.16 },
      { k: 'pluck', note: [0, R.archer], bright: 0.7, decay: 0.14, gain: 0.11 },
    ] },
  },
  'tower.archer.impact': {
    group: 'archer', gap: 70, prio: 0, quant: true, cents: 40,
    patch: { layers: [
      { k: 'osc', wave: 'sine', hz: 430, to: 0.6, a: 0.002, d: 0.05, r: 0.02, gain: 0.14 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 900, q: 3, a: 0.002, d: 0.03, r: 0.01, gain: 0.09 },
    ] },
  },
  'tower.archer.upgrade': {
    group: 'archer', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'pluck', note: [d, R.archer - 1], bright: 0.6, decay: 0.5, gain: 0.2 }], 0.11),
  },
  'tower.archer.power': {
    group: 'archer', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 600, fTo: 2400, q: 0.8, a: 0.3, d: 0.3, r: 0.3, gain: 0.07 },
      { k: 'grains', at: 0.3, n: 40, over: 5.6, panSpread: 0.9, degs: 4, layer: { k: 'pluck', note: [2, R.archer], bright: 0.9, decay: 0.07, gain: 0.07 } },
      { k: 'grains', at: 0.4, n: 24, over: 5.5, panSpread: 0.9, cents: 300, layer: { k: 'osc', wave: 'sine', hz: 430, to: 0.6, a: 0.002, d: 0.04, r: 0.01, gain: 0.05 } },
    ] },
  },

  // ---- Catapult: a low creak and a breath of air; a sine thud with a crumble; Mountainfall rolls across the field.
  'tower.catapult.fire': {
    group: 'catapult', gap: 150,
    patch: { layers: [
      { k: 'osc', wave: 'sawtooth', hz: 70, to: 1.5, lp: 420, trem: [27, 0.7], a: 0.03, d: 0.18, r: 0.08, gain: 0.1 },
      { k: 'osc', wave: 'sine', note: [0, R.catapult], a: 0.01, d: 0.3, r: 0.05, gain: 0.12 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 600, fTo: 1500, at: 0.12, a: 0.08, d: 0.22, r: 0.15, gain: 0.07 },
    ] },
  },
  'tower.catapult.impact': {
    group: 'catapult', gap: 110, quant: true,
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: ['V', R.catapult], to: 0.5, a: 0.002, d: 0.24, r: 0.05, gain: 0.3 },
      { k: 'grains', at: 0.03, n: 9, over: 0.35, panSpread: 0.3, cents: 500, fade: 9, layer: { k: 'noise', colour: 'brown', type: 'bandpass', f: 700, q: 1.5, a: 0.003, d: 0.04, r: 0.01, gain: 0.16 } },
    ] },
  },
  'tower.catapult.upgrade': {
    group: 'catapult', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.catapult + 1], a: 0.005, d: 0.3, r: 0.08, gain: 0.2 },
      { k: 'noise', colour: 'brown', type: 'bandpass', f: 500, q: 2, a: 0.002, d: 0.04, r: 0.01, gain: 0.1 },
    ], 0.14),
  },
  'tower.catapult.power': {
    group: 'catapult', prio: 2,
    patch: { send: 0.15, layers: [
      // The rumble starts on the left and ends on the right, as if the boulder crossed the island.
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 140, fTo: 70, pan: -0.6, a: 0.4, d: 1.4, s: 0.3, h: 0.3, r: 0.8, gain: 0.3 },
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 120, fTo: 60, pan: 0.6, at: 1.1, a: 0.9, d: 1.2, s: 0.4, h: 0.3, r: 1.2, gain: 0.3 },
      { k: 'osc', wave: 'sine', note: [0, R.catapult], a: 0.5, d: 2.4, s: 0.4, r: 1.2, gain: 0.12 },
      { k: 'grains', at: 0.3, n: 14, over: 3.4, panSpread: 0.7, cents: 400, layer: { k: 'osc', wave: 'sine', hz: 62, to: 0.6, a: 0.004, d: 0.15, r: 0.04, gain: 0.16 } },
    ] },
  },

  // ---- Frost Obelisk: a glassy bell cluster with shimmer; tight "tinks"; Absolute Zero swells backwards into silence.
  'tower.frost.fire': {
    group: 'frost', gap: 120, degs: [0, 1, 2],
    patch: { send: 0.3, layers: [
      { k: 'bell', note: [0, R.frost], bright: 0.8, decay: 0.5, gain: 0.1 },
      { k: 'bell', note: [2, R.frost], bright: 0.8, decay: 0.45, at: 0.03, gain: 0.07 },
      { k: 'bell', note: [4, R.frost], bright: 0.9, decay: 0.4, at: 0.06, gain: 0.055 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 7000, a: 0.01, d: 0.25, r: 0.1, gain: 0.014 },
    ] },
  },
  'tower.frost.impact': {
    group: 'frost', gap: 60, prio: 0, quant: true, degs: [0, 1, 2, 3],
    patch: { send: 0.2, layers: [{ k: 'bell', note: [4, R.frost], bright: 1, decay: 0.09, gain: 0.09 }] },
  },
  'tower.frost.upgrade': {
    group: 'frost', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'bell', note: [d, R.frost - 1], bright: 0.8, decay: 0.7, gain: 0.16 }], 0.1, 0.4),
  },
  'tower.frost.power': {
    group: 'frost', prio: 2,
    // No reverb: the swell has to stop dead.
    patch: { layers: [
      { k: 'osc', wave: 'sine', note: [0, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.07 },
      { k: 'osc', wave: 'sine', note: [2, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.06, pan: -0.4 },
      { k: 'osc', wave: 'sine', note: [4, R.frost - 1], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.05, pan: 0.4 },
      { k: 'osc', wave: 'sine', note: [0, R.frost], a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.035 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 5000, fTo: 9000, a: 2.2, d: 0.01, s: 1, r: 0.03, gain: 0.035 },
      { k: 'grains', n: 16, over: 2.1, panSpread: 0.8, degs: 3, fade: -14, layer: { k: 'bell', note: [2, R.frost], bright: 1, decay: 0.1, gain: 0.06 } },
    ] },
  },

  // ---- Storm Spire: a rising hum, then a crisp crack; a blip per chain jump, each a scale step higher.
  'tower.storm.fire': {
    group: 'storm', gap: 110, degs: [0, 2, 3],
    patch: { send: 0.15, layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, R.storm - 2], to: 2, lp: 900, a: 0.11, d: 0.01, s: 1, r: 0.01, gain: 0.07 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 2500, at: 0.12, a: 0.001, d: 0.05, r: 0.02, gain: 0.2 },
      { k: 'bell', note: [0, R.storm], bright: 0.9, decay: 0.16, at: 0.12, gain: 0.07 },
    ] },
  },
  'tower.storm.impact': {
    group: 'storm', gap: 25, prio: 0, quant: true, demo: 3,
    patch: (p) => ({ send: 0.15, layers: [
      { k: 'osc', wave: 'triangle', note: [Math.min(12, Math.max(0, Math.round(p.n))), R.storm - 1], to: 1.06, a: 0.002, d: 0.06, r: 0.02, gain: 0.11 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 5000, a: 0.001, d: 0.015, r: 0.005, gain: 0.05 },
    ] }),
  },
  'tower.storm.upgrade': {
    group: 'storm', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.storm - 1], a: 0.003, d: 0.2, r: 0.05, gain: 0.14 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 4000, a: 0.001, d: 0.02, r: 0.005, gain: 0.05 },
    ], 0.09),
  },
  'tower.storm.power': {
    group: 'storm', prio: 2,
    // Heaven's Verdict: a slow sequence of distant cracks, so mostly reverb.
    patch: () => {
      const rnd = mulberry32(12);
      const layers: Layer[] = [];
      for (let i = 0; i < 6; i++) {
        const at = i * 0.5 + rnd() * 0.12;
        const pan = rnd() * 1.4 - 0.7;
        layers.push({ k: 'noise', colour: 'white', type: 'bandpass', f: 1500 + rnd() * 900, q: 0.7, at, pan, a: 0.002, d: 0.12, r: 0.05, gain: 0.14 });
        layers.push({ k: 'noise', colour: 'brown', type: 'lowpass', f: 220, at: at + 0.03, pan, a: 0.01, d: 0.5, r: 0.2, gain: 0.16 });
      }
      return { layers, send: 0.7 };
    },
  },

  // ---- Sun Prism: a warm drone of two detuned triangles that brightens; a soft crackle; Supernova opens into a chord.
  'tower.sun.fire': {
    group: 'sun', gap: 350,
    patch: { send: 0.2, layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: -7, lp: 500, lpTo: 2400, a: 0.08, d: 0.1, s: 0.8, h: 0.25, r: 0.25, gain: 0.09, pan: -0.2 },
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: 7, lp: 500, lpTo: 2400, a: 0.08, d: 0.1, s: 0.8, h: 0.25, r: 0.25, gain: 0.09, pan: 0.2 },
    ] },
  },
  'tower.sun.impact': {
    group: 'sun', gap: 90, prio: 0, quant: true,
    patch: { layers: [{ k: 'grains', n: 5, over: 0.15, cents: 600, panSpread: 0.2, layer: { k: 'noise', colour: 'white', type: 'bandpass', f: 4500, q: 2, a: 0.001, d: 0.012, r: 0.004, gain: 0.16 } }] },
  },
  'tower.sun.upgrade': {
    group: 'sun', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'triangle', note: [d, R.sun + 1], detune: -6, lp: 900, lpTo: 2600, a: 0.02, d: 0.3, r: 0.12, gain: 0.1 },
      { k: 'osc', wave: 'triangle', note: [d, R.sun + 1], detune: 6, lp: 900, lpTo: 2600, a: 0.02, d: 0.3, r: 0.12, gain: 0.1 },
    ], 0.13),
  },
  'tower.sun.power': {
    group: 'sun', prio: 2,
    patch: { send: 0.35, layers: [
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: -7, lp: 400, lpTo: 3200, a: 0.6, d: 0.5, s: 0.8, h: 3.4, r: 1.5, gain: 0.07, pan: -0.3 },
      { k: 'osc', wave: 'triangle', note: [0, R.sun], detune: 7, lp: 400, lpTo: 3200, a: 0.6, d: 0.5, s: 0.8, h: 3.4, r: 1.5, gain: 0.07, pan: 0.3 },
      { k: 'osc', wave: 'triangle', note: ['V', R.sun], lp: 600, lpTo: 3200, at: 0.9, a: 0.8, d: 0.4, s: 0.8, h: 2.4, r: 1.5, gain: 0.055, pan: 0.5 },
      { k: 'osc', wave: 'triangle', note: [2, R.sun + 1], lp: 700, lpTo: 3500, at: 1.8, a: 0.8, d: 0.4, s: 0.8, h: 1.5, r: 1.5, gain: 0.045, pan: -0.5 },
      { k: 'osc', wave: 'sine', note: [0, R.sun + 2], at: 2.7, a: 0.9, d: 0.3, s: 0.8, h: 0.6, r: 1.5, gain: 0.03 },
    ] },
  },

  // ---- Arcane Shrine: a breathy swell and a falling glide; a soft "whomp" with a reversed tail; Unmaking is six notes vanishing downward.
  'tower.arcane.fire': {
    group: 'arcane', gap: 110, degs: [0, 1, 2],
    patch: { send: 0.3, layers: [
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1200, q: 1.2, a: 0.08, d: 0.15, r: 0.12, gain: 0.06 },
      { k: 'osc', wave: 'sine', note: [4, R.arcane], to: 0.5, glide: 0.3, a: 0.02, d: 0.28, r: 0.05, gain: 0.1 },
    ] },
  },
  'tower.arcane.impact': {
    group: 'arcane', gap: 90, prio: 0, quant: true,
    patch: { send: 0.25, layers: [
      { k: 'osc', wave: 'sine', note: [0, R.arcane - 1], to: 0.5, a: 0.005, d: 0.14, r: 0.04, gain: 0.2 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 900, q: 1, at: 0.1, a: 0.24, d: 0.005, s: 1, r: 0.012, gain: 0.05 },
    ] },
  },
  'tower.arcane.upgrade': {
    group: 'arcane', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'sine', note: [d, R.arcane], a: 0.02, d: 0.35, r: 0.1, gain: 0.16 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1500, q: 1.5, a: 0.03, d: 0.1, r: 0.05, gain: 0.03 },
    ], 0.13, 0.4),
  },
  'tower.arcane.power': {
    group: 'arcane', prio: 2,
    patch: { send: 0.5, layers: [5, 4, 3, 2, 1, 0].flatMap((deg, i): Layer[] => [
      { k: 'osc', wave: 'sine', note: [deg, R.arcane], to: 0.97, at: i * 0.22, a: 0.01, d: 0.35, r: 0.1, gain: 0.13 - i * 0.015, pan: -0.5 + i * 0.2 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 2200 - i * 250, q: 1.5, at: i * 0.22, a: 0.12, d: 0.005, s: 1, r: 0.012, gain: 0.03 },
    ]) },
  },

  // ---- Bell Tower: a real bell from inharmonic partials, struck quietly; Toll is one deep bell, Grand Peal a full peal in the world's scale.
  'tower.bell.fire': {
    group: 'bell', gap: 400,
    patch: { send: 0.35, layers: [{ k: 'bell', note: [0, R.bell + 1], bright: 0.6, decay: 1.6, gain: 0.12 }] },
  },
  // The brief gives the Bell Tower no impact. This faint overtone exists for effects that name the tower
  // without a sound of their own.
  'tower.bell.impact': {
    group: 'bell', gap: 200, prio: 0, quant: true,
    patch: { send: 0.3, layers: [{ k: 'bell', note: ['V', R.bell + 2], bright: 0.4, decay: 0.5, gain: 0.05 }] },
  },
  'tower.bell.upgrade': {
    group: 'bell', prio: 2, demo: 4,
    patch: arp((d) => [{ k: 'bell', note: [d, R.bell + 1], bright: 0.7, decay: 1.2, gain: 0.17 }], 0.16, 0.4),
  },
  'tower.bell.toll': {
    group: 'bell', prio: 2, gap: 500,
    patch: { send: 0.45, layers: [
      { k: 'bell', note: [0, R.bell], bright: 0.5, decay: 4, gain: 0.26 },
      { k: 'osc', wave: 'sine', note: [0, R.bell - 1], a: 0.004, d: 1.2, r: 0.3, gain: 0.08 },
    ] },
  },
  'tower.bell.power': {
    group: 'bell', prio: 2,
    // A peal: the scale rung downwards twice, then the deep bell underneath.
    patch: (p) => {
      const n = p.scale === 'dorian' || p.scale === 'phrygian' || p.scale === 'aeolian' ? 8 : 6;
      const layers: Layer[] = [{ k: 'bell', note: [0, R.bell], bright: 0.5, decay: 5, gain: 0.2 }];
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < n; i++) {
          layers.push({ k: 'bell', note: [n - 1 - i, R.bell + 1], bright: 0.75, decay: 1.8, at: 0.15 + (round * n + i) * 0.22, gain: 0.1, pan: -0.6 + (1.2 * i) / (n - 1) });
        }
      }
      return { layers, send: 0.45 };
    },
  },

  // ---- Tide Engine: a wooden "clunk", then a slow swell of filtered noise; a wash and a hiss; Tsunami has a sub-bass floor.
  'tower.tide.fire': {
    group: 'tide', gap: 200,
    patch: { send: 0.15, layers: [
      { k: 'osc', wave: 'sine', hz: 180, to: 0.6, a: 0.002, d: 0.05, r: 0.02, gain: 0.15 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 700, q: 4, a: 0.002, d: 0.02, r: 0.01, gain: 0.1 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 300, fTo: 900, at: 0.08, a: 0.35, d: 0.3, r: 0.3, gain: 0.1 },
      { k: 'osc', wave: 'sine', note: [0, R.tide], at: 0.08, a: 0.2, d: 0.5, r: 0.2, gain: 0.09 },
    ] },
  },
  'tower.tide.impact': {
    group: 'tide', gap: 140, prio: 0, quant: true,
    patch: { layers: [
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 1200, fTo: 300, a: 0.03, d: 0.4, r: 0.2, gain: 0.11 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 5000, at: 0.25, a: 0.1, d: 0.3, r: 0.2, gain: 0.02 },
    ] },
  },
  'tower.tide.upgrade': {
    group: 'tide', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'osc', wave: 'sine', note: [d, R.tide + 1], a: 0.02, d: 0.35, r: 0.12, gain: 0.2 },
      { k: 'noise', colour: 'pink', type: 'lowpass', f: 900, fTo: 400, a: 0.02, d: 0.15, r: 0.08, gain: 0.05 },
    ], 0.15),
  },
  'tower.tide.power': {
    group: 'tide', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'noise', colour: 'brown', type: 'lowpass', f: 150, fTo: 500, a: 1.5, d: 1.5, s: 0.5, h: 0.5, r: 1.5, gain: 0.3 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 500, fTo: 1500, q: 0.7, a: 2, d: 1, s: 0.5, r: 1.5, gain: 0.1 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 4000, at: 2, a: 0.8, d: 1, s: 0.3, r: 1.2, gain: 0.03 },
      { k: 'osc', wave: 'sine', note: [0, R.tide], a: 1.2, d: 2, s: 0.6, h: 0.5, r: 1.3, gain: 0.2 },
      { k: 'osc', wave: 'sine', note: ['V', R.tide], a: 1.6, d: 1.8, s: 0.6, h: 0.3, r: 1.3, gain: 0.08 },
    ] },
  },

  // ---- Hourglass: a fine hiss of sand and a tick; a quick tape-rewind rise. Yesterday also replays recent sound backwards (engine.ts).
  'tower.hourglass.fire': {
    group: 'hourglass', gap: 100, degs: [0, 2, 4],
    patch: { layers: [
      { k: 'noise', colour: 'white', type: 'highpass', f: 6000, a: 0.02, d: 0.12, r: 0.08, gain: 0.035 },
      { k: 'pluck', note: [0, R.hourglass], bright: 0.9, decay: 0.06, gain: 0.11 },
      { k: 'osc', wave: 'square', hz: 2000, a: 0.001, d: 0.008, r: 0.004, gain: 0.03 },
    ] },
  },
  'tower.hourglass.impact': {
    group: 'hourglass', gap: 90, prio: 0, quant: true,
    patch: { layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, R.hourglass], to: 2, lp: 1500, a: 0.02, d: 0.14, s: 0.6, r: 0.03, gain: 0.07 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 800, fTo: 3000, q: 2, a: 0.02, d: 0.13, s: 0.5, r: 0.03, gain: 0.05 },
    ] },
  },
  'tower.hourglass.upgrade': {
    group: 'hourglass', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'pluck', note: [d, R.hourglass], bright: 0.8, decay: 0.3, gain: 0.2 },
      { k: 'noise', colour: 'white', type: 'highpass', f: 6000, a: 0.01, d: 0.08, r: 0.04, gain: 0.03 },
    ], 0.12),
  },
  'tower.hourglass.power': {
    group: 'hourglass', prio: 2,
    patch: { send: 0.3, layers: [
      { k: 'osc', wave: 'sawtooth', note: [0, R.hourglass - 1], to: 4, lp: 1200, a: 0.3, d: 0.8, s: 0.7, r: 0.1, gain: 0.06 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 500, fTo: 4000, q: 2, a: 0.9, d: 0.2, s: 0.8, r: 0.05, gain: 0.06 },
      { k: 'grains', at: 0.1, n: 10, over: 1, degs: 4, fade: -8, panSpread: 0.6, layer: { k: 'pluck', note: [0, R.hourglass], bright: 0.9, decay: 0.06, gain: 0.08 } },
    ] },
  },

  // ---- Crane Loft: paper flutters; a dry paper snap; Murmuration is a hundred overlapping flutters.
  'tower.crane.fire': {
    group: 'crane', gap: 80, degs: [0, 1, 3],
    patch: { layers: [
      { k: 'grains', n: 5, over: 0.12, cents: 300, panSpread: 0.15, layer: { k: 'noise', colour: 'white', type: 'bandpass', f: 2500, fTo: 5000, q: 1.5, a: 0.004, d: 0.02, r: 0.01, gain: 0.1 } },
      { k: 'pluck', note: [2, R.crane], bright: 0.4, decay: 0.09, gain: 0.06 },
    ] },
  },
  'tower.crane.impact': {
    group: 'crane', gap: 70, prio: 0, quant: true, cents: 60,
    patch: { layers: [
      { k: 'noise', colour: 'white', type: 'highpass', f: 2000, a: 0.001, d: 0.025, r: 0.01, gain: 0.15 },
      { k: 'noise', colour: 'pink', type: 'bandpass', f: 1200, q: 2, a: 0.002, d: 0.04, r: 0.01, gain: 0.08 },
    ] },
  },
  'tower.crane.upgrade': {
    group: 'crane', prio: 2, demo: 4,
    patch: arp((d) => [
      { k: 'pluck', note: [d, R.crane], bright: 0.4, decay: 0.35, gain: 0.2 },
      { k: 'noise', colour: 'white', type: 'bandpass', f: 3000, fTo: 5000, q: 1.5, a: 0.004, d: 0.03, r: 0.01, gain: 0.05 },
    ], 0.1),
  },
  'tower.crane.power': {
    group: 'crane', prio: 2,
    patch: { send: 0.2, layers: [
      { k: 'grains', n: 100, over: 6.5, cents: 700, panSpread: 0.95, layer: { k: 'noise', colour: 'white', type: 'bandpass', f: 2800, fTo: 5200, q: 1.5, a: 0.006, d: 0.03, r: 0.015, gain: 0.13 } },
      { k: 'grains', at: 0.2, n: 14, over: 6, degs: 4, panSpread: 0.8, layer: { k: 'pluck', note: [0, R.crane], bright: 0.35, decay: 0.2, gain: 0.05 } },
    ] },
  },
};
