import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

/** True while the Flying Dutchman is thin as the fog it sails in. For the view and the tests. */
export function faded(sim: Sim, e: Enemy): boolean {
  return sim.tick < (e.c.fadeUntil ?? 0);
}

/** True while a sunk Dutchman is down in the fog, before it comes back. For the view and the tests. */
export function sunk(sim: Sim, e: Enemy): boolean {
  return sim.tick < (e.c.sunkUntil ?? 0);
}

/** Slow a tower's work to `rate` of its pace until `until`, keeping whichever slowing is the stronger. */
function drench(sim: Sim, t: Tower, rate: number, until: number): void {
  const on = sim.tick < (t.dreadUntil ?? 0);
  if (on && (t.dread ?? 1) < rate) {
    t.dreadUntil = Math.max(t.dreadUntil ?? 0, until);
    return;
  }
  t.dread = rate;
  t.dreadUntil = on ? Math.max(t.dreadUntil ?? 0, until) : until;
}

/**
 * The Dutchman goes as thin as the fog it sails in: for `duration` seconds only `taken` of any harm reaches it. Freeze
 * or stun it while it fades and it stays solid (the engine's `cancelable`).
 * params: duration, taken.
 */
const fade: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    e.c.fadeUntil = until;
    e.wardMul = Math.min(sim.tick < e.wardUntil ? e.wardMul : 1, a.params.taken!);
    e.wardUntil = Math.max(e.wardUntil, until);
    sim.emit('fx', 'fade', e.id, a.params.duration!, e.x, e.z);
  },
};

/**
 * Doomed never to make port. The first time it is sunk it goes down into the fog for `delay` seconds, where no blow does
 * more than the least any blow does, and sails on from `back` tiles further down the road with `hp` of its health. Not if it was Frozen when it
 * went down: a ship held fast in ice does not slip away.
 * params: hp, delay, back.
 */
const neverPort: AbilityImpl = {
  onDeath(sim, e, a, st) {
    if (st.n.used) return false;
    st.n.used = 1;
    if (sim.isFrozen(e)) {
      sim.emit('fx', 'neverPortDenied', e.id, 0, e.x, e.z, 1.2);
      return false;
    }
    const until = sim.tick + sec(a.params.delay!);
    const fromX = e.x, fromZ = e.z;
    e.hp = e.maxHp * a.params.hp!;
    e.dist = Math.max(0, e.dist - a.params.back!);
    sim.map.posAt(e.route, e.dist, e);
    e.haltUntil = Math.max(e.haltUntil, until);
    // Down in the fog nothing does more than the engine's least (1) until it comes back.
    e.wardMul = 0;
    e.wardUntil = until;
    e.c.sunkUntil = until;
    e.burnUntil = e.bleedUntil = 0;
    // Held as this ability's wind-up, so the view keeps it hidden and the sim announces its return.
    st.windupUntil = until;
    sim.emit('fx', 'neverPort', e.id, a.params.delay!, fromX, fromZ, e.x, e.z);
    sim.emit('bossTelegraph', 'neverPort', e.id, a.params.delay!, e.x, e.z);
    return true;
  },
};

/**
 * Adamastor lifts his arms and a squall breaks over every tower within `range`: each works at `rate` of its pace for
 * `duration` seconds. A tap does not dry it. Freeze or stun him while he lifts his arms and the squall does not break.
 * params: range, rate, duration.
 */
const squall: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2,
      until = sim.tick + sec(a.params.duration!);
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      drench(sim, t, a.params.rate!, until);
      n++;
    }
    // v is how many towers were caught; x2 how far it reached.
    sim.emit('fx', 'squall', e.id, n, e.x, e.z, a.params.range!);
  },
};

/**
 * He tears a rock off the mountain and throws it at the costliest tower within `range` (the earlier-built on a tie),
 * which is knocked out for `stun` seconds. A tower already out is passed over.
 * params: range, stun.
 */
const boulder: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    let best: Tower | null = null;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2 || sim.tick < t.disabledUntil) continue;
      if (!best || t.spent > best.spent) best = t;
    }
    if (!best) {
      sim.emit('fx', 'boulder', e.id, 0, e.x, e.z);
      return;
    }
    sim.disableTower(best, a.params.stun!, 'stun');
    // The rock's flight: from him to the tower it hits.
    sim.emit('fx', 'boulder', best.id, a.params.stun!, e.x, e.z, best.cx, best.cz);
  },
};

/**
 * Half his health gone, the storm stays with him: from then on every tower within `radius` of him works at `rate` of
 * its pace, held from tick to tick, so it lifts the moment he has gone by.
 * params: radius, rate.
 */
const capeOfStorms: AbilityImpl = {
  fire(sim, e, a, st) {
    st.n.on = 1;
    e.c.storm = 1;
    sim.emit('fx', 'capeOfStorms', e.id, 0, e.x, e.z, a.params.radius!);
  },
  tick(sim, e, a, st) {
    if (!st.n.on) return;
    const r2 = a.params.radius! ** 2;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      drench(sim, t, a.params.rate!, sim.tick + 2);
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const capetownAbilities: Record<string, AbilityImpl> = { fade, neverPort, squall, boulder, capeOfStorms };
