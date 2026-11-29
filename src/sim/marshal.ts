import { MARSHAL } from '../data/marshal';
import { TOWERS } from '../data/towers';
import type { TargetingMode, TowerId } from '../data/types';

/** What the planner needs to know about a tower: which it is, what it is, and how far it stands from Her. */
export interface MarshalTower { id: number; def: TowerId; toHer: number; /** A water form (decision 39). */ water?: boolean }

export interface MarshalPlan {
  /** The mode for every tower given, by tower id. */
  modes: Map<number, TargetingMode>;
  /** How many AIMING towers are on each mode of `MARSHAL.modes` (towers that never aim are not counted). */
  counts: Record<string, number>;
  /** Towers that never aim at one enemy; they are set to `MARSHAL.idle`. */
  aimless: number;
}

/**
 * The Marshal's plan (decision 35). A pure function: the same towers always get the same modes, whatever order
 * they are given in. In words:
 *
 * 1. Towers that never aim are set aside. The rest are sorted by distance to Her.
 * 2. With enough towers, the one nearest Her that can hit the air is put on watch (Fastest: Runners and Flyers).
 * 3. The nearest quarter stand guard: they would rather finish leaks (Last, then Fastest) than follow their role.
 * 4. Guards choose first, nearest Her first; then everyone else, from the gate inwards. Each takes the best mode
 *    on its list that is not yet full. A mode is full at an even share of the towers (plus a little slack once
 *    there are many), which is what spreads the plan.
 * 5. With enough towers, a mode nobody chose is given the tower that minds least, taken from the fullest mode,
 *    and the same is done until the fullest mode holds at most `slack` + 1 more than the emptiest.
 */
export function planMarshal(towers: readonly MarshalTower[]): MarshalPlan {
  const M = MARSHAL;
  const modes = new Map<number, TargetingMode>();
  const counts: Record<string, number> = {};
  for (const m of M.modes) counts[m] = 0;
  const aiming: MarshalTower[] = [];
  let aimless = 0;
  for (const t of towers) {
    if (M.aimless.includes(t.def) && !(t.water && M.waterAims[t.def])) {
      modes.set(t.id, M.idle);
      aimless++;
    } else aiming.push(t);
  }
  // Nearest Her first; the id settles equal distances, so the input order never matters.
  aiming.sort((a, b) => a.toHer - b.toHer || a.id - b.id);
  const n = aiming.length;
  if (n === 0) return { modes, counts, aimless };
  const many = n >= M.fullSpreadFrom;
  const room = Math.ceil(n / M.modes.length) + (many ? M.slack : 0);
  const guards = n > 1 ? Math.ceil(n * M.guardShare) : 0;
  const prefs = new Map<number, TargetingMode[]>();
  aiming.forEach((t, i) => {
    const own = M.prefer[(t.water ? M.waterAims[t.def] : undefined) ?? M.role[t.def]];
    prefs.set(t.id, i < guards ? [...M.guard, ...own.filter((m) => !M.guard.includes(m))] : own);
  });
  const give = (t: MarshalTower, m: TargetingMode): void => {
    const was = modes.get(t.id);
    if (was) counts[was]!--;
    modes.set(t.id, m);
    counts[m]!++;
  };
  let watch = -1;
  if (n >= M.watchFrom) {
    const w = aiming.find((t) => TOWERS[t.def].hitsAir);
    if (w) {
      watch = w.id;
      give(w, M.watch);
    }
  }
  const order = [...aiming.slice(0, guards), ...aiming.slice(guards).reverse()];
  for (const t of order) {
    if (t.id === watch) continue;
    const list = prefs.get(t.id)!;
    give(t, list.find((m) => counts[m]! < room) ?? list[0]!);
  }
  // The tower in the fullest mode that minds least being moved to `m` (the watch stays where it is).
  const move = (m: TargetingMode): boolean => {
    const from = M.modes.reduce((a, c) => (counts[c]! > counts[a]! ? c : a));
    let pick: MarshalTower | null = null,
      rank = Infinity;
    for (const t of aiming) {
      if (t.id === watch || modes.get(t.id) !== from) continue;
      const r = prefs.get(t.id)!.indexOf(m);
      if (r < rank || (r === rank && pick !== null && t.id < pick.id)) {
        rank = r;
        pick = t;
      }
    }
    if (pick) give(pick, m);
    return pick !== null;
  };
  if (many) {
    for (const m of M.modes) if (counts[m] === 0) move(m);
    // Then level: the fullest mode never holds more than `slack` + 1 above the emptiest.
    for (let i = 0; i < n; i++) {
      const low = M.modes.reduce((a, c) => (counts[c]! < counts[a]! ? c : a));
      if (Math.max(...M.modes.map((m) => counts[m]!)) - counts[low]! <= M.slack + 1 || !move(low)) break;
    }
  }
  return { modes, counts, aimless };
}
