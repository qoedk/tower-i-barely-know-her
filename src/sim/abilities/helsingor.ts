import { ROLE_ORDER } from '../../data/enemies';
import type { AbilityImpl, Sim } from '../sim';
import { sec, type Enemy, type Tower } from '../types';

/** True while the ghost is under the boards, between sinking and coming up again. For the view and the tests. */
export function underStage(sim: Sim, e: Enemy): boolean {
  return sim.tick < (e.c.under ?? 0);
}

/** True while Holger Danske sleeps on his feet. For the view and the tests. */
export function dozing(sim: Sim, e: Enemy): boolean {
  return sim.tick < (e.c.dozeUntil ?? 0);
}

/** True once Holger Danske is awake for good. */
export function awake(e: Enemy): boolean {
  return (e.c.awake ?? 0) > 0;
}

/**
 * Remember me: the ghost points at the `count` towers nearest it within `range` and asks them to remember it. For
 * `haunt` seconds each works at `rate` of its pace, thinking of nothing else. Nearest first, the earlier-built tower
 * on a tie; a tower already haunted is passed over for the next. Freeze or stun the ghost while it points
 * (`cancelable`) and nobody is asked. Kept apart from a tower's own `rateMul` (it is the tower's Dread), so neither
 * overwrites the other.
 * params: count, range, rate, haunt.
 */
const remember: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    const near: { t: Tower; d: number }[] = [];
    for (const t of sim.towers) {
      const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
      if (d <= r2 && sim.tick >= (t.dreadUntil ?? 0)) near.push({ t, d });
    }
    near.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
    const hit = near.slice(0, a.params.count!);
    for (const { t } of hit) {
      t.dread = a.params.rate!;
      t.dreadUntil = sim.tick + sec(a.params.haunt!);
      // A pale thread from the ghost's hand to the tower it haunts.
      sim.emit('fx', 'haunt', t.id, a.params.haunt!, e.x, e.z, t.cx, t.cz);
    }
    // v is how many towers it found; x2 how far it reached.
    sim.emit('fx', 'remember', e.id, hit.length, e.x, e.z, a.params.range!);
  },
};

/**
 * Here and everywhere: the ghost sinks through the boards where it stands. For `duration` seconds it is under the
 * stage, where nothing can hurt it and no shove or rewind finds it, and burning and bleeding are left on the boards;
 * then it comes up `tiles` further along the road, never closer to Her than `keep` tiles.
 * params: duration, tiles, keep.
 */
const hicEtUbique: AbilityImpl = {
  fire(sim, e, a, st) {
    const until = sim.tick + sec(a.params.duration!);
    e.haltUntil = Math.max(e.haltUntil, until);
    e.wardMul = 0;
    e.wardUntil = until;
    e.burnUntil = e.bleedUntil = 0;
    st.n.upAt = until;
    st.n.at = e.dist;
    e.c.under = until;
    // The figures read `c.scale`: under the boards there is nothing of it to see.
    e.c.scale = 0.04;
    sim.emit('fx', 'ghostSinks', e.id, a.params.duration!, e.x, e.z);
  },
  tick(sim, e, a, st) {
    const up = st.n.upAt ?? 0;
    if (up <= 0) return;
    if (sim.tick < up) {
      if (e.dist !== st.n.at) {
        e.dist = st.n.at!;
        sim.map.posAt(e.route, e.dist, e);
      }
      return;
    }
    st.n.upAt = 0;
    e.c.under = 0;
    e.c.scale = 1;
    const len = sim.map.routes[e.route]!.length, x = e.x, z = e.z;
    e.dist = Math.max(e.dist, Math.min(len - a.params.keep!, e.dist + a.params.tiles!));
    sim.map.posAt(e.route, e.dist, e);
    // (x, z) is where it went down, (x2, z2) where it comes up.
    sim.emit('fx', 'ghostRises', e.id, e.dist, x, z, e.x, e.z);
  },
};

/**
 * He nods off where he stands, as he has under the castle for six hundred years. For `sleep` seconds he does not
 * move, and while he sleeps he is stone: he takes `guard` of the harm. Once he is awake for good he never dozes again.
 * params: sleep, guard.
 */
const doze: AbilityImpl = {
  fire(sim, e, a) {
    if (awake(e)) return;
    const until = sim.tick + sec(a.params.sleep!);
    e.haltUntil = Math.max(e.haltUntil, until);
    e.wardMul = a.params.guard!;
    e.wardUntil = Math.max(e.wardUntil, until);
    e.c.dozeUntil = until;
    sim.emit('fx', 'doze', e.id, a.params.sleep!, e.x, e.z);
  },
};

/**
 * Denmark is in danger: he wakes for good. Every slow, freeze and stun on him falls away, a doze he was in is over,
 * he walks at `pace` times his own pace from now on, and `count` of his knights (role `role`, an index into the role
 * order) wake with him and walk on behind him, a step apart.
 * params: pace, role, count.
 */
const awaken: AbilityImpl = {
  fire(sim, e, a) {
    if (awake(e)) return;
    e.c.awake = 1;
    e.c.dozeUntil = 0;
    e.slows.length = 0;
    e.frozenUntil = Math.min(e.frozenUntil, sim.tick);
    e.stunUntil = Math.min(e.stunUntil, sim.tick);
    e.haltUntil = Math.min(e.haltUntil, sim.tick);
    // His stone is gone with his sleep, and he will not nod off again: the doze is taken off his list for good.
    e.wardUntil = Math.min(e.wardUntil, sim.tick);
    e.boss?.abilities.forEach((d, i) => {
      if (d.type !== 'doze') return;
      e.abilities[i]!.next = 1e9;
      e.abilities[i]!.windupUntil = -1;
    });
    e.baseSpeed *= a.params.pace!;
    const kind = ROLE_ORDER[a.params.role ?? 2]!;
    for (let i = 0; i < a.params.count!; i++) {
      const k = sim.spawnEnemy(kind, e.route, Math.max(0, e.dist - 0.8 * (i + 1)));
      sim.emit('fx', 'knight', k.id, i, k.x, k.z);
    }
    sim.emit('fx', 'awaken', e.id, a.params.count!, e.x, e.z);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const helsingorAbilities: Record<string, AbilityImpl> = { remember, hicEtUbique, doze, awaken };
