// npx tsx tools/qa/cranes.ts: what the owner's Paper Wards rule (decision 34) does to a defence with several lofts.
//
// The Competent bot plays Medium with three Crane Lofts with Paper Wards handed to it before wave 1, once under
// the old sums (every loft its own two cranes: 60 a second each, which `cranesEach: 2` reproduces exactly) and once
// under the new rule (two cranes for the first loft, one for each further loft).
import { TOWERS } from '../../src/data/towers';
import type { PlayId } from '../../src/data/types';
import type { Sim } from '../../src/sim/sim';
import { makeBot } from '../sim/bots';
import { makeConfig, runStage, type Bot } from '../sim/runner';

const LOFTS = 3;

function withLofts(bot: Bot): Bot {
  let given = false;
  return (sim: Sim) => {
    if (!given) {
      given = true;
      const purse = sim.coins;
      sim.coins = 1e6;
      // Far corners first: the great cranes work beside Her wherever their loft stands.
      const tiles = sim.map.tiles.filter((tl) => sim.canPlace('crane', tl.x, tl.z)).slice(0, LOFTS);
      for (const tl of tiles) {
        if (!sim.apply({ type: 'PlaceTower', tower: 'crane', x: tl.x, z: tl.z })) continue;
        const t = sim.towers[sim.towers.length - 1]!;
        for (let i = 0; i < 4; i++) sim.apply({ type: 'Upgrade', id: t.id });
        sim.apply({ type: 'ChoosePower', id: t.id, choice: 'alwaysOn' });
      }
      sim.coins = purse;
    }
    bot(sim);
  };
}

const P = TOWERS.crane.powers.alwaysOn.params;
const each = P.cranesEach!;
for (const world of ['japan', 'kanagawa'] as PlayId[]) {
  for (const [name, per] of [['old sums (60 a loft)', P.cranesFirst!], ['new rule', each]] as const) {
    P.cranesEach = per;
    let wins = 0, lives = 0, wave = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const cfg = makeConfig(world, 'medium', seed);
      if (!cfg.towers.includes('crane')) cfg.towers.push('crane');
      const r = runStage(cfg, withLofts(makeBot('competent', seed)));
      if (r.won) wins++;
      lives += r.lives;
      wave += r.wave;
    }
    console.log(`${world} medium, competent + ${LOFTS} Paper Wards lofts, ${name}: ${wins}/10 wins, mean lives ${(lives / 10).toFixed(1)}, mean wave ${(wave / 10).toFixed(1)}`);
  }
}
P.cranesEach = each;
