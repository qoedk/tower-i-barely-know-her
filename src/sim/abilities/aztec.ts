import type { AbilityImpl } from '../sim';
import { sec, type Enemy } from '../types';

const near: Enemy[] = [];

/** The Eagle Captain's rallying cry: everyone within `radius` (himself included) moves faster for a while. */
const rally: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    for (const o of sim.inRange(e.x, e.z, a.params.radius!, true, near)) {
      o.speedMul = a.params.speedMul!;
      o.speedUntil = until;
    }
    sim.emit('fx', 'rally', e.id, a.params.duration!, e.x, e.z, a.params.radius!);
  },
};

/**
 * The Jaguar Colossus crouches (the wind-up, which control effects cancel), leaps `tiles` along its route
 * and roars on landing, which shakes every slow off the enemies within `roarRadius`.
 */
const leap: AbilityImpl = {
  fire(sim, e, a) {
    const fromX = e.x, fromZ = e.z;
    // Never leap past Her: the last step is always walked, so a leak is always seen coming.
    const end = sim.map.routes[e.route]!.length - 0.05;
    e.dist = Math.max(e.dist, Math.min(end, e.dist + a.params.tiles!));
    sim.map.posAt(e.route, e.dist, e);
    for (const o of sim.inRange(e.x, e.z, a.params.roarRadius!, true, near)) o.slows.length = 0;
    sim.emit('fx', 'leap', e.id, a.params.tiles!, fromX, fromZ, 0, 0);
    sim.emit('fx', 'roar', e.id, 0, e.x, e.z, a.params.roarRadius!);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const aztecAbilities: Record<string, AbilityImpl> = { rally, leap };
