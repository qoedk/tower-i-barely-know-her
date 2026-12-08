// Prints the fingerprints that tests/sim/paradox.test.ts pins for the campaign and the Training Ground.
//   bun tools/sim/pin.ts
import { pinnedRun } from '../../tests/sim/pins';

for (const w of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown', 'training'] as const)
  console.log(`  ${w}: '${pinnedRun(w, 5, w === 'training' ? 9000 : 30000)}',`);
