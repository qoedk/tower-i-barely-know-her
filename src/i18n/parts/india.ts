/** Strings owned by the 'india' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const indiaStrings = {
  world: {
    india: {
      name: 'Maharaja India', title: 'The Marigold Court',
      blurb: 'A palace court on a festival evening. The road goes down the flights of the stepwell, out through the garden and round its tank, and comes back over the well on the long bridge. Colour drifts over all of it.',
      event: {
        name: 'The Colours', warn: 'Colour is thrown at the gate.', hit: 'The cloud drifts west across the court.',
        note: 'From wave 2 a cloud of colour gathers at the gate every 72 s and drifts west down the middle of the court, over the well and the garden. A tower inside it sees 40% less far until it has passed. Whoever walks through it is dusted and takes 30% more damage, for 2 s after as well. The terrace and the edges of the court are never under it.',
      },
      her: 'The Lantern Tower of the palace: rose stone, white marble and a marigold dome',
      path: 'In at the gate and down the stepwell by its flights; out by the west steps, along the garden\'s cross walk, round the tank and back through the middle of the cross; east along the front of the well, over the long humped bridge above its own road, along the rim, up the terrace stair and west to the tower.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Tide',
    },
  },
  boss: {
    jewelledPeacock: {
      name: 'The Jewelled Peacock', epithet: 'Wound every morning. Has never said thank you.',
      ability: 'Shake Out: every 11 s it stops, fans its tail and shakes a cloud of colour over the ground within 2.4 tiles, which hangs there for 6 s.',
      counter: 'Its cloud is the court\'s own: towers inside see 40% less far, and whoever walks through is dusted and takes 30% more, the Peacock too until it has walked out. Stand the long-sighted towers back from the road and let them work. Enamel is a Ward: Arcane damage is halved and Physical does half as much again.',
      counters: 'Towers in its cloud see 40% less far; whoever walks through it takes 30% more. Hit it from outside the cloud.',
    },
    brassTusker: {
      name: 'The Brass Tusker', epithet: 'Forty tons of parade. Has right of way.',
      ability: 'Colour Spray: every 14 s he stops and sprays colour over your hardest-hitting tower within 5 tiles; the cloud hangs on it for 5 s. At 60% and 30% health he rears and charges 5 tiles.',
      counter: 'A brass elephant from the palace workshop: Armour (Physical is halved, Arcane does half as much again), and he cannot be pushed back. He blinds whichever tower hurts him most, so never lean on one. A freeze or a stun while he rears stops the charge. Tide hurts him most.',
      counters: 'He sprays colour over your hardest-hitting tower, so spread the damage. Freeze or stun him while he rears and the charge never happens.',
    },
  },
  enemy: {
    india: { runner: 'Mongoose Courier', soldier: 'Tin Sepoy', shieldbearer: 'Parasol Bearer', flyer: 'Fighting Kite', brute: 'Wind-up Tiger' },
  },
  ability: {
    shakeOut: { name: 'Shake Out', warn: 'Its tail is opening.' }, colourSpray: { name: 'Colour Spray', warn: 'His trunk is up.' },
    stampede: { name: 'Stampede', warn: 'He is rearing.' },
  },
  egg: {
    india: {
      kite: { name: 'The Kite That Got Away', note: 'It won its fight, cut its own string by mistake, and has been on the roof ever since.' },
      parasol: { name: 'The Peacock with a Parasol', note: 'Nobody saw it take the parasol. Nobody is brave enough to ask for it back.' },
      slippers: { name: 'The Empty Slippers', note: 'Curly-toed, side by side, still warm. Their owner cannot be far.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        shakeOut: 'Shake Out: every {every} s it shakes out a cloud {radius} tiles wide for {duration} s. Towers in it see less far; walkers in it take more.',
        colourSpray: 'Colour Spray: every {every} s he clouds your hardest-hitting tower within {range} tiles for {duration} s. Spread the damage.',
        stampede: 'Stampede: at {at} health he rears {telegraph} s, then charges {tiles} tiles past every slow. Freeze or stun him as he rears.',
      },
    },
  },
  ui: {
    stageEvent: {
      colours: 'Colour is thrown at the gate. The cloud will drift west across the court.',
      theColours: 'Colour is thrown at the gate. The cloud will drift west across the court.',
    },
  },
} as const;
