import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl } from '../sim';
import type { Tower } from '../types';

/** The towers a riddle would bind right now: the `count` that have dealt the most damage, oldest first on a tie. */
function topDealers(towers: Tower[], count: number): Tower[] {
  return [...towers].sort((a, b) => b.dealt - a.dealt || a.id - b.id).slice(0, count);
}

/**
 * The Vizier's wrappings unwind and a swarm spills out round him. params: role (index), count, and spread,
 * the gap in tiles between one spilled enemy and the next. They land from just ahead of him to well behind,
 * so the swarm arrives as a stream rather than a single clump.
 */
const unravel: AbilityImpl = {
  windup(sim, e, a) {
    sim.emit('fx', 'unravel', e.id, a.telegraph, e.x, e.z, 1.4, 0);
  },
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 0]!;
    const count = a.params.count ?? 6, spread = a.params.spread ?? 0.35;
    const length = sim.map.routes[e.route]!.length;
    for (let i = 0; i < count; i++) {
      const dist = Math.max(0, Math.min(length - 0.5, e.dist + spread - i * spread));
      sim.spawnEnemy(kind, e.route, dist);
    }
  },
};

/**
 * The Sphinx's riddle: the towers that have dealt the most damage are Silenced. The targets are chosen
 * when the wind-up starts and marked on the ground, so the player can see who is about to be bound; a
 * tower sold in the meantime simply escapes. Tapping a silenced tower frees it (the sim's TapTower).
 * params: count, duration (seconds).
 */
const riddle: AbilityImpl = {
  windup(sim, e, a, st) {
    const picks = topDealers(sim.towers, a.params.count ?? 3);
    st.n.picks = picks.length;
    picks.forEach((t, i) => {
      st.n[`t${i}`] = t.id;
      sim.emit('fx', 'riddleMark', t.id, a.telegraph, t.cx, t.cz, 0.7, 0);
    });
    sim.emit('fx', 'riddle', e.id, a.telegraph, e.x, e.z, 2, 0);
  },
  fire(sim, _e, a, st) {
    for (let i = 0; i < (st.n.picks ?? 0); i++) {
      const t = sim.tower(st.n[`t${i}`]!);
      if (t) sim.disableTower(t, a.params.duration ?? 4, 'silence');
    }
    st.n.picks = 0;
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const egyptAbilities: Record<string, AbilityImpl> = { unravel, riddle };
