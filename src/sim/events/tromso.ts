import type { Element } from '../../data/types';
import { AURORA } from '../../data/worlds/tromso';
import type { Sim, StageEventImpl } from '../sim';
import { sec } from '../types';

const PERIOD = sec(AURORA.calm + AURORA.warn + AURORA.glow);
const CALM = sec(AURORA.calm);
const WARN = sec(AURORA.warn);
const END = sec(AURORA.warn + AURORA.glow);
const N = AURORA.colours.length;

/** One of the lights' colours, as the data gives it. */
export type Colour = (typeof AURORA.colours)[number];

/** The lights only belong to the stage that names them: a boss that visits another island brings no sky with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'northernLights';
}

/** Ticks into the wave being fought, or -1 when no wave of the lights' is being fought. */
function elapsed(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < AURORA.fromWave) return -1;
  return sim.tick - sim.waveStartTick;
}

/**
 * Where the scripted lights stand in the wave being fought: negative while the sky is quiet, then the ticks since
 * they began to gather (so `WARN` and above is lights glowing). The same wave number and start tick always give the
 * same sky.
 */
function scripted(sim: Sim): number {
  const t = elapsed(sim);
  return t < 0 ? -1 : (t % PERIOD) - CALM;
}

/**
 * Which colour the scripted lights are, or will next be, in this wave: they take turns, starting from the wave's
 * number. Each period ends with its glow, so the period being lived through names both.
 */
function scriptedTurn(sim: Sim): number {
  const t = Math.max(0, elapsed(sim));
  return (sim.waveIndex + Math.floor(t / PERIOD)) % N;
}

/** Ticks since lights called out of turn began to gather, or -1 when none are up. `lightsFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.lightsFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/**
 * The lights in the sky now: which colour, and how far along. Lights called out of turn win while they last, so there
 * is only ever one colour in the sky. `at` counts ticks from the first gathering; `WARN` and above is a glow.
 */
function current(sim: Sim): { colour: Colour; at: number } | null {
  const c = called(sim);
  if (c >= 0) return { colour: AURORA.colours[(sim.g.lightsTurn ?? 0) % N]!, at: c };
  const s = scripted(sim);
  if (s >= 0) return { colour: AURORA.colours[scriptedTurn(sim)]!, at: s };
  return null;
}

/** The colour of the lights while they glow, or null under a quiet sky (or while they are only gathering). */
export function glowing(sim: Sim): Colour | null {
  const now = current(sim);
  return now && now.at >= WARN ? now.colour : null;
}

/**
 * The lights for the view: their colour (also while they gather), and how bright: 0 quiet, rising to 0.5 over the
 * warning, 1 while they glow, and fading over their last two seconds.
 */
export function lightsLevel(sim: Sim): { colour: Colour | null; level: number } {
  const now = current(sim);
  if (!now) return { colour: null, level: 0 };
  const fade = sec(2);
  const level = now.at < WARN ? (now.at / WARN) * 0.5 : Math.min(1, (END - now.at) / fade);
  return { colour: now.colour, level: Math.max(0, level) };
}

function warn(sim: Sim, colour: Colour): void {
  const at = sim.map.monument;
  sim.emit('stageEventWarn', colour.event, 0, AURORA.warn, at.x, at.z);
}

/**
 * The northern lights. Their rhythm is derived from the wave number and the wave's start tick alone, so a run resumed
 * from a wave-boundary save sees exactly the same sky; only lights called out of turn live in `sim.g`, and those are
 * cleared with the rest of the field when the wave ends.
 *
 * While they glow, everything on the stage fears the element of their colour instead of the world's own (the Sun):
 * Storm under green, Frost under violet. What it shrugs off (Tide) does not change.
 */
export const northernLights: StageEventImpl = {
  tick(sim) {
    if (!home(sim)) return;
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the lights begin to gather.
    if (s === 0 && c < 0) warn(sim, AURORA.colours[scriptedTurn(sim)]!);
    const now = current(sim);
    if (now && now.at === WARN) sim.emit('stageEvent', now.colour.event, 0, AURORA.glow);
    const lit = glowing(sim);
    // `lightsOn` is the colour's turn plus one while the lights glow, so their going out is said once.
    const on = lit ? AURORA.colours.indexOf(lit) + 1 : 0;
    if (on === (sim.g.lightsOn ?? 0)) return;
    if (!on) {
      const at = sim.map.monument;
      sim.emit('fx', 'lightsFade', 0, 0, at.x, at.z);
    }
    sim.g.lightsOn = on;
  },
  trigger(sim) {
    if (!home(sim)) return;
    // Lights already in the sky are not called twice.
    if (current(sim)) return;
    // They come in the colour whose turn is next.
    const turn = scriptedTurn(sim);
    sim.g.lightsTurn = turn;
    sim.g.lightsFrom = sim.tick + 1;
    warn(sim, AURORA.colours[turn]!);
  },
  fears(sim): Element | undefined {
    return glowing(sim)?.fears;
  },
};

/** Tromsø's stage events, keyed by WorldDef.stageEvent. */
export const tromsoEvents: Record<string, StageEventImpl> = { northernLights };
