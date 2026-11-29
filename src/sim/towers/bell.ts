import { coinScale, ECONOMY } from '../../data/economy';
import type { Sim, TowerBehaviour } from '../sim';
import { sec, type Enemy, type Tower } from '../types';
import { engaged, living, worthCasting } from './autocast';

const near: Enemy[] = [];

const radius = (sim: Sim, t: Tower): number => sim.towerRange(t, t.stats.aura!);
const pay = (sim: Sim, t: Tower): number => (t.power === 'alwaysOn' ? sim.powerParams(t).coins! : t.stats.coins!);

export const bell: TowerBehaviour = {
  preUpdate(sim, t) {
    const s = t.stats;
    const harmony = t.power === 'alwaysOn' ? sim.powerParams(t) : null;
    const rate = harmony ? harmony.rate! : s.rate!;
    const damage = harmony ? harmony.damageBonus! : s.damageBonus!;
    const r = radius(sim, t), r2 = r * r;
    if (t.water) {
      // The Lantern raft: reach instead of the Bell's aura. It lights no bell of either kind, for the reason below,
      // and it has an input of its own so that a raft and a Bell Tower add up while two rafts do not.
      const lantern = harmony ? harmony.lantern! : s.lantern!;
      for (const o of sim.towers)
        if (o.def !== 'bell' && (o.cx - t.cx) ** 2 + (o.cz - t.cz) ** 2 <= r2) o.auraLantern = Math.max(o.auraLantern ?? 0, lantern);
      return;
    }
    for (const o of sim.towers) {
      // Bells do not ring for each other: it would make one aura's reach depend on the order they were built in.
      if (o.def === 'bell' || (o.cx - t.cx) ** 2 + (o.cz - t.cz) ** 2 > r2) continue;
      o.auraRate = Math.max(o.auraRate, rate);
      o.auraRange = Math.max(o.auraRange, s.rangeBonus!);
      o.auraDamage = Math.max(o.auraDamage, damage);
    }
  },

  update(sim, t) {
    const s = t.stats;
    if (!s.tollEvery) return;
    if (t.cd > 0) t.cd -= sim.towerRate(t);
    if (t.cd > 0 || sim.phase !== 'wave') return;
    // A toll that is due waits for someone to hear it rather than ringing over an empty road.
    const r = radius(sim, t);
    if (!sim.inRange(t.cx, t.cz, r, true, near).length) return;
    for (const e of near) sim.stun(e, s.tollStun!);
    for (const o of sim.towers)
      if (o.def !== 'bell' && (o.cx - t.cx) ** 2 + (o.cz - t.cz) ** 2 <= r * r) o.critNext = true;
    sim.noise(t.cx, t.cz, r, 'bell');
    t.hasFired = true;
    t.cd = sec(s.tollEvery);
    sim.emit('fire', 'bell', t.id, 0, t.cx, t.cz);
    sim.emit('fx', 'toll', t.id, 0, t.cx, t.cz, r);
  },

  usePower(sim, t) {
    const P = sim.powerParams(t, 'active');
    sim.g.grandPealUntil = sim.tick + sec(P.duration!);
    // Radius 0 reaches the whole map: every boss hears a Grand Peal.
    sim.noise(t.cx, t.cz, 0, 'bell');
    sim.emit('fx', 'grandPeal', t.id, P.duration!, t.cx, t.cz, radius(sim, t));
    return true;
  },

  autoCast(sim, t) {
    // A peal helps towers that are fighting: it waits until enough enemies are within some tower's reach.
    return worthCasting(sim, living(sim, near, (e) => engaged(sim, e))) && bell.usePower!(sim, t, t.cx, t.cz);
  },

  onWaveCleared(sim, t) {
    // Only the best-paying few bells pay; ties go to the older tower so the result does not depend on list order.
    const mine = pay(sim, t);
    let ahead = 0;
    for (const o of sim.towers) {
      if (o === t || o.def !== 'bell') continue;
      const theirs = pay(sim, o);
      if (theirs > mine || (theirs === mine && o.id < t.id)) ahead++;
    }
    // Takings keep pace with the world like the wave bonus does (decision 17).
    if (ahead < ECONOMY.bellMaxPaying) sim.addCoins(mine * coinScale('waveBonus', sim.worldIndex, sim.config.world), t.cx, t.cz);
  },
};
