import type { AbilityImpl } from '../sim';
import { standsOnSand, theTide, tideIsHigh } from '../events/saintmichel';
import { sec, type Tower } from '../types';

/**
 * The Quickmire: the ground round it turns to quicksand for a while. Every tower inside works at a fraction of
 * its rate, and one that stands on the sands sinks to its waist and stops altogether for a few seconds.
 */
const quicksand: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      t.rateMul = a.params.rateMul!;
      t.rateMulUntil = Math.max(t.rateMulUntil, until);
      if (standsOnSand(sim, t)) sim.disableTower(t, a.params.sink!, 'stun');
      sim.emit('fx', 'mired', t.id, a.params.duration!, t.cx, t.cz);
    }
    // A harmless zone so the mire has a place and a lifetime the view can follow.
    sim.addZone('mire', null, e.x, e.z, r, a.params.duration!, 0, 0);
    sim.emit('fx', 'quicksand', e.id, a.params.duration!, e.x, e.z, r);
  },
};

/** The Tide Warden raises his lantern and the sea comes in out of turn. */
const springTide: AbilityImpl = {
  fire(sim) {
    theTide.trigger(sim);
  },
};

/** At high water he is in his element: where the road is flooded he strides instead of wading. */
const tideborne: AbilityImpl = {
  tick(sim, e, a) {
    if (!tideIsHigh(sim) || sim.map.tile(Math.round(e.x), Math.round(e.z))?.tide !== true) return;
    e.speedMul = a.params.speedMul!;
    e.speedUntil = Math.max(e.speedUntil, sim.tick + 2);
  },
};

/** He casts his anchor at the tower that has done the most harm, and it is held fast for a while. */
const anchorCast: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.range!;
    let pick: Tower | null = null;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r || sim.tick < t.disabledUntil) continue;
      if (!pick || t.dealt > pick.dealt) pick = t;
    }
    if (!pick) return;
    sim.disableTower(pick, a.params.stun!, 'stun');
    sim.emit('fx', 'anchorCast', pick.id, a.params.stun!, e.x, e.z, pick.cx, pick.cz);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const saintmichelAbilities: Record<string, AbilityImpl> = { quicksand, springTide, tideborne, anchorCast };
