/** Strings owned by the 'atlantis' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const atlantisStrings = {
  world: {
    atlantis: {
      name: 'Atlantis', title: 'The Drowned Colonnade',
      blurb: 'The whole city is on the sea bed, and one tower still has its light on. Where the floor has fallen away the water is deep: nothing stands there, but four towers will ride over it.',
      event: {
        name: 'The Current', warn: 'The current is turning.', hit: 'The current runs down the Colonnade.',
        note: 'From wave 2 a current runs along the Colonnade (the street with the marble lozenges, round the island and over the arch) for 9 s in every 28, and it turns about each time: first with the march, when everyone on that street walks 30% faster, then against it, when they walk 35% slower. Arrows on the street show which way 4 s before it runs. Whatever swims above the road is out of it.',
      },
      her: 'The last lit tower of the city: a round temple under a green dome, with a lantern on top',
      path: 'In by the sea gate and round the outside of the ring canal, north up the cut and under the arch, up the worn stair and round the island by the Colonnade, back over the arch to the citadel, and round its court to the rotunda.',
    },
  },
  boss: {
    lanternjaw: {
      name: 'The Lanternjaw', epithet: 'Leaves a light on for you.',
      codex: 'Nearly all mouth, with a lamp on a rod. Every 11 seconds the rod swings out and leaves a soldier made of light standing 3.5 tiles further up the road for 5 seconds. It cannot walk and costs nothing, but it is in front, so it is what your towers shoot at.',
      counters: 'A tower set to Strongest or Last looks past the false light. Put a few on those before wave 5, and do not waste a superpower on a lamp.',
      counter: 'Every 11 s it leaves a false soldier of light 3.5 tiles up the road for 5 s. Towers set to First shoot the light; towers set to Strongest keep shooting the fish.',
    },
    drownedColossus: {
      name: 'The Drowned Colossus', epithet: 'Has come for his head. It is beside Her.',
      codex: 'The statue that stood over the harbour, held together by coral. Armoured, and nothing sets him back: not a shove, not a rewind, not a current against the march. At 75%, 50% and 25% health he turns the current to run with the march. Every 12 seconds the coral grows back 5% of his health.',
      counters: 'Coral does not grow in fire, and the deep fears the Sun: keep him burning and he mends nothing. Arcane cuts through the Armour. He can still be slowed, frozen and stunned. Do not keep the whole defence on the Colonnade: he crosses it quickly.',
      counter: 'Armour, and neither a shove nor a rewind sets him back. He turns the current to carry the march at 75%, 50% and 25% health. Every 12 s he mends 5% of his health unless he is burning when the 2 s wind-up ends. Keep a Sun Prism on him.',
    },
  },
  ability: {
    falseLight: { name: 'False Light', warn: 'Its lamp is swinging out over the road.' },
    riptide: { name: 'Riptide', warn: 'He is turning the current.' },
    unmoved: { name: 'Unmoved' },
    coralMend: { name: 'Coral Mend', warn: 'The coral is growing over his wounds.' },
  },
  enemy: {
    atlantis: { runner: 'Silverdart', soldier: 'Drowned Hoplite', shieldbearer: 'Scallop Guard', flyer: 'Manta Glider', brute: 'Barnacle Titan' },
  },
  enemyCodex: {
    atlantis: {
      runner: 'A small quick fish that has grown legs for the occasion. Loves a following current.',
      soldier: 'A foot soldier of the old city, still in step after all this time.',
      shieldbearer: 'Armoured: the shield is the shell it lives behind. Sunder it, or bring Arcane.',
      flyer: 'Warded. It swims over the road, the canal and the current alike. Only towers that reach the air can touch it.',
      brute: 'A walking reef. Slow even with the current behind it, and it takes a great deal of stopping.',
    },
  },
  egg: {
    atlantis: {
      crab: { name: 'The Hermit Hoplite', note: 'A crab that has moved into a bronze helmet. It has kept the crest up.' },
      star: { name: 'The Missing Tessera', note: 'The mosaic had a hole where a star should be. A starfish has taken the job.' },
      seahorse: { name: 'The Sea-horse at the Hitching Ring', note: 'Tied up by the tail and waiting. Its rider is some centuries late.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        falseLight: 'False Light: every {every} s it leaves a soldier of light {ahead} tiles up the road for {duration} s. It is First in line, so set towers to Strongest to look past it.',
        // Would stay at home (see Requests): the yard has no Colonnade for a current to run down. Here the call does nothing.
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard has no current to turn.
        riptide: 'The Riptide stays at Atlantis. It turns the current of the Colonnade, and this yard has none.',
        unmoved: 'Unmoved: nothing sets him back. No shove, no rewind, and a current against the march does not slow him. Slows, freezes and stuns still work.',
        coralMend: 'Coral Mend: every {every} s, after {telegraph} s of warning, he mends {pct_heal}% of his health, unless he is burning. Keep a Sun Prism on him.',
      },
    },
  },
  ui: {
    stageEvent: {
      currentWith: 'The current is turning. It will carry them down the Colonnade.',
      currentAgainst: 'The current is turning against them on the Colonnade.',
      theCurrent: 'The current is turning. It will carry them down the Colonnade.',
    },
  },
} as const;
