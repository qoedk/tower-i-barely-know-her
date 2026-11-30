/** Strings owned by the 'paris' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const parisStrings = {
  world: {
    paris: {
      name: 'Paris', title: 'The Lamplit Quays',
      blurb: 'The river goes through the middle and the road cannot leave it alone: four bridges, and under three of them first. From wave 2 the Seine comes up over the lower quays for 10 s in every 35. Towers down there stop, towers afloat rise with it and see further.',
      event: {
        name: 'The Flood', warn: 'The Seine is rising.', hit: 'The lower quays are under water.',
        note: 'From wave 2 the river covers the lower quays of both banks for 10 s in every 35: towers there stop until it goes down, and whoever walks a flooded quay is slowed by 20%. Towers afloat are carried up with it and see 15% further while it lasts. The streets, the island and the bridges stay dry.',
      },
      her: 'The iron tower: four legs, three platforms, and a view of everything that is coming',
      path: 'Off the barge and east along the lower quay, under three bridges; up the quay stair and over the first of them; back over the bridge at the island\'s tip; round the corner house and over the footbridge; through the palace gate and its courtyard, round the garden, over the bridge with the lamps, and along the Left Bank to stand under the tower.',
      shrugsOff: 'Shrugs off Storm', fears: 'Fears Frost',
    },
  },
  boss: {
    runawayBalloon: {
      name: 'The Runaway Balloon', epithet: 'Nobody is flying it. It prefers it that way.',
      ability: 'Lift-Off: every 13 s it throws out ballast for 1.6 s, then floats for 3 s straight to the spot 9 tiles further along the road. In the air only towers that reach the air can touch it.',
      codex: 'A striped balloon with an empty basket and a mind of its own. Every 13 seconds it heaves its sandbags over the side, rises, and drifts straight across whatever the road goes round, to come down 9 tiles further on. While it is up, only towers that reach the air can touch it.',
      counters: 'Freeze, stun or shove it while the ballast goes over and it stays down. A rewind after it lands takes it back to where it left. Keep towers that reach the air on both banks: afloat, only the Ballista barge does.',
      counter: 'Every 13 s it throws out ballast, rises and drifts straight to the spot 9 tiles further along the road. Freeze, stun or shove it while the ballast goes over and it stays down; once up, only towers that reach the air can touch it.',
    },
    operaGhost: {
      name: 'The Opera Ghost', epithet: 'Box Five is his. So, he feels, is the rest.',
      ability: 'Curtain: every 15 s he raises his hand for 2 s and the curtain comes down on the bank he stands on. Every tower on that bank within 6 tiles stops for 3.5 s.',
      codex: 'He has lived under the opera house for longer than the management likes to say, and he has come out to direct. Every 15 seconds the curtain comes down on whichever bank he is standing on, and every tower there within 6 tiles stops for 3.5 seconds. Understudies keep arriving while he lives. At half health the mask comes off, the Ward goes with it, and he walks faster.',
      counters: 'The curtain falls on one bank only: build on both, on the island and on the water, and half the house always plays on. From the middle of a bridge he has nothing to hang it from, so a freeze that keeps him there wastes the cue. The mask is a Ward: Physical bites until it comes off.',
      counter: 'Every 15 s the curtain falls on the bank he stands on and towers there within 6 tiles stop for 3.5 s; the other bank, the island and everything afloat carry on. On a bridge it falls on nobody. A Ward until half health: use Physical, and spare the Arcane.',
    },
  },
  ability: {
    liftOff: { name: 'Lift-Off', warn: 'The ballast is going over the side.' },
    curtain: { name: 'Curtain', warn: 'He has raised his hand.' },
  },
  enemy: {
    paris: { runner: 'Runaway Poodle', soldier: 'Lead Hussar', shieldbearer: 'Easel Bearer', flyer: 'Chimney Swift', brute: 'Stray Caryatid' },
  },
  enemyCodex: {
    paris: {
      runner: 'Clipped this morning and off the lead since. Fast, and deaf to its name.',
      soldier: 'A toy soldier from a shop window on the arcade. The rest of the box is behind him.',
      shieldbearer: 'Armoured: he walks behind his canvas. The painting is not finished and he will not be hurried.',
      flyer: 'Warded. It goes straight down the river, over the bridges and the flood alike. Only towers that reach the air can touch it.',
      brute: 'She held up a balcony for a hundred and fifty years, and has put it down. Slow, and very hard to argue with.',
    },
  },
  egg: {
    paris: {
      baguette: { name: 'The Unattended Baguette', note: 'Left on a bookstall while its owner read one page. That was some chapters ago.' },
      padlock: { name: 'The Only Padlock', note: 'One padlock on the footbridge rail. The bridge has asked that it stay at one.' },
      boot: { name: 'The Catch of the Day', note: 'A rod, a line and one boot on the end of it. The angler has gone to look for the other.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        liftOff: 'Lift-Off: every {every} s it floats {flight} s to the spot {tiles} tiles on, above ground-only towers. Freeze or stun it as the ballast goes over.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard has no river, and so no banks for a curtain to fall on.
        curtain: 'The Curtain stays in Paris. It falls on one bank of the river, and this yard has neither.',
      },
    },
  },
  ui: {
    stageEvent: {
      flood: 'The Seine is rising. The lower quays will flood.',
      theFlood: 'The Seine is rising. The lower quays will flood.',
    },
  },
  track: { 'paris-calm': 'The Lamplit Quays' },
} as const;
