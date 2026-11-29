import type { AbilityImpl } from '../sim';
import { theWave } from '../events/kanagawa';
import { sec } from '../types';

/** The Ink Octopus: a cloud that shortens the range of every tower inside it for a while. */
const inkCloud: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!);
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      sim.emit('fx', 'inked', t.id, a.params.duration!, t.cx, t.cz);
    }
    // A harmless zone so the cloud has a place and a lifetime the view can follow.
    sim.addZone('ink', null, e.x, e.z, r, a.params.duration!, 0, 0);
    sim.emit('fx', 'inkCloud', e.id, a.params.duration!, e.x, e.z, r);
  },
};

/** Umibōzu slams the pier: nearby towers are stunned and nearby enemies hurry. */
const capsize: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, near = a.params.near!;
    for (const t of sim.towers) if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 <= r * r) sim.disableTower(t, a.params.stun!, 'stun');
    const until = sim.tick + sec(a.params.haste!);
    for (const o of sim.enemies) {
      if (o.dead || o === e || (o.x - e.x) ** 2 + (o.z - e.z) ** 2 > near * near) continue;
      o.speedMul = a.params.speedMul!;
      o.speedUntil = Math.max(o.speedUntil, until);
    }
    sim.emit('fx', 'capsize', e.id, a.params.stun!, e.x, e.z, r);
  },
};

/** Once the health threshold has fired, The Wave breaks on a timer for as long as the boss lives. */
const greatWave: AbilityImpl = {
  fire(sim, _e, _a, st) {
    st.n.on = 1;
    st.n.next = sim.tick;
  },
  tick(sim, _e, a, st) {
    if (!st.n.on || sim.tick < (st.n.next ?? 0)) return;
    st.n.next = sim.tick + sec(a.params.every!);
    theWave.trigger(sim);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const kanagawaAbilities: Record<string, AbilityImpl> = { inkCloud, capsize, greatWave };
