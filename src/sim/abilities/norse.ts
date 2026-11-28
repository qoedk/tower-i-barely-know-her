import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

const near: Enemy[] = [];

/** The Draugr Jarl's Shield Wall: unarmoured enemies within `radius` (himself included) gain Armour for a while. */
const shieldWall: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    for (const o of sim.inRange(e.x, e.z, a.params.radius!, true, near)) o.armourUntil = Math.max(o.armourUntil, until);
    sim.emit('fx', 'shieldWall', e.id, a.params.duration!, e.x, e.z, a.params.radius!);
  },
};

/** True if this tower is a Sun Prism or has one within `r` tiles. */
function warmed(sim: Sim, t: Tower, r: number): boolean {
  if (t.def === 'sun') return true;
  for (const o of sim.towers)
    if (o.def === 'sun' && (o.cx - t.cx) ** 2 + (o.cz - t.cz) ** 2 <= r * r) return true;
  return false;
}

/**
 * Hrímkaldr's Blizzard: towers within `radius` freeze solid for `duration` seconds (a tap thaws one).
 * Sun Prisms cannot be frozen and keep towers within `thawRadius` of themselves thawed.
 */
const blizzard: AbilityImpl = {
  tick(sim, e, a) {
    // Winter itself does not feel the cold: frost slows and chill slide off him.
    if (e.boss?.immuneFrost) {
      for (let i = e.slows.length - 1; i >= 0; i--) {
        const src = e.slows[i]!.src;
        if (src === 'frost' || src === 'permafrost') e.slows.splice(i, 1);
      }
      e.chillUntil = 0;
    }
    for (const t of sim.towers)
      if (t.disabledKind === 'frozen' && sim.tick < t.disabledUntil && warmed(sim, t, a.params.thawRadius!)) {
        t.disabledUntil = 0;
        t.disabledKind = '';
        sim.emit('towerFreed', 'sun', t.id, 0, t.cx, t.cz);
      }
  },
  fire(sim, e, a) {
    const r = a.params.radius!;
    sim.emit('fx', 'blizzard', e.id, a.params.duration!, e.x, e.z, r);
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r || warmed(sim, t, a.params.thawRadius!)) continue;
      sim.disableTower(t, a.params.duration!, 'frozen');
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const norseAbilities: Record<string, AbilityImpl> = { shieldWall, blizzard };
