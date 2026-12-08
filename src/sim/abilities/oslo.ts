import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { charge } from './greece';

/** True while a Striker sits on the road with his legs crossed and his eyes shut. For the view and the tests. */
export function sitting(sim: Sim, e: Enemy): boolean {
  return e.abilities.some((st) => sim.tick < (st.n.zenUntil ?? 0));
}

/** A burst up the road past every slow, as Greece's charge, with a name of its own for the view and the ear. */
const breakaway: AbilityImpl = {
  fire(sim, e, a, st) {
    charge.fire!(sim, e, a, st);
    sim.emit('fx', 'breakaway', e.id, a.params.tiles!, e.x, e.z);
  },
};

/**
 * He puts his laces through the ball at the tower nearest him within `range`, and it is knocked flat for `stun`
 * seconds; the ball comes back off it to the next nearest, up to `count` towers in all. Nearest first, the
 * earlier-built tower on a tie; a tower already flat is not hit again.
 * params: count, range, stun.
 */
const volley: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    const near: { t: Tower; d: number }[] = [];
    for (const t of sim.towers) {
      const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
      if (d <= r2 && sim.tick >= t.disabledUntil) near.push({ t, d });
    }
    near.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
    let x = e.x, z = e.z;
    const hit = near.slice(0, a.params.count!);
    for (const { t } of hit) {
      sim.disableTower(t, a.params.stun!, 'stun');
      // The ball's flight: from (x, z) to the tower it hits.
      sim.emit('fx', 'ball', t.id, a.params.stun!, x, z, t.cx, t.cz);
      x = t.cx;
      z = t.cz;
    }
    // v is how many towers were hit.
    sim.emit('fx', 'volley', e.id, hit.length, e.x, e.z, a.params.range!);
  },
};

/**
 * Half his health gone, he sits down where he is, crosses his legs, shuts his eyes and is calm. For `sit` seconds he
 * does not move, `heal` of his full health comes back to him evenly over the sit, and he takes `vuln` times the harm.
 * What he mends is his own: a sit cut short by his death mends nothing more.
 * params: sit, heal, vuln.
 */
const zen: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.sit!);
    st.n.zenUntil = until;
    e.haltUntil = Math.max(e.haltUntil, until);
    // A breakaway in full flight is called off: he sits.
    e.speedUntil = Math.min(e.speedUntil, sim.tick);
    e.ignoreSlowUntil = Math.min(e.ignoreSlowUntil, sim.tick);
    e.vulnMul = a.params.vuln!;
    e.vulnUntil = Math.max(e.vulnUntil, until);
    sim.emit('fx', 'zen', e.id, a.params.sit!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    if (sim.tick >= (st.n.zenUntil ?? 0)) return;
    e.hp = Math.min(e.maxHp, e.hp + (e.maxHp * a.params.heal!) / sec(a.params.sit!));
  },
};

/**
 * It stops, puts its hands to its face and screams, and every tower within `range` puts its hands over its ears: each is
 * silenced for `silence` seconds, and a tap brings it round sooner, as it does any silenced tower. Freeze or stun it
 * while it draws breath and nothing is heard (the engine's `cancelable`).
 * params: range, silence.
 */
const scream: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    let n = 0;
    for (const t of sim.towers) {
      if ((t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r2) continue;
      sim.disableTower(t, a.params.silence!, 'silence');
      n++;
    }
    // v is how many towers heard it; x2 how far it carried.
    sim.emit('fx', 'scream', e.id, n, e.x, e.z, a.params.range!);
  },
};

/**
 * The two in hats who were on the bridge behind it walk on after it: `count` of role `role` (an index into the role
 * order) appear on the road a step behind it, a step apart.
 * params: role, count.
 */
const onlookers: AbilityImpl = {
  fire(sim, e, a) {
    const kind = ROLE_ORDER[a.params.role ?? 1]!;
    for (let i = 0; i < a.params.count!; i++) {
      const o = sim.spawnEnemy(kind, e.route, Math.max(0, e.dist - 0.8 * (i + 1)));
      sim.emit('fx', 'onlooker', o.id, i, o.x, o.z);
    }
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const osloAbilities: Record<string, AbilityImpl> = { breakaway, volley, zen, scream, onlookers };
