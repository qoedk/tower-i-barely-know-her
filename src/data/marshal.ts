import type { TargetingMode, TowerId } from './types';

/**
 * The Marshal (decision 35): one press that sets the targeting of the selected towers (or of every tower) to a
 * sensible, evenly spread plan. It costs nothing and has no cooldown, because it only arranges settings the player
 * could set by hand. Everything the plan is made from is here; `src/sim/marshal.ts` only follows it.
 */
export type MarshalRole = 'control' | 'splash' | 'rapid' | 'heavy' | 'hunter';

export const MARSHAL: {
  /** The modes the plan deals out, in the order ties are settled and the summary is read. */
  modes: TargetingMode[];
  /** What each tower is for. */
  role: Record<TowerId, MarshalRole>;
  /** Towers that never aim at one enemy (auras, pulses, waves): they are set to `idle` and left out of the spread. */
  aimless: TowerId[];
  /**
   * Water forms (decision 39) that differ from their land tower. `waterAims`: aimless on land, but afloat they pick
   * one enemy (the Fishing boat's net), so they join the spread with the role given here.
   */
  waterAims: Partial<Record<TowerId, MarshalRole>>;
  idle: TargetingMode;
  /** Each role's modes, best first. */
  prefer: Record<MarshalRole, TargetingMode[]>;
  /** The towers nearest Her are the last line: these modes go ahead of their role's own. */
  guard: TargetingMode[];
  /** The share of the aiming towers, nearest Her first, that stand guard (rounded up). */
  guardShare: number;
  /** From this many aiming towers, the tower nearest Her that can hit the air is always on `watch`. */
  watchFrom: number;
  watch: TargetingMode;
  /** From this many aiming towers no mode is left unused, and a mode may hold `slack` more than an even share. */
  fullSpreadFrom: number;
  slack: number;
} = {
  modes: ['first', 'last', 'strongest', 'fastest'],
  role: {
    archer: 'rapid', catapult: 'splash', frost: 'control', storm: 'splash', sun: 'heavy', arcane: 'heavy', bell: 'control',
    tide: 'control', hourglass: 'control', crane: 'hunter',
  },
  aimless: ['frost', 'bell', 'tide'],
  // The barge aims as the Archer does and keeps her role; the raft and the wheel aim at nobody, like the Bell and the Engine.
  waterAims: { frost: 'control' },
  idle: 'first',
  prefer: {
    // Slows, freezes and rewinds hold the front of the column.
    control: ['first', 'strongest', 'last', 'fastest'],
    // Blasts and chains want the thick of it: the front, or failing that the biggest body in the crowd.
    splash: ['first', 'strongest', 'last', 'fastest'],
    // Quick single shots split between the front and whoever is about to get through.
    rapid: ['first', 'last', 'fastest', 'strongest'],
    // Long-range heavy hitters spend themselves on whatever has the most health.
    heavy: ['strongest', 'last', 'first', 'fastest'],
    // Cranes chase: Runners and Flyers first.
    hunter: ['fastest', 'last', 'first', 'strongest'],
  },
  guard: ['last', 'fastest'],
  guardShare: 0.25,
  watchFrom: 3,
  watch: 'fastest',
  fullSpreadFrom: 6,
  slack: 1,
};
