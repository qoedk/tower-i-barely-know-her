import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

/**
 * The Telchine hammers bronze onto whoever stands in reach. Everybody without a title within `radius` of it, on
 * foot or on the wing, takes only `mul` of the harm done to them for `duration` seconds. A harder temper already
 * on them is kept. A freeze, stun or shove during the wind-up puts the hammer down (`cancelable`).
 * params: radius, mul, duration.
 */
export const temper: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!), mul = a.params.mul!;
    const near: Enemy[] = [];
    sim.inRange(e.x, e.z, a.params.radius!, true, near);
    let n = 0;
    for (const o of near) {
      if (o.dead || o.boss) continue;
      o.wardMul = sim.tick < o.wardUntil ? Math.min(o.wardMul, mul) : mul;
      o.wardUntil = Math.max(o.wardUntil, until);
      sim.emit('fx', 'tempered', o.id, a.params.duration!, o.x, o.z);
      n++;
    }
    // `v` is how many it plated, `x2` the reach of the hammer.
    sim.emit('fx', 'temper', e.id, n, e.x, e.z, a.params.radius!);
  },
};

/**
 * The Helepolis opens its shutters and its engines let fly: the `count` towers nearest to it within `range` are
 * knocked out for `seconds`. Nearest first, the older tower where two are as near. A freeze or stun during the
 * wind-up bangs the shutters shut (`cancelable`).
 * params: range, count, seconds.
 */
export const shutters: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.range!;
    const near: { t: Tower; d: number }[] = [];
    for (const t of sim.towers) {
      const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
      if (d <= r * r) near.push({ t, d });
    }
    near.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
    const hit = near.slice(0, a.params.count!);
    for (const { t } of hit) {
      sim.disableTower(t, a.params.seconds!, 'stun');
      // (x, z) is the engine, (x2, z2) the tower its stone lands on.
      sim.emit('fx', 'shutterShot', e.id, a.params.seconds!, e.x, e.z, t.cx, t.cz);
    }
    sim.emit('fx', 'shutters', e.id, hit.length, e.x, e.z, r);
  },
};

/**
 * The drawbridge comes down and a company walks out in front of the Helepolis, each most of a tile ahead of the
 * last, never closer to Her than `keep` tiles (those who would be are let out at the engine's own wheels).
 * params: role (index into the five roles), count, ahead, keep.
 */
export const sallyPort: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 1]!;
    const len = sim.map.routes[e.route]!.length, most = Math.max(e.dist, len - a.params.keep!);
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.min(most, e.dist + a.params.ahead! * (i + 1)));
      // They come down the bridge one at a time.
      o.haltUntil = sim.tick + sec(0.3 * i);
    }
    sim.emit('fx', 'sallyPort', e.id, a.params.count!, e.x, e.z);
  },
};

/**
 * The Helepolis is stripped for scrap: its iron plates come off for good. It has no Armour from here on, and with
 * that much less to carry it rolls `speedMul` times as fast. `c.stripped` tells the view the plates are gone.
 * params: speedMul.
 */
export const stripped: AbilityImpl = {
  fire(sim, e, a) {
    e.defence = 'none';
    e.baseSpeed *= a.params.speedMul ?? 1;
    e.c.stripped = 1;
    sim.emit('fx', 'stripped', e.id, a.params.speedMul ?? 1, e.x, e.z);
  },
};

/** Boss abilities introduced by the Colossus of Rhodes, keyed by AbilityDef.type. */
export const rhodesAbilities: Record<string, AbilityImpl> = { temper, shutters, sallyPort, stripped };
