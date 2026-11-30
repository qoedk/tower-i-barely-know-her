import type { AbilityImpl, Sim } from '../sim';
import { applySparks, breatheSparks, theFireRun } from '../events/barcelona';
import type { Tower } from '../types';

/** The nearest tower to a point within `r`, leaving out those in `skip`. The earlier-built tower wins a tie. */
function nearest(sim: Sim, x: number, z: number, r: number, skip: Tower[]): Tower | null {
  let pick: Tower | null = null, best = r * r;
  for (const t of sim.towers) {
    const d = (t.cx - x) ** 2 + (t.cz - z) ** 2;
    if (d > best || skip.includes(t) || (pick && d === best)) continue;
    pick = t;
    best = d;
  }
  return pick;
}

/**
 * Don Badall stops, tips his head back and yawns, and a yawn is catching. The tower nearest him within `radius`
 * nods off for `doze` seconds; from there the yawn jumps to the nearest tower within `reach` that has not caught
 * it yet, up to `jumps` times, and each doze is `fade` seconds shorter than the last. A dozing tower is silenced,
 * so a tap wakes it (the sim's TapTower). Towers that stand more than `reach` apart do not pass it on.
 */
const yawn: AbilityImpl = {
  fire(sim, e, a) {
    const caught: Tower[] = [];
    let x = e.x, z = e.z, r = a.params.radius!, seconds = a.params.doze!;
    for (let k = 0; k <= a.params.jumps! && seconds > 0; k++) {
      const t = nearest(sim, x, z, r, caught);
      if (!t) break;
      sim.disableTower(t, seconds, 'silence');
      // (x, z) is where the yawn came from, (x2, z2) the tower that caught it; `v` is how long it sleeps.
      sim.emit('fx', 'yawn', t.id, seconds, x, z, t.cx, t.cz);
      caught.push(t);
      x = t.cx;
      z = t.cz;
      r = a.params.reach!;
      seconds -= a.params.fade!;
    }
  },
};

/**
 * A parade giant is hollow, and somebody is carrying it. When Don Badall comes down, the porter underneath runs
 * for it: a Runner with `hp` of the giant's full health who is `speedMul` times as fast as a Runner should be.
 * He pays nothing, but he counts if he reaches Her.
 */
const porter: AbilityImpl = {
  onDeath(sim, e, a, st) {
    if (st.n.out) return false;
    st.n.out = 1;
    const p = sim.spawnEnemy('runner', e.route, e.dist);
    p.hp = p.maxHp = e.maxHp * a.params.hp!;
    p.baseSpeed *= a.params.speedMul!;
    p.bounty = 0;
    p.c.porter = 1;
    sim.emit('fx', 'porter', p.id, 0, e.x, e.z);
    return false;
  },
};

/**
 * At home the stage event keeps every spark burning. Away from home (the Training Ground has no festa) the boss
 * that breathed them keeps its own patches working for as long as it lives.
 */
function tend(sim: Sim): void {
  if (sim.world.stageEvent !== 'theFireRun') applySparks(sim);
}

const at = { x: 0, y: 0, z: 0 };

/**
 * Trencadís breathes a patch of sparks on to the road `ahead` tiles in front of him, `radius` across, and it burns
 * there for `duration` seconds: whoever walks through it is hidden from Physical shots and singed, as on the
 * Diagonal. He then walks into it himself.
 */
const sparkBreath: AbilityImpl = {
  tick: tend,
  fire(sim, e, a) {
    const len = sim.map.routes[e.route]!.length;
    sim.map.posAt(e.route, Math.min(len - 0.5, e.dist + a.params.ahead!), at);
    breatheSparks(sim, at.x, at.z, a.params.radius!, a.params.duration!);
    sim.emit('fx', 'sparkBreath', e.id, a.params.duration!, e.x, e.z, at.x, at.z);
  },
};

/**
 * He is fired clay with an ember for a heart: sparks do not singe him, they mend him, `mend10` of his full health
 * for every ten seconds he stands under them (the stage event reads `c.ember` and `c.mend`, a share a second).
 */
const emberHeart: AbilityImpl = {
  tick(sim, e, a) {
    e.c.ember = sim.tick + 2;
    e.c.mend = a.params.mend10! / 10;
  },
};

/** He roars and the drums answer: the fire-run comes down the Diagonal out of turn. */
const fireRun: AbilityImpl = {
  fire(sim) {
    theFireRun.trigger(sim);
  },
};

/**
 * Neither of them is ever set back. A giant's porter leans into every shove, and a beast of fired clay on wheels
 * is too heavy to move; `immuneKnockback` in the data sees to that. This sees to the rest: whatever would carry
 * him back down the road by other means, a rewind as much as a shove, finds that he has not moved, and he is put
 * back where he had got to. On a road that passes every good place twice he could otherwise be held for ever.
 */
const steadfast: AbilityImpl = {
  tick(sim, e, _a, st) {
    const far = st.n.far ?? 0;
    if (e.dist < far) {
      e.dist = far;
      sim.map.posAt(e.route, e.dist, e);
    } else st.n.far = e.dist;
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const barcelonaAbilities: Record<string, AbilityImpl> = { yawn, porter, sparkBreath, emberHeart, fireRun, steadfast };
