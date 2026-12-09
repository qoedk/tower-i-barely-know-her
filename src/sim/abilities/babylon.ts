import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

/** The tower within `range` of the boss that is nearest to it (`far` false) or furthest from it (`far` true); ties go to the older tower. */
function towerInReach(sim: Sim, e: Enemy, range: number, far: boolean): Tower | null {
  const r2 = range * range;
  let pick: Tower | null = null, best = far ? -1 : Infinity;
  for (const t of sim.towers) {
    const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
    if (d > r2 || (far ? d <= best : d >= best)) continue;
    pick = t;
    best = d;
  }
  return pick;
}

/**
 * The Gate Bull lowers his horns and tosses whatever stands closest: the nearest tower within `range` tiles lands
 * askew and does nothing for `stun` seconds. With nothing in reach he tosses the air. A freeze, a stun or a shove
 * while his head is going down stops it (`cancelable`).
 * params: range, stun.
 */
export const hornToss: AbilityImpl = {
  fire(sim, e, a) {
    const t = towerInReach(sim, e, a.params.range!, false);
    if (!t) {
      sim.emit('fx', 'hornMiss', e.id, 0, e.x, e.z);
      return;
    }
    sim.disableTower(t, a.params.stun!, 'stun');
    // (x, z) is the bull, (x2, z2) the tower he tossed.
    sim.emit('fx', 'hornToss', t.id, a.params.stun!, e.x, e.z, t.cx, t.cz);
  },
};

/**
 * The Dragon of the Gate has a snake's neck, and uses it on whatever thought it was standing well back. As the
 * neck draws back it picks the furthest tower within `range` tiles (the view marks it for the whole wind-up); when
 * it strikes, that tower is bitten and works at `rate` of its pace for `duration` seconds. A tower sold in the
 * meantime, or left out of reach because the dragon was pushed back up the road, is missed.
 * params: range, rate, duration.
 */
export const longNeck: AbilityImpl = {
  windup(sim, e, a, st) {
    const t = towerInReach(sim, e, a.params.range!, true);
    st.n.target = t ? t.id : -1;
    if (t) sim.emit('fx', 'neckAim', t.id, a.telegraph, e.x, e.z, t.cx, t.cz);
  },
  fire(sim, e, a, st) {
    const t = (st.n.target ?? -1) >= 0 ? sim.tower(st.n.target!) : undefined;
    st.n.target = -1;
    if (!t || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > a.params.range! ** 2) {
      sim.emit('fx', 'neckMiss', e.id, 0, e.x, e.z);
      return;
    }
    const until = sim.tick + sec(a.params.duration!);
    // A slower hold from something else is left alone while it lasts.
    if (!(sim.tick < (t.dreadUntil ?? 0) && (t.dread ?? 1) < a.params.rate!)) t.dread = a.params.rate!;
    t.dreadUntil = Math.max(t.dreadUntil ?? 0, until);
    // (x, z) is the dragon, (x2, z2) the tower it bit.
    sim.emit('fx', 'neckBite', t.id, a.params.duration!, e.x, e.z, t.cx, t.cz);
  },
};

/**
 * The next animals in the row step down from the wall behind the dragon, each most of a tile after the last, and
 * stand a moment to shake the mortar off before they walk.
 * params: role (index into the five roles), count.
 */
export const stepDown: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 2]!;
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0.2, e.dist - 0.8 * (i + 1)));
      o.haltUntil = sim.tick + sec(0.6 + i * 0.15);
      sim.emit('fx', 'steppedDown', o.id, 0, o.x, o.z);
    }
    sim.emit('fx', 'stepDown', e.id, a.params.count!, e.x, e.z);
  },
};

/** Boss abilities introduced by the Hanging Gardens of Babylon, keyed by AbilityDef.type. */
export const babylonAbilities: Record<string, AbilityImpl> = { hornToss, longNeck, stepDown };
