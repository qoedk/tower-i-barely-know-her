import { STEAM } from '../../data/worlds/budapest';
import type { Sim, StageEventImpl } from '../sim';
import { sec, type Enemy } from '../types';

const PERIOD = sec(STEAM.calm + STEAM.warn + STEAM.hang);
const WARN = sec(STEAM.warn);
const END = sec(STEAM.warn + STEAM.hang);

/** The steam only belongs to the stage that names it: a boss that visits another island brings no bath-house with it. */
function home(sim: Sim): boolean {
  return sim.world.stageEvent === 'bathSteam';
}

/**
 * Where the scripted steam stands in the wave being fought: negative while the air is clear, then the ticks since
 * the vents were first heard (so `WARN` and above is steam on the road). The same wave number and start tick
 * always give the same weather.
 */
function scripted(sim: Sim): number {
  if (!home(sim) || sim.phase !== 'wave' || sim.waveIndex + 1 < STEAM.fromWave) return -1;
  return ((sim.tick - sim.waveStartTick) % PERIOD) - sec(STEAM.calm);
}

/** Ticks since a steam called out of turn was first heard, or -1 when none is running. `steamFrom` is that tick plus one, so 0 means none. */
function called(sim: Sim): number {
  const from = sim.g.steamFrom ?? 0;
  return from > 0 && sim.tick + 1 < from + END ? sim.tick + 1 - from : -1;
}

/** True while the steam lies on the road. */
export function steamLies(sim: Sim): boolean {
  return scripted(sim) >= WARN || called(sim) >= WARN;
}

/**
 * How thick the steam is, for the view: 0 clear, rising to 1 over the warning, 1 while it lies, and thinning away
 * over its last two seconds.
 */
export function steamLevel(sim: Sim): number {
  const thin = sec(2);
  let level = 0;
  for (const at of [scripted(sim), called(sim)]) if (at >= 0) level = Math.max(level, at < WARN ? at / WARN : Math.min(1, (END - at) / thin));
  return level;
}

/**
 * Whether a walker is on the stretch the steam lies on. Only those on foot and without a title: a raven flies over
 * it, and nothing with a title takes the waters.
 */
export function onStretch(e: Enemy): boolean {
  return !e.flying && !e.boss && e.route === 0 && e.dist >= STEAM.from - 0.5 && e.dist < STEAM.to + 0.5;
}

/** The middle of the stretch, where the warning is given. */
function middle(sim: Sim): { x: number; z: number } {
  return sim.map.groundRoutes[0]!.points[Math.round((STEAM.from + STEAM.to) / 2)]!;
}

function warn(sim: Sim): void {
  const at = middle(sim);
  sim.emit('stageEventWarn', 'bathSteam', 0, STEAM.warn, at.x, at.z);
}

/** Out of the steam, or the steam off them: damp, which Storm likes. */
function dampen(sim: Sim, e: Enemy): void {
  e.c.steamed = 0;
  sim.soak(e, STEAM.damp);
}

/**
 * Steam from the Baths. Its rhythm is derived from the wave number and the wave's start tick alone, so a run
 * resumed from a wave-boundary save sees exactly the same weather; only a steam called out of turn lives in
 * `sim.g`, and that is cleared with the rest of the field when the wave ends.
 */
export const bathSteam: StageEventImpl = {
  tick(sim) {
    const s = scripted(sim), c = called(sim);
    // The warning is given once, as the vents are first heard.
    if (s === 0) warn(sim);
    if (s === WARN || c === WARN) sim.emit('stageEvent', 'bathSteam', 0, STEAM.hang);
    if (s >= WARN || c >= WARN) {
      sim.g.steamOn = 1;
      for (const e of sim.enemies) {
        if (e.dead) continue;
        if (!onStretch(e)) {
          if (e.c.steamed) dampen(sim, e);
          continue;
        }
        // Held from tick to tick, so both end with the steam, or with the stretch, and not a moment later.
        e.c.steamed = 1;
        sim.holdSlow(e, 'steam', STEAM.slow);
        if (sim.tick + 2 <= e.wardUntil && e.wardMul < STEAM.taken) continue;
        e.wardMul = STEAM.taken;
        e.wardUntil = Math.max(e.wardUntil, sim.tick + 2);
      }
      return;
    }
    if (!sim.g.steamOn) return;
    // It lifts: everybody it was hiding is seen again, and is damp.
    sim.g.steamOn = 0;
    let out = 0;
    for (const e of sim.enemies) {
      if (e.dead || !e.c.steamed) continue;
      dampen(sim, e);
      out++;
    }
    const at = middle(sim);
    if (out > 0) sim.emit('fx', 'steamLift', 0, out, at.x, at.z);
  },
  trigger(sim) {
    if (!home(sim)) return;
    if (steamLies(sim)) {
      // Called while it already lies: it hangs a whole turn more, counted from now.
      sim.g.steamFrom = sim.tick + 1 - WARN;
      return;
    }
    // A steam already on its way is not called twice.
    if (steamLevel(sim) > 0) return;
    sim.g.steamFrom = sim.tick + 1;
    warn(sim);
  },
};

/** Budapest's stage events, keyed by WorldDef.stageEvent. */
export const budapestEvents: Record<string, StageEventImpl> = { bathSteam };
