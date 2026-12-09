import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * The Lion of the Eaves does not go round by the stair. Where the road doubles back within `reach` tiles of it, no
 * lower than where it stands and no more than `most` tiles of road further on, it bounds straight across to that
 * street; anywhere else it clears `hop` tiles of the road ahead. It is `air` seconds off the ground and can be hit
 * all the way, and it never lands closer to Her than `keep` tiles. A freeze, stun or shove while it crouches keeps
 * it on the ground (`cancelable`).
 *
 * While it is in the air its place on the road is already the landing (so it looks where it is going, and a shove
 * or a rewind in mid-air moves nothing), and its position is drawn along the arc by hand: the simulation only places
 * a walker that is walking.
 */
export const terraceBound: AbilityImpl = {
  fire(sim, e, a, st) {
    const p = a.params, len = sim.map.routes[e.route]!.length;
    const limit = Math.max(e.dist, len - p.keep!), at = { x: 0, y: 0, z: 0 };
    let to = Math.min(limit, e.dist + p.hop!);
    for (let d = Math.floor(e.dist + p.hop!) + 1; d <= Math.min(limit, e.dist + p.most!); d++) {
      sim.map.posAt(e.route, d, at);
      if ((at.x - e.x) ** 2 + (at.z - e.z) ** 2 <= p.reach! ** 2 && at.y >= e.y - 0.01) to = d;
    }
    const until = sim.tick + sec(p.air!);
    st.n.landAt = until;
    st.n.from = sim.tick;
    st.n.fx = e.x;
    st.n.fy = e.y;
    st.n.fz = e.z;
    st.n.to = to;
    e.dist = to;
    e.haltUntil = Math.max(e.haltUntil, until);
    sim.map.posAt(e.route, to, at);
    // (x, z) is where it leaves the ground, (x2, z2) where it will land; `v` is how long it is in the air.
    sim.emit('fx', 'boundUp', e.id, p.air!, e.x, e.z, at.x, at.z);
  },
  tick(sim, e, _a, st) {
    const land = st.n.landAt ?? 0;
    if (land <= 0) return;
    e.dist = st.n.to!;
    const at = sim.map.posAt(e.route, e.dist, { x: 0, y: 0, z: 0 });
    if (sim.tick >= land) {
      st.n.landAt = 0;
      e.x = at.x;
      e.y = at.y;
      e.z = at.z;
      sim.emit('fx', 'boundDown', e.id, 0, e.x, e.z);
      return;
    }
    const u = (sim.tick - st.n.from!) / (land - st.n.from!), fy = st.n.fy!;
    e.x = st.n.fx! + (at.x - st.n.fx!) * u;
    e.z = st.n.fz! + (at.z - st.n.fz!) * u;
    // A parabola over the straight line between the two streets, higher the further it has to climb.
    e.y = fy + (at.y - fy) * u + (0.8 + Math.abs(at.y - fy) * 0.5) * 4 * u * (1 - u);
  },
};

/**
 * Four horses with nobody holding the reins: after they rear, they bolt for `duration` seconds at `speedMul` times
 * their pace, and no slow holds them while they do. A freeze or a stun while they rear settles them (`cancelable`).
 * params: duration, speedMul.
 */
export const teamBolt: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    e.speedMul = a.params.speedMul!;
    e.speedUntil = until;
    e.ignoreSlowUntil = until;
    sim.emit('fx', 'teamBolt', e.id, a.params.duration!, e.x, e.z);
  },
};

/**
 * Marble does not like being hit. At each health mark a cloud of its dust goes up round the team: every tower inside
 * `radius` sees only `rangeMul` of its range until the dust settles (`duration` seconds). The cloud is a zone, so
 * the view can show where it hangs and for how long.
 * params: radius, duration, rangeMul.
 */
export const marbleDust: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      sim.emit('fx', 'dusted', t.id, a.params.duration!, t.cx, t.cz);
      n++;
    }
    // Harmless in itself: it gives the cloud a place and a lifetime.
    sim.addZone('marbleDust', null, e.x, e.z, r, a.params.duration!, 0, 0);
    // `v` is how many towers it caught; `x2` is the cloud's radius.
    sim.emit('fx', 'marbleDust', e.id, n, e.x, e.z, r);
  },
};

/** Boss abilities introduced by the Mausoleum at Halicarnassus, keyed by AbilityDef.type. */
export const halicarnassusAbilities: Record<string, AbilityImpl> = { terraceBound, teamBolt, marbleDust };
