import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/**
 * The Clockwork Columbine runs down. She stops to turn her own key (the wind-up, when a blow counts for more:
 * `halt` in the data holds her still for it), and with the spring tight again she dashes, and no slow holds her.
 */
const windUp: AbilityImpl = {
  windup(sim, e, a) {
    const until = sim.tick + sec(a.telegraph);
    e.vulnMul = a.params.vuln!;
    e.vulnUntil = Math.max(e.vulnUntil, until);
  },
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.dash!);
    e.speedMul = a.params.speedMul!;
    e.speedUntil = Math.max(e.speedUntil, until);
    e.ignoreSlowUntil = Math.max(e.ignoreSlowUntil, until);
    sim.emit('fx', 'windUp', e.id, a.params.dash!, e.x, e.z);
  },
};

/**
 * The Midnight Striker brings his hammer down on the quay and the canals heave: every tower afloat within
 * `radius` is tossed about and stops for `toss` seconds. Towers on dry stone do not feel it.
 */
const acquaAlta: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!;
    let tossed = 0;
    for (const t of sim.towers) {
      if (!t.water || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      sim.disableTower(t, a.params.toss!, 'tide');
      sim.emit('fx', 'tossed', t.id, a.params.toss!, t.cx, t.cz);
      tossed++;
    }
    sim.emit('fx', 'acquaAlta', e.id, tossed, e.x, e.z, r);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const veniceAbilities: Record<string, AbilityImpl> = { windUp, acquaAlta };
