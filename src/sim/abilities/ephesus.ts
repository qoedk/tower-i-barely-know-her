import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * The Moon Stag gathers itself and clears a stretch of the road in one bound: `tiles` further along, never closer
 * to Her than `keep`. It lands at a run, so whatever was slowing it is left behind and no slow takes hold for
 * `fleet` seconds. Its history is not rewritten, so a rewind afterwards fetches it back to where it took off. A
 * freeze, stun or shove while it gathers itself and it stays where it is (the engine's `cancelable`).
 * params: tiles, keep, fleet.
 */
const bound: AbilityImpl = {
  fire(sim, e, a) {
    const len = sim.map.routes[e.route]!.length, fx = e.x, fz = e.z;
    e.dist = Math.max(e.dist, Math.min(len - a.params.keep!, e.dist + a.params.tiles!));
    sim.map.posAt(e.route, e.dist, e);
    e.slows.length = 0;
    e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, sim.tick + sec(a.params.fleet!));
    // (x, z) is where it took off, (x2, z2) where it lands; `v` is how far along the road that is.
    sim.emit('fx', 'bound', e.id, e.dist, fx, fz, e.x, e.z);
  },
};

/**
 * The Marsh Boar gets its tusks under the ground and heaves. Every tower within `radius` of it is thrown out of
 * true and does nothing for `duration` seconds. Freeze or stun it while it digs in and the ground stays where it is
 * (the engine's `cancelable`).
 * params: radius, duration.
 */
const rootUp: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.radius! ** 2;
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      sim.disableTower(t, a.params.duration!, 'stun');
      sim.emit('fx', 'uprooted', t.id, a.params.duration!, t.cx, t.cz);
      n++;
    }
    // `v` is how many towers it threw; x2 how far the ground heaved.
    sim.emit('fx', 'rootUp', e.id, n, e.x, e.z, a.params.radius!);
  },
};

/** True while the Boar's coat of mud is on it (the view reads this). */
export function caked(e: { c: Record<string, number> }, tick: number): boolean {
  return (e.c.caked ?? 0) > tick;
}

/**
 * Hurt, the Boar lies down in the mud for `duration` seconds. Going down puts out whatever was burning on it and
 * washes off every slow, mark, hex, bleed and broken plate; it can be hit as hard as ever while it lies there. It
 * gets up caked, and for `caked` seconds the cake takes all but `taken` of every blow.
 * params: duration, caked, taken.
 */
const wallow: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.duration!);
    e.haltUntil = Math.max(e.haltUntil, until);
    e.burnUntil = e.bleedUntil = e.markedUntil = e.sunderUntil = e.hexUntil = e.soakedUntil = e.chillUntil = 0;
    e.slows.length = 0;
    st.n.upAt = until;
    sim.emit('fx', 'wallow', e.id, a.params.duration!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    const up = st.n.upAt ?? 0;
    if (up <= 0 || sim.tick < up) return;
    st.n.upAt = 0;
    const until = sim.tick + sec(a.params.caked!);
    e.wardMul = a.params.taken!;
    e.wardUntil = Math.max(e.wardUntil, until);
    e.c.caked = until;
    sim.emit('fx', 'caked', e.id, a.params.caked!, e.x, e.z);
  },
};

/** Boss abilities introduced by the Temple of Artemis, keyed by AbilityDef.type. */
export const ephesusAbilities: Record<string, AbilityImpl> = { bound, rootUp, wallow };
