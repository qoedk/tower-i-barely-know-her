import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * Parry stance: for a short while every Physical projectile is deflected (the sim checks `parryUntil`).
 * Elemental and Arcane damage still land. params: duration (seconds).
 */
export const parry: AbilityImpl = {
  fire(sim, e, a, st) {
    // Second call: the stance ends (see below).
    if (st.n.held) { st.n.held = 0; return; }
    e.parryUntil = sim.tick + sec(a.params.duration!);
    // Hold the wind-up open for the length of the stance so the view keeps the guard pose; the sim calls
    // fire once more when it closes.
    st.n.held = 1;
    st.windupUntil = e.parryUntil;
    sim.emit('fx', 'parryStance', e.id, a.params.duration!, e.x, e.z, 0.8);
  },
};

/**
 * Collapse into a bone pile at health thresholds: he lies still and takes extra damage while skeletal
 * foot soldiers climb out one by one. params: duration (seconds), vuln (damage multiplier), count.
 */
export const bonePile: AbilityImpl = {
  fire(sim, e, a, st) {
    // Second call: the pile has stood up again (see below).
    if (st.n.down) { st.n.down = 0; return; }
    const until = sim.tick + sec(a.params.duration!);
    // Hold the wind-up open while he lies in pieces so the view keeps the heap; the sim calls fire once more at the end.
    st.n.down = 1;
    st.windupUntil = until;
    e.haltUntil = Math.max(e.haltUntil, until);
    e.vulnMul = a.params.vuln!;
    e.vulnUntil = until;
    // The view reads this to lay the giant down.
    e.c.pileUntil = until;
    st.n.left = a.params.count!;
    st.n.nextAt = sim.tick;
    st.n.gap = Math.max(1, Math.floor(sec(a.params.duration!) / a.params.count!));
  },
  tick(sim, e, _a, st) {
    if (!st.n.left || sim.tick < st.n.nextAt!) return;
    st.n.left--;
    st.n.nextAt = sim.tick + st.n.gap!;
    // They climb out on alternating sides of the pile, a little ahead of and behind it.
    const side = st.n.left % 2 === 0 ? 0.5 : -0.4;
    const len = sim.map.routes[e.route]!.length;
    const s = sim.spawnEnemy('soldier', e.route, Math.max(0, Math.min(len - 0.5, e.dist + side)));
    sim.emit('fx', 'boneRise', s.id, 0, s.x, s.z, 0.5);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const japanAbilities: Record<string, AbilityImpl> = { parry, bonePile };
