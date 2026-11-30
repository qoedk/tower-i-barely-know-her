import { BANKS } from '../../data/worlds/paris';
import type { AbilityImpl } from '../sim';
import { sec, type Enemy } from '../types';

/** How high the balloon rides at the top of its hop, above a straight line from where it left to where it lands. */
const HOP = 1.6;

/**
 * The Runaway Balloon throws out its ballast and goes up. For `flight` seconds it is in the air, where only
 * towers that reach the air can touch it, and it does not follow the road: it drifts straight to the place
 * `tiles` further along and comes down there. Nothing on the ground holds it while it is up. The wind-up is the
 * ballast going over the side; a freeze, stun or shove during it keeps the balloon down (`cancelable`), and a
 * rewind after it has landed takes it back, because its history is left as it was.
 * params: tiles (how far along the road it comes down), flight (seconds in the air), keep (never closer to Her
 * than this many tiles).
 */
const liftOff: AbilityImpl = {
  fire(sim, e, a, st) {
    const len = sim.map.routes[e.route]!.length;
    const to = Math.min(len - a.params.keep!, e.dist + a.params.tiles!);
    if (to <= e.dist + 1) return;
    const land = sim.map.posAt(e.route, to, { x: 0, y: 0, z: 0 });
    st.n.up = 1;
    st.n.from = sim.tick;
    st.n.until = sim.tick + sec(a.params.flight!);
    st.n.x0 = e.x; st.n.y0 = e.y; st.n.z0 = e.z;
    st.n.x1 = land.x; st.n.y1 = land.y; st.n.z1 = land.z;
    st.n.to = to;
    e.flying = true;
    // The view reads this to cast the balloon's shadow on the ground it is crossing.
    e.c.aloft = st.n.until;
    // (x, z) is where it left the road, (x2, z2) where it will come down.
    sim.emit('fx', 'liftOff', e.id, a.params.flight!, e.x, e.z, land.x, land.z);
  },
  tick(sim, e, _a, st) {
    if (!st.n.up) return;
    if (sim.tick >= st.n.until!) {
      st.n.up = 0;
      e.flying = false;
      e.c.aloft = 0;
      e.dist = st.n.to!;
      sim.map.posAt(e.route, e.dist, e);
      sim.emit('fx', 'touchDown', e.id, 0, e.x, e.z, 0.9);
      return;
    }
    // In the air it goes where the wind takes it, not where the road goes: it is held off the road, and placed
    // on the straight line between the two ends of the hop, eased, with a rise in the middle.
    e.haltUntil = Math.max(e.haltUntil, sim.tick + 2);
    const k = (sim.tick - st.n.from!) / (st.n.until! - st.n.from!), s = k * k * (3 - 2 * k);
    e.x = st.n.x0! + (st.n.x1! - st.n.x0!) * s;
    e.z = st.n.z0! + (st.n.z1! - st.n.z0!) * s;
    e.y = st.n.y0! + (st.n.y1! - st.n.y0!) * s + HOP * Math.sin(Math.PI * k);
  },
};

/** Which bank a row of the board is on: -1 the Left Bank, 1 the Right Bank, 0 the river and whatever is in it. */
export function bankOf(z: number): -1 | 0 | 1 {
  return z <= BANKS.left ? -1 : z >= BANKS.right ? 1 : 0;
}

/** The bank the Ghost stands on; 0 while he is on a bridge, with only the river under him. */
export function ghostBank(sim: { map: { onDeck(route: number, dist: number): boolean } }, e: Enemy): -1 | 0 | 1 {
  return sim.map.onDeck(e.route, e.dist) ? 0 : bankOf(Math.round(e.z));
}

/**
 * The Opera Ghost brings the curtain down on the bank he stands on: every tower on that bank within `radius`
 * stops for `stun` seconds. The other bank, the island and everything afloat carry on. From a bridge there is
 * nothing to hang a curtain from, and it comes down on nobody.
 * params: radius, stun.
 */
const curtain: AbilityImpl = {
  windup(sim, e) {
    // Said at the start of the wind-up, so the player knows which bank to look to: `v` is the bank.
    sim.emit('fx', 'curtainCall', e.id, ghostBank(sim, e), e.x, e.z);
  },
  fire(sim, e, a) {
    const bank = ghostBank(sim, e), r = a.params.radius!;
    let stopped = 0;
    if (bank !== 0)
      for (const t of sim.towers) {
        if (t.water || bankOf(t.z) !== bank || (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2 > r * r) continue;
        sim.disableTower(t, a.params.stun!, 'stun');
        sim.emit('fx', 'curtained', t.id, a.params.stun!, t.cx, t.cz);
        stopped++;
      }
    // `v` is how many towers it stopped; (x2, z2) carry the radius and the bank for the view.
    sim.emit('fx', bank === 0 ? 'curtainMissed' : 'curtain', e.id, stopped, e.x, e.z, r, bank);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const parisAbilities: Record<string, AbilityImpl> = { liftOff, curtain };
