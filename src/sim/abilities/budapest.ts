import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy } from '../types';
import { charge } from './greece';

const stopped = (sim: Sim, e: Enemy): boolean => sim.tick < e.frozenUntil || sim.tick < e.stunUntil || sim.tick < e.haltUntil;

/** Which way the road runs on the step that begins at point `i`: one small number for each of the four headings. */
function heading(sim: Sim, e: Enemy, i: number): number {
  const pts = sim.map.routes[e.route]!.points;
  const k = Math.max(0, Math.min(pts.length - 2, i));
  return Math.sign(pts[k + 1]!.x - pts[k]!.x) * 2 + Math.sign(pts[k + 1]!.z - pts[k]!.z);
}

/** How many tiles the road runs straight on from point `i` before it next turns. */
export function straightAhead(sim: Sim, e: Enemy, i: number): number {
  const last = sim.map.routes[e.route]!.points.length - 1, h = heading(sim, e, i);
  let n = 0;
  while (i + n < last && heading(sim, e, i + n) === h) n++;
  return n;
}

/** How fast the cart is going for the road it has had, for the view: 1 at a walk, up to the ability's `most`. */
export function cartPace(sim: Sim, e: Enemy): number {
  return sim.tick < e.speedUntil ? e.speedMul : 1;
}

/**
 * Nobody is holding the cart. On a straight it gathers speed, `gain` of its own pace for every tile since the last
 * corner and up to `most` times it; a corner costs it all of that, and so does anything that stops it dead, since
 * it must start again from standing. Slows still slow it. A shove back up the road shortens its run by as much.
 * When it turns on to `ahead` tiles or more of straight road, that is said aloud.
 * params: gain, most, ahead.
 */
const runaway: AbilityImpl = {
  tick(sim, e, a, st) {
    const i = Math.max(0, Math.floor(e.dist)), h = heading(sim, e, i);
    const turned = st.n.h !== h;
    if (turned) {
      // The corner is the middle of the tile it has just crossed; before its first step there is none.
      const ran = st.n.h === undefined ? 0 : e.dist - (st.n.from ?? e.dist);
      st.n.from = st.n.h === undefined ? e.dist : Math.min(e.dist, i);
      st.n.h = h;
      if (ran * a.params.gain! >= 0.5) sim.emit('fx', 'cartCorner', e.id, ran, e.x, e.z);
      const ahead = straightAhead(sim, e, i);
      if (ahead >= a.params.ahead!) sim.emit('bossTelegraph', 'runaway', e.id, 1.5, e.x, e.z, ahead);
    }
    if (stopped(sim, e) || e.dist < st.n.from!) st.n.from = e.dist;
    const pace = Math.min(a.params.most!, 1 + a.params.gain! * (e.dist - st.n.from!));
    e.speedMul = pace;
    e.speedUntil = sim.tick + 2;
    // Dust at its wheels while it is going at half as fast again or more: twice a second.
    if (pace >= 1.5 && sim.tick % 30 === 0 && !stopped(sim, e)) sim.emit('fx', 'cartDust', e.id, pace, e.x, e.z);
  },
};

/** True while the lion is a statue: stopped, and taking a fraction of the harm. */
export function isStatue(sim: Sim, e: Enemy): boolean {
  return (e.c.statue ?? 0) > sim.tick;
}

/**
 * The lion is stone, and stopped he is a statue again. While he is frozen, stunned or sitting he takes `taken` of
 * the harm he would have; it ends the moment he moves. A slow is not a stop.
 * params: taken.
 */
const statue: AbilityImpl = {
  tick(sim, e, a) {
    if (!stopped(sim, e)) return;
    if (!isStatue(sim, e)) sim.emit('fx', 'statue', e.id, a.params.taken!, e.x, e.z);
    e.c.statue = sim.tick + 2;
    e.wardMul = a.params.taken!;
    e.wardUntil = Math.max(e.wardUntil, sim.tick + 2);
  },
};

/**
 * He sits as he sat on his plinth at the bridge's end, for `sit` seconds, and whoever is on foot within `range`
 * tiles of him is behind a lion: they take `guard` of the harm. Then he springs `tiles` tiles up the road at
 * `speedMul` times his pace, past every slow. A lion that is frozen or stunned when the sitting ends does not spring.
 * params: sit, range, guard, tiles, speedMul (and halt, which holds him still through the warning).
 */
const plinth: AbilityImpl = {
  fire(sim, e, a, st) {
    st.n.until = sim.tick + sec(a.params.sit!);
    st.n.sprung = 0;
    e.haltUntil = Math.max(e.haltUntil, st.n.until);
    sim.emit('fx', 'plinth', e.id, a.params.sit!, e.x, e.z, a.params.range!);
  },
  tick(sim, e, a, st) {
    const until = st.n.until ?? 0;
    if (!until || st.n.sprung) return;
    if (sim.tick < until) {
      const r2 = a.params.range! ** 2;
      for (const o of sim.enemies) {
        if (o.dead || o.boss || o.flying || (o.x - e.x) ** 2 + (o.z - e.z) ** 2 > r2) continue;
        // A better cover from something else is left alone while it lasts.
        if (sim.tick + 2 <= o.wardUntil && o.wardMul < a.params.guard!) continue;
        o.wardMul = a.params.guard!;
        o.wardUntil = Math.max(o.wardUntil, sim.tick + 2);
      }
      return;
    }
    st.n.sprung = 1;
    if (sim.tick < e.frozenUntil || sim.tick < e.stunUntil) return;
    charge.fire!(sim, e, a, st);
    sim.emit('fx', 'pounce', e.id, a.params.tiles!, e.x, e.z);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const budapestAbilities: Record<string, AbilityImpl> = { runaway, statue, plinth };
