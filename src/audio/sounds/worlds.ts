import type { BedId, SceneId } from '../manifest';
import type { Patch } from '../types';

/**
 * Timbres of the procedural fallback beds (§15.7), one per world and one for the menu. Each bed is a slow
 * pad, a drone on the root and occasional single notes; these numbers choose the colour of all three.
 *
 *   pad      wave, low-pass cutoff in hertz, level and octave of the slow chord
 *   drone    level and octave of the root drone
 *   voice    which instrument plays the occasional notes: a plucked string, a small bell or a breathy flute
 *   bright   0 to 1, pick hardness or bell brightness
 *   decay    ring time of a note in seconds
 *   octave   register of the notes
 *   gain     level of the notes
 *   density  chance of a note on any beat (silence is most of the music)
 */
export interface BedTimbre {
  pad: { wave: OscillatorType; lp: number; gain: number; octave: number };
  drone: { gain: number; octave: number };
  voice: 'pluck' | 'bell' | 'flute';
  bright: number; decay: number; octave: number; gain: number; density: number;
  /**
   * Optional: a figure that seems to climb for ever (the Impossible Stair). It steps up the scale one degree every
   * `beats` beats, sounded in `octaves` octaves at once from `lowest`, each weighted by where it lies in that span
   * (loudest in the middle, silent at both ends), so the voices that leave at the top are replaced unnoticed from
   * below: a Shepard scale. A second voice follows `canon` steps behind, a fifth up and quieter.
   */
  rising?: { gain: number; octaves: number; lowest: number; beats: number; canon: number };
}

