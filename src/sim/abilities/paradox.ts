import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * The Doorman's pocket door: he opens a door of his own and steps out of it some tiles further along the road.
 * The wind-up is the door opening; a freeze, stun or shove during it shuts the door (`cancelable`), and a rewind
 * afterwards takes him back through it, because his history is left as it was.
 * params: tiles (how far ahead), keep (never closer to Her than this many tiles).
 */
export const pocketDoor: AbilityImpl = {
  fire(sim, e, a) {
    const len = sim.map.routes[e.route]!.length;
    const to = Math.min(len - a.params.keep!, e.dist + a.params.tiles!);
    if (to <= e.dist) return;
    const fx = e.x, fz = e.z;
    e.dist = to;
    sim.map.posAt(e.route, e.dist, e);
    // (x, z) is where he went in, (x2, z2) where he comes out.
    sim.emit('fx', 'pocketDoor', e.id, to, fx, fz, e.x, e.z);
  },
};

/**
 * The Vanishing Point is in two places: at the threshold it becomes two, each keeping `share` of the health it
 * had left, the second `gap` tiles behind the first. Neither divides again, they share the one bounty, and only
 * the first goes on casting.
 * params: share, gap.
 */
export const twoPlaces: AbilityImpl = {
  fire(sim, e, a) {
    if (e.c.half) return;
    const hp = e.hp * a.params.share!;
    const twin = sim.spawnEnemy('boss', e.route, Math.max(0.5, e.dist - a.params.gap!));
    for (const body of [e, twin]) {
      body.hp = hp;
      body.bounty = e.bounty / (body === e ? 2 : 1);
      body.c.half = 1;
      // Each half is drawn a little smaller than the whole was.
      body.c.scale = 0.82;
    }
    twin.maxHp = e.maxHp;
    twin.bounty = e.bounty;
    // The second body arrives with every threshold spent and no timers of its own.
    twin.abilities.forEach((st, i) => {
      st.hpIdx = e.boss!.abilities[i]!.atHp?.length ?? 0;
      st.next = Infinity;
    });
    twin.haltUntil = sim.tick + sec(0.8);
    sim.emit('fx', 'twoPlaces', twin.id, 0, e.x, e.z, twin.x, twin.z);
  },
  tick(sim, e) {
    // Whichever half is left carries the boss bar.
    if (e.c.half && sim.bossId < 0) sim.bossId = e.id;
  },
};

/**
 * Up is down for a moment: every tower on HIGH ground sees only `rangeMul` of its range for `duration` seconds.
 * params: duration, rangeMul.
 */
export const upsideDown: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    let n = 0;
    for (const t of sim.towers) {
      if (!t.high) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      n++;
    }
    sim.g.upsideDownUntil = until;
    sim.emit('fx', 'upsideDown', e.id, a.params.duration!, e.x, e.z, 0, n);
  },
};

/** Boss abilities introduced by the Impossible Stair, keyed by AbilityDef.type. */
export const paradoxAbilities: Record<string, AbilityImpl> = { pocketDoor, twoPlaces, upsideDown };
