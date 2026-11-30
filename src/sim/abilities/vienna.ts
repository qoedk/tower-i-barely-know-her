import type { AbilityImpl, Sim } from '../sim';
import { BAR, dances, waltzStep } from '../events/vienna';
import { sec, type Enemy } from '../types';

/**
 * Whether a Dancing Master is conducting, for the view: how far into the bar his waltz stands, in beats from 0 to
 * 3, or -1 when none of them is. `x`, `z` and `earshot` say where his floor is.
 */
export function mastersWaltz(sim: Sim): { beat: number; x: number; z: number; earshot: number } {
  const by = sim.enemy(sim.g.masterBy ?? -1);
  if (!by || sim.tick >= (sim.g.masterUntil ?? 0)) return { beat: -1, x: 0, z: 0, earshot: 0 };
  return { beat: ((Math.max(0, sim.tick - (sim.g.masterFrom ?? 0)) % BAR) / BAR) * 3, x: by.x, z: by.z, earshot: sim.g.masterEarshot ?? 0 };
}

/**
 * "Alles Walzer!" The Dancing Master stops, lifts his stick and calls a waltz of his own: for `bars` bars whoever
 * can dance (`dances`) within `earshot` tiles of him dances exactly as the band's dancers do, two beats forward and one
 * back, and mends on every downbeat. He conducts and does not walk. It ends with him.
 * params: bars, earshot.
 */
const allesWalzer: AbilityImpl = {
  fire(sim, e, a, st) {
    // The first beat falls on the tick after the call, so that he conducts whole bars and no part of one.
    const from = sim.tick + 1, until = from + BAR * a.params.bars!;
    st.n.from = from;
    st.n.until = until;
    e.haltUntil = Math.max(e.haltUntil, until);
    sim.g.masterBy = e.id;
    sim.g.masterFrom = from;
    sim.g.masterUntil = until;
    sim.g.masterEarshot = a.params.earshot!;
    sim.emit('fx', 'allesWalzer', e.id, (BAR * a.params.bars!) / 60, e.x, e.z, a.params.earshot!);
  },
  tick(sim, e, a, st) {
    if (sim.tick >= (st.n.until ?? 0) || sim.tick < st.n.from!) return;
    const into = (sim.tick - st.n.from!) % BAR, r2 = a.params.earshot! ** 2;
    for (const o of sim.enemies) {
      if (o.dead || !dances(o) || (o.x - e.x) ** 2 + (o.z - e.z) ** 2 > r2) continue;
      waltzStep(sim, o, into);
    }
  },
};

/** The walker on foot furthest up the road within `reach` tiles ahead of him, on his own road; none if nobody is. */
function partner(sim: Sim, e: Enemy, reach: number): Enemy | undefined {
  let best: Enemy | undefined;
  for (const o of sim.enemies) {
    if (o.dead || o.boss || o.flying || o.route !== e.route || o.dist <= e.dist || o.dist > e.dist + reach) continue;
    if (!best || o.dist > best.dist || (o.dist === best.dist && o.id < best.id)) best = o;
  }
  return best;
}

/**
 * "Change partners!" He bows, and changes places with the walker furthest up the road within `reach` tiles of
 * him: he is where it was, and it is where he was. With nobody ahead of him he bows to nobody and stays.
 * params: reach.
 */
const changePartners: AbilityImpl = {
  fire(sim, e, a) {
    const p = partner(sim, e, a.params.reach!);
    if (!p) {
      sim.emit('fx', 'noPartner', e.id, 0, e.x, e.z);
      return;
    }
    const from = { x: e.x, z: e.z }, gain = p.dist - e.dist;
    [e.dist, p.dist] = [p.dist, e.dist];
    sim.map.posAt(e.route, e.dist, e);
    sim.map.posAt(p.route, p.dist, p);
    // (x, z) is where he stood, (x2, z2) where he stands now; v is how far up the road it took him.
    sim.emit('fx', 'changePartners', e.id, gain, from.x, from.z, e.x, e.z);
  },
};

/**
 * The Basilisk's gaze. Whatever looks at him turns to stone: every tower that has him within its reach as the
 * wind-up ends is out of the fight for `stone` seconds. A tower already out of the fight is not looking. A Sun
 * Prism is a mirror: it is not turned, and if one is among the towers looking he sees himself and stands as stone
 * for `mirror` seconds, taking `vuln` times the harm.
 * params: stone, mirror, vuln.
 */
const gaze: AbilityImpl = {
  fire(sim, e, a) {
    let turned = 0, mirrors = 0;
    for (const t of sim.towers) {
      if (sim.tick < t.disabledUntil) continue;
      const reach = sim.towerRange(t);
      if (reach <= 0 || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > reach * reach) continue;
      if (t.def === 'sun') {
        mirrors++;
        sim.emit('fx', 'gazeBack', t.id, a.params.mirror!, t.cx, t.cz, e.x, e.z);
        continue;
      }
      sim.disableTower(t, a.params.stone!, 'stun');
      sim.emit('fx', 'gazeStone', t.id, a.params.stone!, t.cx, t.cz);
      turned++;
    }
    if (mirrors) {
      const until = sim.tick + sec(a.params.mirror!);
      e.haltUntil = Math.max(e.haltUntil, until);
      e.vulnMul = a.params.vuln!;
      e.vulnUntil = Math.max(e.vulnUntil, until);
    }
    // v is how many towers were turned; x2 is how many mirrors showed him himself.
    sim.emit('fx', 'gaze', e.id, turned, e.x, e.z, mirrors);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const viennaAbilities: Record<string, AbilityImpl> = { allesWalzer, changePartners, gaze };
