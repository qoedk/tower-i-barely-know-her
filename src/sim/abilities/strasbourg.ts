import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy } from '../types';

/** True while Hans Trapp stands in the road with his arms out like a scarecrow. For the view and the tests. */
export function standing(sim: Sim, e: Enemy): boolean {
  return e.abilities.some((st) => sim.tick < (st.n.standUntil ?? 0));
}

/**
 * The Wels thrashes its tail on the bottom and the water about it goes brown with silt: every tower whose middle is
 * within `radius` sees `rangeMul` of its range for `duration` seconds. Something that already shortens a tower's
 * sight further is left as it is.
 * params: radius, duration, rangeMul.
 */
const silt: AbilityImpl = {
  fire(sim, e, a) {
    const r = a.params.radius!, until = sim.tick + sec(a.params.duration!), mul = a.params.rangeMul!;
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
      if (!(sim.tick < t.rangeMulUntil && t.rangeMul < mul)) t.rangeMul = mul;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, until);
      sim.emit('fx', 'silted', t.id, a.params.duration!, t.cx, t.cz);
      n++;
    }
    // A harmless zone so the cloud has a place and a lifetime the view can follow.
    sim.addZone('silt', null, e.x, e.z, r, a.params.duration!, 0, 0);
    // v is how many towers it clouded; x2 how far the silt spread.
    sim.emit('fx', 'silt', e.id, n, e.x, e.z, r);
  },
};

/**
 * Hurt, the Wels slides under and surfaces `tiles` further along the road (never past the last step before Her, so a
 * leak is always seen coming), and its splash puts out every tower within `splash` of where it comes up for `douse`
 * seconds, as a flood does: a tap does not dry it.
 * params: tiles, splash, douse.
 */
const dive: AbilityImpl = {
  fire(sim, e, a) {
    const fromX = e.x, fromZ = e.z;
    const end = sim.map.routes[e.route]!.length - 0.05;
    e.dist = Math.max(e.dist, Math.min(end, e.dist + a.params.tiles!));
    sim.map.posAt(e.route, e.dist, e);
    const r2 = a.params.splash! ** 2;
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      sim.disableTower(t, a.params.douse!, 'tide');
      n++;
    }
    // The dive: from where it went under (x, z) to where it surfaced (x2, z2); v is how many towers were doused.
    sim.emit('fx', 'dive', e.id, n, fromX, fromZ, e.x, e.z);
  },
};

/**
 * Hans Trapp stops in the road, holds his arms out and stands like a scarecrow in a field for `stand` seconds. Every
 * tower within `range` loses its nerve and works at `rateMul` of its rate for `fright` seconds; and while he stands,
 * stuffed with straw as he is, he takes only `taken` of the harm. Freeze or stun him while he spreads his arms and
 * nobody is frightened (the engine's `cancelable`).
 * params: stand, range, rateMul, fright, taken.
 */
const scarecrow: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.stand!);
    st.n.standUntil = until;
    e.haltUntil = Math.max(e.haltUntil, until);
    e.wardMul = a.params.taken!;
    e.wardUntil = Math.max(e.wardUntil, until);
    const r2 = a.params.range! ** 2, fright = sim.tick + sec(a.params.fright!);
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      t.rateMul = a.params.rateMul!;
      t.rateMulUntil = Math.max(t.rateMulUntil, fright);
      sim.emit('fx', 'frightened', t.id, a.params.fright!, t.cx, t.cz);
      n++;
    }
    // v is how many towers took fright; x2 how far his shadow reached.
    sim.emit('fx', 'scarecrow', e.id, n, e.x, e.z, a.params.range!);
  },
};

/**
 * He opens his sack and men of straw climb out: `count` of role `role` (an index into the role order) on the road a
 * step behind him, a step apart.
 * params: role, count.
 */
const strawMen: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 1]!;
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0, e.dist - 0.8 * (i + 1)));
      sim.emit('fx', 'strawMan', o.id, i, o.x, o.z);
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const strasbourgAbilities: Record<string, AbilityImpl> = { silt, dive, scarecrow, strawMen };
