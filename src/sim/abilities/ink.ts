import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * The Inkstone Tortoise spills its ink on the road ahead of itself. Every tower standing in the blot sees only
 * `rangeMul` of its range until the ink dries (`duration` seconds); the blot is a zone, so the view can show
 * where it lies and for how long. A freeze, stun or shove during the wind-up rights the inkstone (`cancelable`).
 * params: ahead (tiles further along the road), radius, duration, rangeMul.
 */
export const inkSpill: AbilityImpl = {
  fire(sim, e, a) {
    const len = sim.map.routes[e.route]!.length;
    const at = { x: 0, y: 0, z: 0 };
    sim.map.posAt(e.route, Math.min(len - 0.5, e.dist + a.params.ahead!), at);
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - at.x) ** 2 + (t.cz - at.z) ** 2 > r * r) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      sim.emit('fx', 'inked', t.id, a.params.duration!, t.cx, t.cz);
      n++;
    }
    // Harmless in itself: it gives the blot a place and a lifetime.
    sim.addZone('inkBlot', null, at.x, at.z, r, a.params.duration!, 0, 0);
    // (x, z) is the tortoise, (x2, z2) where the ink lands; `v` is how many towers it caught.
    sim.emit('fx', 'inkSpill', e.id, n, e.x, e.z, at.x, at.z);
  },
};

/**
 * The Mist Elder walks into the mist. For `duration` seconds it stands where it vanished and nothing can hurt
 * it (the same ward that covers a boss lying in pieces); then it steps out `tiles` further along the road, never
 * closer to Her than `keep` tiles. Burning and bleeding are left at the edge of the mist, and a shove or a
 * rewind while it is in there moves nothing. Its history is not rewritten, so a rewind afterwards fetches it
 * back to where it went in.
 * params: duration, tiles, keep.
 */
export const mistWalk: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.duration!);
    e.haltUntil = Math.max(e.haltUntil, until);
    e.wardMul = 0;
    e.wardUntil = until;
    e.burnUntil = e.bleedUntil = 0;
    st.n.outAt = until;
    st.n.at = e.dist;
    // The figures read `c.scale`: in the mist there is next to nothing of it to see.
    e.c.scale = 0.04;
    e.c.veiled = until;
    sim.emit('fx', 'mistIn', e.id, a.params.duration!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    const out = st.n.outAt ?? 0;
    if (out <= 0) return;
    if (sim.tick < out) {
      // A shove or a rewind finds nothing to take hold of.
      if (e.dist !== st.n.at) {
        e.dist = st.n.at!;
        sim.map.posAt(e.route, e.dist, e);
      }
      return;
    }
    st.n.outAt = 0;
    e.c.veiled = 0;
    e.c.scale = 1;
    const len = sim.map.routes[e.route]!.length, fx = e.x, fz = e.z;
    const to = Math.max(e.dist, Math.min(len - a.params.keep!, e.dist + a.params.tiles!));
    e.dist = to;
    sim.map.posAt(e.route, e.dist, e);
    // (x, z) is where it went in, (x2, z2) where it comes out.
    sim.emit('fx', 'mistOut', e.id, to, fx, fz, e.x, e.z);
  },
};

/**
 * A few strokes of the brush become soldiers behind the Elder, each most of a tile after the last.
 * params: role (index into the five roles), count.
 */
export const brushStrokes: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 1]!;
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0.2, e.dist - 0.8 * (i + 1)));
      // Still wet: they stand a moment before they walk.
      o.haltUntil = sim.tick + sec(0.6 + i * 0.15);
    }
    sim.emit('fx', 'brushStrokes', e.id, a.params.count!, e.x, e.z);
  },
};

/** Boss abilities introduced by the Ink Mountains, keyed by AbilityDef.type. */
export const inkAbilities: Record<string, AbilityImpl> = { inkSpill, mistWalk, brushStrokes };
