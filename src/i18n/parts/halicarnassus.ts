/** Strings for the Mausoleum at Halicarnassus, an ancient wonder (DECISIONS 56). Deep-merged into `en`. */
export const halicarnassusStrings = {
  world: {
    halicarnassus: {
      name: 'The Mausoleum at Halicarnassus', title: 'A Tomb with a View',
      blurb: 'A hillside town above a round bay: a harbour, a small palace on its point, white houses climbing in terraces, a theatre cut into the slope, and above them all the grandest tomb anybody ever paid for. The sculptors are still finishing it. Some of the sculpture has stopped waiting.',
      event: {
        name: "The Masons' Hoists", warn: 'A hoist is creaking. A block of marble is coming down on the road.', hit: 'The block is on the road. Nobody on foot gets past until it lifts.',
        note: 'The tomb is not finished. From wave 2, every 26 s one of three hoists (the quay, the yard, the great terrace, in turn) lowers its block onto the road, after 4 s of creaking. For 4 s nobody on foot can pass: they wait behind it in a bunch and come on together when it lifts. Flyers go over the top, and a boss shoulders past at half its pace. Each landing is chalked on the road.',
      },
      her: 'The Mausoleum: a tall plain podium, a ring of slender columns, a stepped pyramid of a roof, and a four-horse chariot on the very top',
      path: 'In at the mole, over the harbour bridge and along the quay, up the harbour stair, through the lower town and across the front of the theatre, up its east side and round the back of the seats, along the upper terrace, up the stair between the two lions and along the great terrace to the tomb.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Storm',
    },
  },
  boss: {
    eavesLion: {
      name: 'The Lion of the Eaves', epithet: 'One of a row along the roof. The row has not noticed yet.',
      ability: 'Bound: every 10 s it crouches for a second and a half, then leaps. On a plain stretch it clears 2 tiles. Where the road doubles back above it, it goes straight up the wall to the higher street, as much as 20 tiles of road in one bound. It can be hit in the air.',
      counter: 'Marble does not shove. Freeze or stun it while it crouches and it stays on the ground. It only gains much where two streets run one above the other, so keep something on the upper one.',
    },
    looseTeam: {
      name: 'The Loose Team', epithet: 'Four marble horses, down off the roof. Nobody was driving.',
      ability: 'Bolt: every 14 s they rear for a second and a half, then run for 2.5 s at well over twice their pace, past every slow. Marble dust: at 70% and at 40% of their health a cloud of it goes up, and towers within 3 tiles see 60% as far for 5 s.',
      counter: 'Armoured, and far too heavy to shove. Freeze or stun them while they rear and they settle. Spread the defence along the road, so that one cloud of dust cannot blind all of it, and keep something beyond where a bolt ends.',
    },
  },
  ability: {
    terraceBound: { name: 'Bound', warn: 'It is crouching.' },
    teamBolt: { name: 'Bolt', warn: 'They are rearing.' },
    marbleDust: { name: 'Marble dust', warn: 'The marble is cracking.' },
  },
  enemy: {
    halicarnassus: { runner: 'Marble Hound', soldier: 'Frieze Hoplite', shieldbearer: 'Frieze Shield', flyer: 'Roof Griffin', brute: 'Marble Boar' },
  },
  enemyCodex: {
    halicarnassus: {
      runner: 'A hunting hound off the frieze, with most of its paint still on. Quick, light, and delighted to be out.',
      soldier: 'A foot soldier carved in a row of others just like him. He marches as he was carved: in profile, and in step.',
      shieldbearer: 'Armoured: the round shield came off the wall with him and he sees no reason to put it down. Sunder it, or bring Arcane.',
      flyer: 'Warded. A small griffin from a corner of the roof, where it was meant to keep watch. Only towers that reach the air can touch it.',
      brute: 'The boar from the hunting scene, which nobody on the frieze ever did manage to catch. Slow, heavy, and very hard to turn.',
    },
  },
  egg: {
    halicarnassus: {
      mallet: { name: "The Sculptor's Mallet", note: 'Left on the marble in the middle of a stroke. He has gone to argue about his fee.' },
      mask: { name: 'The Comic Mask', note: 'Best seat in the house. It has been laughing at the same joke since the last festival.' },
      scroll: { name: 'The Unfinished Scroll', note: 'Somebody local is writing down everything that has ever happened. He has got as far as the Persians.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        terraceBound: 'Bound: every {every} s it crouches, then leaps {hop} tiles on, or up to a street that doubles back above it. Stop it in the crouch.',
        teamBolt: 'Bolt: every {every} s they rear, then run {duration} s at {speedMul} times their pace, past every slow. Freeze or stun them as they rear.',
        marbleDust: 'Marble dust: at {at} health, towers within {radius} tiles see {pct_rangeMul}% as far for {duration} s. Spread the defence out.',
      },
    },
  },
  ui: { stageEvent: { theHoists: 'A hoist is creaking: a block of marble is coming down on the road, and nobody on foot will pass it until it lifts.' } },
} as const;
