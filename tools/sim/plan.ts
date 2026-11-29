// Tower layouts for the browser tools, worked out headlessly so the page only has to replay them.
import { TOWER_LIST } from '../../src/data/towers';
import { stageWorld as world } from '../../src/data/practice';
import type { PowerChoice, TowerId, PlayId as WorldId } from '../../src/data/types';
import { Sim } from '../../src/sim/sim';
import { bestSpot, competentBot } from './bots';
import { BOT_PERIOD, makeConfig } from './runner';

export interface Planned { def: TowerId; x: number; z: number; tier: number; power: PowerChoice | null }

/** The build the Competent bot has standing when wave `untilWave` (1-based) is about to start, with every tower available. */
export function planBuild(worldId: WorldId, untilWave: number, seed = 1): Planned[] {
  const config = { ...makeConfig(worldId, 'easy', seed, {}, TOWER_LIST.map((t) => t.id)), autoStart: false };
  const sim = new Sim(config, { world: world(worldId), recordEvents: false });
  const bot = competentBot(seed);
  for (let guard = 0; guard < 40 * 3600 && sim.phase !== 'victory' && sim.phase !== 'defeat'; guard++) {
    if (sim.phase === 'between' && sim.waveIndex >= untilWave - 1) break;
    if (guard % BOT_PERIOD === 0 || sim.phase === 'prepare' || sim.phase === 'between') bot(sim);
    sim.step();
  }
  return sim.towers.map((t) => ({ def: t.def, x: t.x, z: t.z, tier: t.tier, power: t.power }));
}

/** `count` fully upgraded towers of every type in turn on the best free spots: the stress scene of §22.7. */
export function planHeavy(worldId: WorldId, count: number): Planned[] {
  const ids = TOWER_LIST.map((t) => t.id);
  const sim = new Sim({ ...makeConfig(worldId, 'superEasy', 1, {}, ids), autoStart: false }, { world: world(worldId), recordEvents: false, devEnabled: true });
  sim.coins = 1e9;
  const out: Planned[] = [];
  for (let i = 0, misses = 0; out.length < count && misses < ids.length; i++) {
    const def = ids[i % ids.length]!;
    const s = bestSpot(sim, def);
    if (!s || !sim.apply({ type: 'PlaceTower', tower: def, x: s.x, z: s.z })) { misses++; continue; }
    misses = 0;
    out.push({ def, x: s.x, z: s.z, tier: 4, power: out.length % 2 ? 'active' : 'alwaysOn' });
  }
  return out;
}
