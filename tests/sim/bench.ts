import { TOWER_LIST } from '../../src/data/towers';
import type { MapDef, WorldDef } from '../../src/data/types';
import { world } from '../../src/data/worlds';
import { Sim } from '../../src/sim/sim';
import type { StageConfig } from '../../src/sim/types';

// A test bench for scenarios that need long, plain stretches of road: range steps measured along a straight,
// a 2×2 site beside one, a far end that nothing reaches. It is the first Greek map (the old S with one small
// bridge near the top), frozen here when the real island was reworked into terraces and switchbacks, so the
// tower tests keep measuring towers and never have to follow a map again.
//
// The road runs east along z = 12 (dist d is at x = 1 + d), north up x = 18, west along z = 8 (x = 39 - d
// for d in 21..35), north up x = 4, east along z = 3 under its own bridge, round a square stair and back
// over the bridge to Her at dist 56.
//
//   x: 0         1         2
//      012345678901234567890123
const terrain = [
  '     sssssssssssssss    ', //  0
  '   sHHHPPPM......sssss  ', //  1
  '  ss.sssHHHHH.....#ss   ', //  2
  '  s.PPPPPP.........sss  ', //  3
  '  s.P..s.P.........sss  ', //  4
  ' s..PHHPPP.....~~s.sss  ', //  5
  ' s..PHH.ss..........ss  ', //  6
  ' ss.P...............ss  ', //  7
  ' s..PPPPPPPPPPPPPPP.sss ', //  8
  'ss................P..ss ', //  9
  's....####.........P..sss', // 10
  's.............ss..P..sss', // 11
  '~EPPPPPPPPPPPPPPPPP..ss ', // 12
  '~~~~.............sssss  ', // 13
  '~~~~~~~~~~~~~~~~~~~     ', // 14
];
const elevation = [
  '     677777777777776    ',
  '   6777777877777776655  ',
  '  4444446666645555544   ',
  '  44444444444455555444  ',
  '  44444455444455555444  ',
  ' 344455766444443344444  ',
  ' 344455444444444444444  ',
  ' 233333333333333333333  ',
  ' 2333333333333333333333 ',
  '22222222222222222222222 ',
  '222222222222222222222222',
  '100000000000000000111222',
  '00000000000000000000011 ',
  '0000000000000000011111  ',
  '0000000000000000000     ',
];

export const BENCH_MAP: MapDef = {
  terrain,
  elevation,
  routes: { pier: [[1, 12], [18, 12], [18, 8], [4, 8], [4, 3], [9, 3], [9, 5], [7, 5], [7, 1], [10, 1]] },
  bridges: [{ from: [7, 5], to: [7, 1] }],
  airRoutes: { pier: [[1, 12], [7, 12.5], [13, 10], [10.5, 7], [8, 4.5], [9.5, 3], [13, 3], [12, 1.3], [10, 1]] },
  scenery: [],
  shiftSite: { x: 4, z: 8, kind: 'none', note: '' },
};

/** Greece in every respect but the ground it is played on. */
export const BENCH: WorldDef = { ...world('greece'), map: BENCH_MAP };

/** A sandbox stage on the bench: every tower, lots of coins, events recorded. */
export function benchSandbox(over: Partial<StageConfig> = {}): Sim {
  const sim = new Sim(
    { world: 'greece', difficulty: 'medium', seed: 1, boosts: {}, towers: TOWER_LIST.map((t) => t.id), spells: ['gust', 'fallingStar', 'stillness'], champion: true, autoStart: false, endless: false, ...over },
    { world: BENCH, devEnabled: true },
  );
  sim.coins = 100000;
  return sim;
}
