import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy } from '../types';
import { charge } from './greece';

/** True while the Ice Bear lies flat in the snow. For the view and the tests. */
export function lyingFlat(sim: Sim, e: Enemy): boolean {
  return e.abilities.some((st) => sim.tick < (st.n.flatUntil ?? 0));
}

/** True once the Expedition's dogs have been let off the traces. For the view and the tests. */
export function unhitched(e: Enemy): boolean {
  return e.abilities.some((st) => (st.n.unhitched ?? 0) > 0);
}

/**
 * The dogs lean into the harness and the sledge runs: Greece's charge (a sprint of `tiles` past every slow,
 * cancelled by control during the wind-up) under a name of its own for the view, the ear and its card. Once the dogs
 * are off the traces there is nobody to pull, and the sledge does not run again.
 * params: speedMul, tiles.
 */
const mush: AbilityImpl = {
  fire(sim, e, a, st) {
    if (unhitched(e)) return;
    charge.fire!(sim, e, a, st);
    sim.emit('fx', 'mush', e.id, a.params.tiles!, e.x, e.z);
  },
};

/**
 * Half its load gone, the dogs are let off the traces and run on ahead: `count` of role `role` (an index into the role
 * order) appear on the road `ahead` tiles apart in front of it, and from then on the sledge goes at `slow` of its pace,
 * pushed by the driver alone.
 * params: role, count, ahead, slow.
 */
const unhitch: AbilityImpl = {
  fire(sim, e, a, st) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    const route = sim.map.routes[e.route]!;
    for (let i = 0; i < a.params.count!; i++) {
      const dog = sim.spawnEnemy(kind, e.route, Math.min(route.length - 0.5, e.dist + a.params.ahead! * (i + 1)));
      sim.emit('fx', 'unhitched', dog.id, i, dog.x, dog.z);
    }
    e.baseSpeed *= a.params.slow!;
    // A run already under way is over: nobody is pulling.
    e.speedUntil = Math.min(e.speedUntil, sim.tick);
    e.ignoreSlowUntil = Math.min(e.ignoreSlowUntil, sim.tick);
    st.n.unhitched = 1;
    sim.emit('fx', 'unhitch', e.id, a.params.count!, e.x, e.z);
  },
};

/**
 * It lies down flat in the snow, white on white, and creeps on: for `duration` seconds it takes `wardMul` of the harm
 * of everything that finds it, and goes at `creep` of its pace. Freeze or stun it while it settles and it stays on its
 * feet (the engine's `cancelable`).
 * params: duration, wardMul, creep.
 */
const whiteout: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.duration!);
    st.n.flatUntil = until;
    e.wardMul = a.params.wardMul!;
    e.wardUntil = Math.max(e.wardUntil, until);
    e.speedMul = a.params.creep!;
    e.speedUntil = Math.max(e.speedUntil, until);
    sim.emit('fx', 'whiteout', e.id, a.params.duration!, e.x, e.z);
  },
};

/**
 * The Arctic foxes that follow it about for its leftovers come trotting after it: `count` of role `role` (an index
 * into the role order) appear on the road a step behind it, a step apart.
 * params: role, count.
 */
const followers: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    for (let i = 0; i < a.params.count!; i++) {
      const fox = sim.spawnEnemy(kind, e.route, Math.max(0, e.dist - 0.7 * (i + 1)));
      sim.emit('fx', 'follower', fox.id, i, fox.x, fox.z);
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const tromsoAbilities: Record<string, AbilityImpl> = { mush, unhitch, whiteout, followers };
