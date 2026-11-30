/** Strings owned by the 'barcelona' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const barcelonaStrings = {
  world: {
    barcelona: {
      name: 'Barcelona', title: 'The Unfinished Spires',
      blurb: 'A grid of blocks with the corners cut off, one avenue that cuts across all of it, a promenade down to the sea, and spires that have been nearly ready since 1882. The road goes round the grid and then through it, so most places see the march twice.',
      event: {
        name: 'The Fire-Run', warn: 'Drums. The fire-run is coming down the Diagonal.', hit: 'Sparks over the Diagonal.',
        note: 'From wave 2 a fire-run comes down the Diagonal (the avenue with the spark wheels, across the grid and up the ramp) for 9 s in every 30. Shots aimed at a walker under the sparks are lost if they are Physical, and the sparks take 2.5% of its full health a second. Drums are heard 4 s before. Whatever flies is above it.',
      },
      her: 'The unfinished spires: eight of them up, the tall one still in scaffolding, two cranes, completion expected shortly',
      path: 'In at the landing stage and up La Rambla, back along the Gran Via beside it, up the seafront, along the top of the grid and down its west side, then up the Diagonal in steps across the blocks, up the ramp and over the viaduct to the spires.',
    },
  },
  boss: {
    donBadall: {
      name: 'Don Badall, the Yawning Giant', epithet: 'Was promised a siesta. Is taking it on the way.',
      codex: 'A parade giant of paste and cloth in a nightcap, twice the height of the man carrying him. Every 11 seconds he stops for 2 seconds and yawns, and a yawn is catching: the nearest tower within 3.5 tiles dozes for 4.5 seconds, and it passes from tower to tower up to three more times, a second shorter each time, wherever the next one stands within 2.5 tiles. When he comes down, the porter underneath runs for it.',
      counters: 'Tap a dozing tower to wake it. A yawn cannot jump a gap: towers set more than 2.5 tiles apart do not pass it on. His porter leans into every shove and walks straight back through every rewind, so he is never set back. Keep something near Her for the porter when he runs: he is quick and not strong.',
      counter: 'Every 11 s he yawns. The nearest tower within 3.5 tiles dozes 4.5 s and the yawn jumps on to towers within 2.5 tiles of each other. Tap a dozing tower to wake it, and do not build in one clump. A fast porter runs out when he falls.',
    },
    trencadis: {
      name: 'Trencadís, the Mosaic Drac', epithet: 'Ten thousand broken plates, and not one of them his fault.',
      codex: 'The lizard from the terrace stair, grown to the size of a bus and leading the fire-run. Armoured in tile. Every 15 seconds he breathes a patch of sparks on to the road ahead and walks into it. Sparks do not singe him: under them he mends 6% of his health every ten seconds, and Physical shots lose him. Nothing sets him back, shove or rewind. At 65% and 35% health he calls the fire-run down the Diagonal out of turn.',
      counters: 'Sparks burn for 5 seconds where he breathed them, and he has to walk there: freeze him, stun him or slow him short of the patch and it burns out before he arrives. Arcane cuts the tile and finds him in any light; Storm and Frost pass the sparks too, and the city fears Tide. Bring him to 65% and 35% before he reaches the Diagonal and both his fire-runs are wasted.',
      counter: 'Armour, and never set back by a shove or a rewind. Every 15 s he breathes sparks on the road ahead and walks in: there he mends 6% every 10 s and Physical shots are lost. Freeze or slow him short of them. He calls the fire-run at 65% and 35% health. Arcane and Tide serve best.',
    },
  },
  ability: {
    yawn: { name: 'The Yawn', warn: 'He is about to yawn.' },
    porter: { name: 'The Porter' },
    sparkBreath: { name: 'Spark Breath', warn: 'He is drawing breath.' },
    emberHeart: { name: 'Ember Heart' },
    fireRun: { name: 'Call the Fire-Run', warn: 'He is calling the drums.' },
    steadfast: { name: 'Never Set Back' },
  },
  enemy: {
    barcelona: { runner: 'Capgròs', soldier: 'Trabucaire', shieldbearer: 'Parasol Porter', flyer: 'Green Parakeet', brute: 'Fire Ox' },
  },
  enemyCodex: {
    barcelona: {
      runner: 'A festival big-head: a small runner under a very large paste face. Quick, and sees very little of where it is going.',
      soldier: 'A festival blunderbuss man in a red cap. All noise and a steady walk.',
      shieldbearer: 'Armoured: it has come up from the beach behind a striped parasol and will not put it down. Sunder it, or bring Arcane.',
      flyer: 'Warded. The city is full of them. It flies over the grid, the Diagonal and the sparks alike; only towers that reach the air can touch it.',
      brute: 'A fire-run ox on wheels, sparks at its horns. Slow, heavy, and built to be pushed through a crowd.',
    },
  },
  egg: {
    barcelona: {
      sandcastle: { name: 'The Sand Spires', note: 'Somebody has built Her in sand, crane and all. Also not finished.' },
      statue: { name: 'The Living Statue', note: 'Paid to stand perfectly still. It has not noticed the invasion, or is very good.' },
      parakeet: { name: 'The Parakeet in the Hard Hat', note: 'It has nested in a builder’s helmet. Nobody on the site has missed it. Nobody on the site is in a hurry.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        yawn: 'The Yawn: every {every} s the nearest tower within {radius} tiles dozes {doze} s, and it jumps {jumps} times to towers within {reach}. Tap to wake.',
        porter: 'The Porter: when the giant falls, the man carrying him runs for it with {pct_hp}% of his health at ×{speedMul} a Runner’s pace.',
        sparkBreath: 'Spark Breath: every {every} s sparks burn {duration} s on the road {ahead} tiles ahead. Under them Physical shots are lost. Hold him short of them.',
        emberHeart: 'Ember Heart: sparks do not singe him. Under them he mends {pct_mend10}% of his health every ten seconds.',
        steadfast: 'Never Set Back: no shove and no rewind moves him. Slows, freezes and stuns still work.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard has no Diagonal for a fire-run to come down.
        fireRun: 'The Fire-Run stays in Barcelona. It comes down the Diagonal, and this yard has none.',
      },
    },
  },
  ui: {
    stageEvent: {
      theFireRun: 'Drums. The fire-run is coming down the Diagonal: Physical shots will be lost in the sparks.',
    },
  },
  track: { 'barcelona-calm': 'The Unfinished Spires' },
} as const;
