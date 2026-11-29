/**
 * §7.0 auto-cast: when a tower with auto-cast on fires its ready ACTIVE power by itself (decision 34).
 *
 * - `crowd`: enemies the power would affect before it is worth spending (the brief's "at least five").
 * - `practiceCrowd`: the same on a practice stage, where the parade is thin and nothing is at stake: whoever is
 *   there is enough, so the player sees the power go off.
 * - `lastStand`: an affected enemy this many tiles or fewer from Her is worth the power whatever the head count,
 *   and so is a boss or mini-boss anywhere.
 * - `minCarry`: Tsunami only counts ground enemies that have walked at least this share of its carry distance
 *   (washing a group back from the gate to the gate is a wasted cast).
 * - `minRewind`: Yesterday only counts enemies it would send back at least this many tiles.
 */
export const AUTOCAST = { crowd: 5, practiceCrowd: 1, lastStand: 6, minCarry: 0.5, minRewind: 1 };
