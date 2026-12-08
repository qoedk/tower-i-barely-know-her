import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

/** True while Störtebeker is on his walk. For the view and the tests. */
export function walking(sim: Sim, e: Enemy): boolean {
  return e.abilities.some((st) => sim.tick < (st.n.walkUntil ?? 0));
}

/**
 * The Hummel swings the yoke off his shoulder and empties a bucket over the tower nearest him within `range`, then the
 * other bucket over the next: up to `count` towers, nearest first (the earlier-built on a tie). Each splutters and
 * works at `rate` of its pace for `seconds`; a tower already slower than that is left as it is. Freeze or stun him while
 * he swings and the water stays in the buckets (the engine's `cancelable`).
 * params: count, range, rate, seconds.
 */
const douse: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    const near: { t: Tower; d: number }[] = [];
    for (const t of sim.towers) {
      const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
      if (d <= r2) near.push({ t, d });
    }
    near.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
    const hit = near.slice(0, a.params.count!);
    const until = sim.tick + sec(a.params.seconds!);
    for (const { t } of hit) {
      if (!(sim.tick < t.rateMulUntil && t.rateMul <= a.params.rate!)) {
        t.rateMul = a.params.rate!;
        t.rateMulUntil = until;
      } else t.rateMulUntil = Math.max(t.rateMulUntil, until);
      // The water's flight: from him to the tower it lands on.
      sim.emit('fx', 'bucket', t.id, a.params.seconds!, e.x, e.z, t.cx, t.cz);
    }
    // v is how many towers were soaked; x2 how far he can throw.
    sim.emit('fx', 'douse', e.id, hit.length, e.x, e.z, a.params.range!);
  },
};

/**
 * Half his health gone, the children shout his name after him, and he shouts the old answer back and stomps off in a
 * huff: for `seconds` he goes at `speedMul` times his pace and no slow holds him. Once only.
 * params: speedMul, seconds.
 */
const morsMors: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.seconds!);
    e.speedMul = a.params.speedMul!;
    e.speedUntil = until;
    e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, until);
    sim.emit('fx', 'morsMors', e.id, a.params.seconds!, e.x, e.z);
  },
};

/**
 * Störtebeker stops, lifts the great tankard and empties it in one go, which is what his name means: `heal` of his full
 * health comes back to him. Freeze or stun him while he lifts it and it goes down the front of his coat instead.
 * params: heal.
 */
const downInOne: AbilityImpl = {
  fire(sim, e, a) {
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * a.params.heal!);
    // v is how much he mended.
    sim.emit('fx', 'downInOne', e.id, e.hp - before, e.x, e.z);
  },
};

/**
 * An equal share for every man aboard: he takes `share` of the coins in your purse, rounded down. It stays at home
 * (`NEEDS_HOME` in src/data/practice/bosses.ts): the Training Ground's purse is never short.
 * params: share.
 */
const plunder: AbilityImpl = {
  fire(sim, e, a) {
    const taken = Math.max(0, Math.floor(sim.coins * a.params.share!));
    sim.coins -= taken;
    // v is how many coins went.
    sim.emit('fx', 'plunder', e.id, taken, e.x, e.z);
  },
};

/**
 * The walk of the legend. For `seconds` he strides on at `speedMul` times his pace and no slow holds him, and every
 * one of his crew he comes within `reach` of on the way is spared: mended to full health, once each. Freezes and
 * stuns still stop him.
 * params: seconds, speedMul, reach.
 */
const lastWalk: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.seconds!);
    st.n.walkUntil = until;
    e.speedMul = a.params.speedMul!;
    e.speedUntil = until;
    e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, until);
    sim.emit('fx', 'lastWalk', e.id, a.params.seconds!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    if (sim.tick >= (st.n.walkUntil ?? 0)) return;
    const r2 = a.params.reach! ** 2;
    for (const o of sim.enemies) {
      if (o === e || o.dead || o.boss || o.c.spared) continue;
      if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 > r2) continue;
      o.c.spared = 1;
      o.hp = o.maxHp;
      sim.emit('fx', 'spared', o.id, 0, o.x, o.z);
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const hamburgAbilities: Record<string, AbilityImpl> = { douse, morsMors, downInOne, plunder, lastWalk };