export const BED_TIMBRES: Record<SceneId, BedTimbre> = {
  // Soft bell tones and a single plucked string.
  menu: { pad: { wave: 'triangle', lp: 900, gain: 0.035, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'bell', bright: 0.5, decay: 2.4, octave: 5, gain: 0.07, density: 0.3 },
  // A lyre over sea swell.
  greece: { pad: { wave: 'triangle', lp: 800, gain: 0.035, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'pluck', bright: 0.55, decay: 1.8, octave: 4, gain: 0.1, density: 0.28 },
  // A long-necked lute over a still, hot drone.
  egypt: { pad: { wave: 'sawtooth', lp: 500, gain: 0.02, octave: 3 }, drone: { gain: 0.07, octave: 2 }, voice: 'pluck', bright: 0.8, decay: 1.1, octave: 4, gain: 0.09, density: 0.22 },
  // Clay flutes, close and humid.
  aztec: { pad: { wave: 'sine', lp: 1200, gain: 0.04, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'flute', bright: 0.4, decay: 1.4, octave: 5, gain: 0.06, density: 0.25 },
  // A bowed drone, cold and vast.
  norse: { pad: { wave: 'sawtooth', lp: 420, gain: 0.03, octave: 2 }, drone: { gain: 0.08, octave: 2 }, voice: 'flute', bright: 0.2, decay: 2.6, octave: 4, gain: 0.05, density: 0.12 },
  // A zither and soft bronze chimes; mostly silence.
  china: { pad: { wave: 'sine', lp: 1000, gain: 0.03, octave: 3 }, drone: { gain: 0.035, octave: 2 }, voice: 'bell', bright: 0.7, decay: 2.8, octave: 5, gain: 0.06, density: 0.14 },
  // Sparse koto; silence is the main instrument.
  japan: { pad: { wave: 'sine', lp: 900, gain: 0.025, octave: 3 }, drone: { gain: 0.03, octave: 2 }, voice: 'pluck', bright: 0.9, decay: 2.2, octave: 4, gain: 0.1, density: 0.12 },
  // Single dry shamisen notes.
  kanagawa: { pad: { wave: 'triangle', lp: 700, gain: 0.02, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'pluck', bright: 1, decay: 0.7, octave: 4, gain: 0.11, density: 0.2 },
  // The further shores (decision 44).
  // Plainchant without the voices: a bell far off over a stone-cold pad.
  saintmichel: { pad: { wave: 'triangle', lp: 650, gain: 0.03, octave: 3 }, drone: { gain: 0.06, octave: 2 }, voice: 'bell', bright: 0.45, decay: 3, octave: 4, gain: 0.07, density: 0.14 },
  // A mandolin over lapping water.
  venice: { pad: { wave: 'sine', lp: 1100, gain: 0.03, octave: 3 }, drone: { gain: 0.035, octave: 2 }, voice: 'pluck', bright: 0.7, decay: 1.5, octave: 5, gain: 0.09, density: 0.26 },
  // A whistle on the wind over a long, low drone.
  faroe: { pad: { wave: 'sawtooth', lp: 480, gain: 0.028, octave: 2 }, drone: { gain: 0.07, octave: 2 }, voice: 'flute', bright: 0.3, decay: 2.4, octave: 5, gain: 0.055, density: 0.14 },
  // A plucked drone-string instrument over a tanpura's hum.
  india: { pad: { wave: 'sawtooth', lp: 560, gain: 0.022, octave: 3 }, drone: { gain: 0.075, octave: 2 }, voice: 'pluck', bright: 0.85, decay: 1.9, octave: 4, gain: 0.09, density: 0.2 },
  // Glass bells heard through water, very slow.
  atlantis: { pad: { wave: 'sine', lp: 520, gain: 0.045, octave: 3 }, drone: { gain: 0.05, octave: 1 }, voice: 'bell', bright: 0.25, decay: 3.4, octave: 5, gain: 0.055, density: 0.1 },
  // The cities (.claude/rules/worlds-and-maps.md): placeholders until each is built; its builder may change its own row.
  // A harbour bell over still water.
  copenhagen: { pad: { wave: 'triangle', lp: 760, gain: 0.03, octave: 3 }, drone: { gain: 0.045, octave: 2 }, voice: 'bell', bright: 0.5, decay: 2.6, octave: 5, gain: 0.065, density: 0.16 },
  // One guitar string at a time, warm and dry.
  barcelona: { pad: { wave: 'sine', lp: 900, gain: 0.028, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'pluck', bright: 0.65, decay: 1.6, octave: 4, gain: 0.095, density: 0.22 },
  // A reed's long breath over the river at dusk.
  paris: { pad: { wave: 'triangle', lp: 680, gain: 0.032, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'flute', bright: 0.35, decay: 2.2, octave: 5, gain: 0.055, density: 0.16 },
  // A zither's single notes in a gilded room.
  vienna: { pad: { wave: 'sine', lp: 820, gain: 0.03, octave: 3 }, drone: { gain: 0.035, octave: 2 }, voice: 'pluck', bright: 0.66, decay: 2.2, octave: 5, gain: 0.08, density: 0.24 },
  // A hammered dulcimer's single notes over a fiddle's long low tone and the wide river.
  budapest: { pad: { wave: 'sawtooth', lp: 440, gain: 0.02, octave: 3 }, drone: { gain: 0.06, octave: 2 }, voice: 'pluck', bright: 0.72, decay: 1.5, octave: 4, gain: 0.085, density: 0.18 },
  // A mandolin's single notes under a glass roof, over a soft, cool pad.
  milan: { pad: { wave: 'triangle', lp: 780, gain: 0.032, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'pluck', bright: 0.72, decay: 1.7, octave: 5, gain: 0.085, density: 0.2 },
  // A celesta's small bright notes over snow, a soft low pad, and a tram somewhere far off.
  oslo: { pad: { wave: 'triangle', lp: 700, gain: 0.032, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'bell', bright: 0.7, decay: 2.6, octave: 5, gain: 0.06, density: 0.16 },
  // An accordion's long breath over a low reedy pad, and a ship's horn somewhere across the grey harbour.
  hamburg: { pad: { wave: 'sawtooth', lp: 560, gain: 0.022, octave: 3 }, drone: { gain: 0.065, octave: 2 }, voice: 'flute', bright: 0.3, decay: 2.4, octave: 4, gain: 0.06, density: 0.14 },
  // A breath of a flute, far apart, over a cold glassy pad and a deep drone: the long blue noon of the polar night.
  tromso: { pad: { wave: 'sine', lp: 560, gain: 0.034, octave: 3 }, drone: { gain: 0.055, octave: 1 }, voice: 'flute', bright: 0.3, decay: 3.2, octave: 5, gain: 0.05, density: 0.11 },
  // The second cities (decision 55): Copenhagen's harbour bell until each builder gives its own.
  // A clarinet's low, unhurried notes along the river, over a warm round pad.
  strasbourg: { pad: { wave: 'sine', lp: 820, gain: 0.032, octave: 3 }, drone: { gain: 0.045, octave: 2 }, voice: 'flute', bright: 0.45, decay: 2.0, octave: 4, gain: 0.07, density: 0.2 },
  // A lute's single notes in a castle hall over a viol's low, reedy drone, and the Sound beyond the windows.
  helsingor: { pad: { wave: 'sawtooth', lp: 520, gain: 0.022, octave: 3 }, drone: { gain: 0.055, octave: 2 }, voice: 'pluck', bright: 0.6, decay: 1.6, octave: 4, gain: 0.09, density: 0.18 },
  // A marimba's soft wooden notes and a nylon string over a warm open pad, wind off the mountain and surf on a long beach.
  capetown: { pad: { wave: 'sine', lp: 1050, gain: 0.034, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'pluck', bright: 0.42, decay: 1.2, octave: 4, gain: 0.1, density: 0.26 },
};

/** Beds for scenes outside the campaign. The Training Ground: a soft bell over a warm pad, unhurried. */
const PRACTICE_TIMBRES: Record<Exclude<BedId, SceneId>, BedTimbre> = {
  training: { pad: { wave: 'triangle', lp: 850, gain: 0.03, octave: 3 }, drone: { gain: 0.04, octave: 2 }, voice: 'bell', bright: 0.35, decay: 2.2, octave: 4, gain: 0.07, density: 0.2 },
  // The Impossible Stair: a slow canon that keeps going up without getting anywhere, over a pencil-grey pad.
  paradox: {
    pad: { wave: 'triangle', lp: 700, gain: 0.022, octave: 3 }, drone: { gain: 0.03, octave: 2 }, voice: 'bell', bright: 0.3, decay: 2.6, octave: 5, gain: 0.045, density: 0.1,
    rising: { gain: 0.05, octaves: 4, lowest: 2, beats: 2, canon: 3 },
  },
  // The Ink Mountains: one string plucked and left to ring over a breath of a pad; the silences are the paper.
  ink: { pad: { wave: 'sine', lp: 620, gain: 0.018, octave: 3 }, drone: { gain: 0.028, octave: 2 }, voice: 'pluck', bright: 0.45, decay: 3.2, octave: 4, gain: 0.085, density: 0.09 },
  // The Colossus of Rhodes: a lyre's bright single notes over a warm open pad and the long low hum of bronze in the sun.
  rhodes: { pad: { wave: 'sine', lp: 960, gain: 0.032, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'pluck', bright: 0.62, decay: 2.0, octave: 4, gain: 0.085, density: 0.2 },
  // The Temple of Artemis: a reed pipe, slow and breathy, over still water and a low hum that could be the hives.
  ephesus: { pad: { wave: 'sine', lp: 700, gain: 0.028, octave: 3 }, drone: { gain: 0.042, octave: 2 }, voice: 'flute', bright: 0.35, decay: 2.1, octave: 5, gain: 0.055, density: 0.15 },
  // Olympia: a reed pipe over a low drone in the heat, as the pipers played for the jumpers.
  olympia: { pad: { wave: 'triangle', lp: 720, gain: 0.026, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'flute', bright: 0.5, decay: 1.6, octave: 5, gain: 0.06, density: 0.2 },
  // The Hanging Gardens: a lyre's unhurried notes in a walled garden over a low warm drone, with water running somewhere near.
  babylon: { pad: { wave: 'triangle', lp: 640, gain: 0.03, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'pluck', bright: 0.5, decay: 2.0, octave: 4, gain: 0.085, density: 0.17 },
  // The Lighthouse of Alexandria: a lyre's unhurried notes over a low reed drone, and the harbour at dusk.
  alexandria: { pad: { wave: 'sawtooth', lp: 480, gain: 0.02, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'pluck', bright: 0.58, decay: 2.0, octave: 4, gain: 0.085, density: 0.17 },
  // The Mausoleum at Halicarnassus: a reed pipe's long plain notes over a bright still pad, the bay a long way below.
  halicarnassus: { pad: { wave: 'triangle', lp: 920, gain: 0.03, octave: 3 }, drone: { gain: 0.05, octave: 2 }, voice: 'flute', bright: 0.5, decay: 1.9, octave: 5, gain: 0.055, density: 0.17 },
};

export const bedTimbre = (scene: BedId): BedTimbre => (scene in PRACTICE_TIMBRES ? PRACTICE_TIMBRES[scene as Exclude<BedId, SceneId>] : BED_TIMBRES[scene as SceneId]);

/**
 * The three intensity layers the MusicDirector adds over the bed (§15.4). `pulse` plays on every beat from
 * wave 4, `shaker` on the off-beats from wave 7, and `drone` is a low swell with a slow tremolo that
 * restarts every two bars while a boss is alive (its length is set from the tempo at play time).
 */
export const INTENSITY: { pulse: Patch; shaker: Patch; drone: (barSeconds: number) => Patch } = {
  pulse: { layers: [
    { k: 'osc', wave: 'sine', note: [0, 2], a: 0.012, d: 0.28, r: 0.08, gain: 0.11 },
    { k: 'noise', colour: 'brown', type: 'lowpass', f: 160, a: 0.01, d: 0.1, r: 0.04, gain: 0.05 },
  ] },
  shaker: { layers: [
    { k: 'noise', colour: 'white', type: 'highpass', f: 6500, a: 0.004, d: 0.035, r: 0.02, gain: 0.028 },
    { k: 'noise', colour: 'white', type: 'bandpass', f: 4200, q: 2, at: 0.01, a: 0.004, d: 0.02, r: 0.01, gain: 0.012 },
  ] },
  drone: (bar) => ({ send: 0.3, layers: [
    { k: 'osc', wave: 'sine', note: [0, 1], trem: [0.35, 0.45], a: bar, d: 0.01, s: 1, h: bar, r: bar, gain: 0.1 },
    { k: 'osc', wave: 'sawtooth', note: [0, 2], lp: 220, trem: [0.35, 0.45], a: bar, d: 0.01, s: 1, h: bar, r: bar, gain: 0.05 },
    { k: 'osc', wave: 'triangle', note: ['V', 2], lp: 400, trem: [0.27, 0.3], a: bar, d: 0.01, s: 1, h: bar, r: bar, gain: 0.03 },
  ] }),
};
