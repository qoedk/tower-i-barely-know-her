import type { TowerBehaviour } from '../sim';
import { sec, type Enemy } from '../types';
import { engaged, living, worthCasting } from './autocast';

const near: Enemy[] = [];

export const frost: TowerBehaviour = {
  update(sim, t) {
    const s = t.stats;
    const range = sim.towerRange(t);
    if (t.power === 'alwaysOn') {
      // Permafrost: the path in range is iced for good.
      const P = sim.powerParams(t);
      for (const e of sim.inRange(t.cx, t.cz, range, false, near)) {
        sim.holdSlow(e, 'permafrost', P.slow!);
        sim.dot(e, P.dps!, 'elemental', 'frost', t);
      }
    }
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0) return;
    if (t.water) {
      // The Fishing boat: a net over whoever the boat is aiming at and everyone standing close by.
      const target = sim.pickTarget(t, range, true);
      if (!target) { t.cd = 0; return; }
      const x = target.x, z = target.z;
      t.aim = Math.atan2(x - t.cx, z - t.cz);
      t.s.pulses = (t.s.pulses ?? 0) + 1;
      const iced = s.freezeEvery! > 0 && t.s.pulses % s.freezeEvery! === 0;
      for (const e of [...sim.inRange(x, z, s.net!, true, near)]) {
        // Rope, not cold: the slow and the hold are nobody's element, so no world shrugs them off.
        sim.applySlow(e, 'net', s.slow!, s.slowDuration!);
        if (!e.boss) sim.stun(e, s.hold!);
        if (s.chillVuln! > 0) {
          e.chillVuln = s.chillVuln!;
          e.chillUntil = sim.tick + sec(s.slowDuration!);
        }
        if (iced) sim.freeze(e, s.freeze!);
      }
      t.hasFired = true;
      t.cd += sec(s.interval!);
      // `v` 2 and 3 tell the view this was a net (3: an iced one) and where it came from.
      sim.emit('fire', 'frost', t.id, iced ? 3 : 2, x, z, s.net!, 0);
      return;
    }
    sim.inRange(t.cx, t.cz, range, true, near);
    if (!near.length) { t.cd = 0; return; }
    t.s.pulses = (t.s.pulses ?? 0) + 1;
    const freeze = s.freezeEvery! > 0 && t.s.pulses % s.freezeEvery! === 0;
    for (const e of [...near]) {
      sim.damage(e, s.damage!, 'elemental', 'frost', t);
      if (e.dead) continue;
      sim.applySlow(e, 'frost', s.slow!, s.slowDuration!, 'frost');
      if (s.chillVuln! > 0) {
        e.chillVuln = s.chillVuln!;
        e.chillUntil = sim.tick + sec(s.slowDuration!);
      }
      if (freeze) sim.freeze(e, s.freeze!);
    }
    t.hasFired = true;
    t.cd += sec(s.interval!);
    sim.emit('fire', 'frost', t.id, freeze ? 1 : 0, t.cx, t.cz, range);
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    for (const e of sim.enemies) {
      if (e.dead) continue;
      // The power states its own seconds, so they are not halved for having followed another freeze (§6.6): without
      // this the Obelisk's own Flash Freeze, six seconds apart, halved Absolute Zero on everybody standing near it.
      e.lastFreezeEnd = 0;
      sim.freeze(e, e.boss ? P.bossFreeze! : P.freeze!, 'frost', true);
    }
    sim.emit('fx', 'absoluteZero', t.id, P.freeze!, t.cx, t.cz);
    return true;
  },

  autoCast(sim, t) {
    // A freeze is only worth having where a tower can use it, and does nothing to a boss that is immune to Frost.
    return worthCasting(sim, living(sim, near, (e) => !e.boss?.immuneFrost && engaged(sim, e))) && frost.usePower!(sim, t, t.cx, t.cz);
  },
};
