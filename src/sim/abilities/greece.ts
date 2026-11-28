import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl } from '../sim';
import { sec } from '../types';

/** Sprint a set number of tiles, ignoring slows. Cancelled by control during the wind-up (params.cancelable). */
export const charge: AbilityImpl = {
  fire(sim, e, a) {
    const speed = e.baseSpeed * a.params.speedMul!;
    const until = sim.tick + Math.ceil((a.params.tiles! / speed) * 60);
    e.speedMul = a.params.speedMul!;
    e.speedUntil = until;
    e.ignoreSlowUntil = until;
  },
};

/** Kneel for a while and take extra damage. */
export const vent: AbilityImpl = {
  fire(sim, e, a) {
    const until = sim.tick + sec(a.params.duration!);
    e.haltUntil = Math.max(e.haltUntil, until);
    e.vulnMul = a.params.vuln!;
    e.vulnUntil = until;
  },
};

/** A one-way phase change at a health threshold: optionally shed Armour, then move faster. */
export const enrage: AbilityImpl = {
  fire(_sim, e, a) {
    if (a.params.shedArmour) e.defence = 'none';
    e.baseSpeed *= a.params.speedMul ?? 1;
  },
};

/** Reinforcements from the entrance on a timer while the boss lives. params: role (index), count. */
export const escort: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    const name = sim.map.routes[e.route]!.name;
    const route = sim.map.routeIndex(name, kind === 'flyer');
    for (let i = 0; i < a.params.count!; i++) sim.enqueue(kind, route, i * 0.6);
  },
};

/** Allies appear beside the boss at a health threshold. params: role (index), count. */
export const summon: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    for (let i = 0; i < a.params.count!; i++) sim.spawnEnemy(kind, e.route, Math.max(0, e.dist - 0.7 * (i + 1)));
  },
};
