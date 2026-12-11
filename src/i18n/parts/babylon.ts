/** Strings for the Hanging Gardens of Babylon, an ancient wonder (decision 56). Deep-merged into `en`. */
export const babylonStrings = {
  world: {
    babylon: {
      name: 'The Hanging Gardens of Babylon', title: 'Watered Daily, Uphill',
      blurb: 'A mud-brick city on a broad, slow river, a blue gate with animals on it, and in the back corner a hill that somebody built: terrace on terrace of trees, with water running down every one. All of that water was carried up first. Nobody mentions this to the gardeners.',
      event: {
        name: 'The Watering', warn: 'The sluice boards are lifting.', hit: 'Water is running over the fords.',
        note: 'From wave 2 the sluices open for 12 s in every 34, after 4 s of warning. The water runs down the terraces and over the road at four fords, each marked with stepping stones. Whoever is on a running ford on foot wades at 70% of their pace and comes out Soaked, which here lasts 5.6 s: lightning does half as much again to the Soaked. Flyers stay dry.',
      },
      her: 'The gardens themselves: five brick terraces on arches, each smaller than the last, full of trees, with water falling from tier to tier and a screw up one side to fetch it back',
      path: 'In at the blue gate and up the processional way; through the houses and over the river on the bridge of stone piers; down the bank, over the canal mouth, west along the canal, round the palm grove and back along the other bank; up the ramp, west along the lower terrace, up again and east along the upper one.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Tide',
    },
  },
  boss: {
    gateBull: {
      name: 'The Gate Bull', epithet: 'Glazed. Not in the least glazed over.',
      ability: 'Toss: every 11 s he lowers his horns for a second and a half, then tosses the nearest tower within 3 tiles. It lands askew and does nothing for 4 s.',
      counter: 'Glazed brick is Armour: Physical is halved and Arcane does half as much again. No shove moves him. Freeze or stun him while his head is going down and nothing is tossed. He only ever takes the nearest, so let it be a cheap one.',
    },
    gateDragon: {
      name: 'The Dragon of the Gate', epithet: 'A snake\'s neck, a lion\'s paws, an eagle\'s feet. The committee was large.',
      ability: 'The long neck: every 13 s it draws its neck back for nearly two seconds, then bites the furthest tower within 5 tiles, which works at half speed for 6 s. The row steps down: at two thirds and one third of its health three Reed-shield Guards climb off the wall behind it.',
      counter: 'Scales are Armour: bring Arcane. No shove moves it. The tower it will bite is marked while the neck draws back, and a rewind that carries the dragon out of reach of it makes it miss. Do not stand every long-sighted tower at the same distance. Keep something for the guards.',
    },
  },
  enemy: {
    babylon: { runner: 'Scorpion Scout', soldier: 'Brick Spearman', shieldbearer: 'Reed-shield Guard', flyer: 'Clay Pigeon', brute: 'Striding Lion' },
  },
  egg: {
    babylon: {
      bucket: { name: 'The Bucket That Got Off', note: 'One bucket short on the chain. The garden has not noticed yet. The bucket is enjoying the rest.' },
      tally: { name: 'The Gardener\'s Tally', note: 'Every palm in the grove, counted twice on one clay tablet. The two answers differ by one, and it has been left out to think about that.' },
      paw: { name: 'The Brick with the Paw', note: 'A blue glazed brick with one gold paw on it. Somewhere on the wall a lion is standing on three and saying nothing.' },
    },
  },
  ability: {
    hornToss: { name: 'Toss', warn: 'His horns are going down.' },
    longNeck: { name: 'The long neck', warn: 'Its neck is drawing back.' },
    stepDown: { name: 'The row steps down', warn: 'The wall behind it is stirring.' },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        hornToss: 'Toss: every {every} s he tosses the nearest tower within {range} tiles, which stops for {stun} s. Freeze or stun him as his head goes down.',
        longNeck: 'Long neck: every {every} s it bites the furthest tower within {range} tiles, which works at {pct_rate}% speed for {duration} s. A rewind can make it miss.',
        stepDown: 'At {at} health {count} guards step down from the wall behind it. Splash and chains see to them.',
      },
    },
  },
  ui: {
    stageEvent: {
      theWatering: 'The sluice boards are lifting: water will run over the fords, and whoever wades through comes out Soaked.',
    },
  },
} as const;
