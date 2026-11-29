import type { AbilityImpl } from '../sim';
import { seaFog } from '../events/faroe';
import { sec } from '../types';
import { charge } from './greece';

/**
 * The Nykur shakes out its mane and a bank of mist hangs where it stood. Every tower inside that does not stand on
 * high ground sees a fraction of its range until the mist thins; a tower on high ground looks over the top of it.
 * params: radius, duration, rangeMul.
 */
const mistMane: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    for (const t of sim.towers) {
      if (t.high || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      sim.emit('fx', 'misted', t.id, a.params.duration!, t.cx, t.cz);
    }
    // A harmless zone so the mist has a place and a lifetime the view can follow.
    sim.addZone('mist', null, e.x, e.z, r, a.params.duration!, 0, 0);
    sim.emit('fx', 'mistMane', e.id, a.params.duration!, e.x, e.z, r);
  },
};

/** Hurt, the Nykur bolts for the water: a gallop past every slow, which a freeze, stun or shove stops as it rears. */
const lakeBolt: AbilityImpl = {
  fire(sim, e, a, st) {
    charge.fire!(sim, e, a, st);
    sim.emit('fx', 'lakeBolt', e.id, a.params.tiles!, e.x, e.z);
  },
};

/**
 * The giant stamps and the cliff edge goes. Towers on high ground within reach are thrown down for a while; towers
 * on the flat only feel it in their feet.
 * params: radius, stun.
 */
const landslip: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!;
    for (const t of sim.towers) {
      if (!t.high || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      sim.disableTower(t, a.params.stun!, 'stun');
      sim.emit('fx', 'slipped', t.id, a.params.stun!, t.cx, t.cz);
    }
    sim.emit('fx', 'landslip', e.id, 0, e.x, e.z, r);
  },
};

/** The witch on his shoulder whistles, and the sea fog comes in out of turn. */
const witchFog: AbilityImpl = {
  fire(sim) {
    seaFog.trigger(sim);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const faroeAbilities: Record<string, AbilityImpl> = { mistMane, lakeBolt, landslip, witchFog };
