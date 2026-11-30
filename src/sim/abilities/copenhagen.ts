import type { AbilityImpl, Sim } from '../sim';
import { sec, type Tower } from '../types';
import { charge } from './greece';

/**
 * How dark it is, for the view: true while a Night Watchman who has put the lamps out is still on the road. The
 * dark is his: it lifts the moment he falls, whatever the hour.
 */
export function lampsOut(sim: Sim): boolean {
  if (sim.tick >= (sim.g.darkUntil ?? 0)) return false;
  const by = sim.enemy(sim.g.darkBy ?? -1);
  return !!by && !by.dead;
}

/**
 * The Night Watchman calls the hour and puts the lamps out. Every tower on the island sees a fraction of its range
 * until they are lit again, and each call the dark lasts longer than the one before, up to `most` seconds. It is
 * renewed tick by tick while he lives, so a tower built in the dark is in the dark, and it ends with him.
 * params: duration (the first dark), longer (seconds added each call), most, rangeMul.
 */
const lightsOut: AbilityImpl = {
  fire(sim, e, a, st) {
    const calls = st.n.calls ?? 0;
    const seconds = Math.min(a.params.most!, a.params.duration! + a.params.longer! * calls);
    st.n.calls = calls + 1;
    st.n.until = sim.tick + sec(seconds);
    sim.g.darkUntil = st.n.until;
    sim.g.darkBy = e.id;
    // v is how long this dark lasts; x2 is which call it is, for the hour he sings.
    sim.emit('fx', 'lightsOut', e.id, seconds, e.x, e.z, calls + 1);
  },
  tick(sim, _e, a, st) {
    if (sim.tick >= (st.n.until ?? 0)) return;
    for (const t of sim.towers) {
      // A shorter sight from something else is left alone while it lasts.
      if (t.rangeMulUntil > sim.tick + 2 && t.rangeMul < a.params.rangeMul!) continue;
      t.rangeMul = a.params.rangeMul!;
      t.rangeMulUntil = Math.max(t.rangeMulUntil, sim.tick + 2);
    }
  },
};

/**
 * The dog takes the towers nearest him in his teeth and throws them in the air, as his kind did with the judges.
 * Each is out of the fight until it comes down. Nearest first; a tower already in the air is not thrown again.
 * params: count, range, stun.
 */
const toss: AbilityImpl = {
  fire(sim, e, a) {
    const r2 = a.params.range! ** 2;
    const near: { t: Tower; d: number }[] = [];
    for (const t of sim.towers) {
      const d = (t.cx - e.x) ** 2 + (t.cz - e.z) ** 2;
      if (d <= r2 && sim.tick >= t.disabledUntil) near.push({ t, d });
    }
    near.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
    const thrown = near.slice(0, a.params.count!);
    for (const { t } of thrown) {
      sim.disableTower(t, a.params.stun!, 'stun');
      sim.emit('fx', 'dogToss', t.id, a.params.stun!, t.cx, t.cz);
    }
    sim.emit('fx', 'toss', e.id, thrown.length, e.x, e.z, a.params.range!);
  },
};

/** Somebody has struck the tinderbox and he has been told to fetch: a bound up the road, past every slow. */
const fetch: AbilityImpl = {
  fire(sim, e, a, st) {
    charge.fire!(sim, e, a, st);
    sim.emit('fx', 'fetch', e.id, a.params.tiles!, e.x, e.z);
  },
};

/**
 * The witch's blue-checked apron lies on the road, and any of the three dogs set on it will sit still. The first
 * time he reaches it he sits for `sit` seconds and takes `vuln` times the harm while he does; after that he has
 * seen it. A shove or a rewind that carries him back over it does not seat him twice.
 * params: at (tiles along the road), sit, vuln.
 */
const apron: AbilityImpl = {
  tick(sim, e, a, st) {
    if (st.n.sat || e.dist < a.params.at!) return;
    st.n.sat = 1;
    // Set down on the road beyond it: the apron is behind him and he does not go back for it.
    if (e.dist > a.params.at! + 1) return;
    const until = sim.tick + sec(a.params.sit!);
    e.haltUntil = Math.max(e.haltUntil, until);
    // A fetch in full flight is called off: he sits.
    e.speedUntil = Math.min(e.speedUntil, sim.tick);
    e.ignoreSlowUntil = Math.min(e.ignoreSlowUntil, sim.tick);
    e.vulnMul = a.params.vuln!;
    e.vulnUntil = Math.max(e.vulnUntil, until);
    sim.emit('fx', 'apron', e.id, a.params.sit!, e.x, e.z);
  },
};

/** Boss abilities introduced by this world, keyed by AbilityDef.type. */
export const copenhagenAbilities: Record<string, AbilityImpl> = { lightsOut, toss, fetch, apron };
