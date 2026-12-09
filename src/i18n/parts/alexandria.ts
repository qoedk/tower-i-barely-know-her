/** Strings for the Lighthouse of Alexandria, an ancient wonder (decision 56). Deep-merged into `en`. */
export const alexandriaStrings = {
  world: {
    alexandria: {
      name: 'The Lighthouse of Alexandria', title: 'A Tower, and Proud of It',
      blurb: 'Three tiers of white stone on a harbour island, a fire at the top and a polished mirror behind it. The city is all straight streets, the causeway has two bridges so the harbour boats can get about, and the lamp is lit early. From wave 2 its beam swings across the harbour and back: whoever it falls on is shown up, and takes 30% more harm while it is on them.',
      event: {
        name: 'The Lamp', warn: 'The keeper is trimming the wick.', hit: 'The lamp is lit. Its beam is crossing the harbour.',
        note: 'From wave 2 the lamp is lit 4 s into every wave. Its beam, three tiles wide, swings from the city to the island and back, 20 s each way. Whoever it falls on, on the road or in the air, takes 30% more harm while it is on them. Steam hides what it wraps.',
      },
      her: 'The Pharos: a square tier, an eight-sided tier and a round one, with the lamp, its mirror and a small bronze figure on top',
      path: 'In at the Gate of the Sun, down the long street, round a block and across its own road at the crossroads, along the front street to the quay, over the causeway by its two bridges, and once round the island, climbing, to Her door.',
      shrugsOff: 'Shrugs off Tide', fears: 'Fears Sun',
    },
  },
  boss: {
    aeolipile: {
      name: 'The Aeolipile', epithet: 'The first steam engine. Still looking for something to do.',
      ability: 'Letting off steam: every 11 s it squats and vents. Everything on the ground within 2.4 tiles, itself included, is wrapped in steam for 5 s, takes 40% less harm, and cannot be picked out by the Lamp.',
      counter: 'It takes a second and a half to build pressure. Freeze, stun or shove it and nothing comes out. It is bronze: Armour, so bring Arcane.',
    },
    proteus: {
      name: 'Proteus, the Old Man of the Sea', epithet: 'Lived here before the lighthouse. Has opinions about it.',
      ability: 'Changing shape: at 66% and 33% of his health he sheds every slow, frost and fire on him and changes, first into a lion, 30% quicker, then into a boar, armoured and slower. The flock: every 13 s three seals haul out of the harbour behind him.',
      counter: 'He cannot be pushed back. He takes a second and a half to change: spend the superpowers before or after, not during. The boar is armoured, so keep some Arcane for the end. The Sun hurts every shape of him most.',
    },
  },
  enemy: {
    alexandria: { runner: 'Seal Pup', soldier: 'Harbour Marine', shieldbearer: 'Grain Porter', flyer: 'Pelican', brute: 'Canal Hippo' },
  },
  enemyCodex: {
    alexandria: {
      runner: "One of the Old Man's flock: sleek, grey and a good deal quicker on land than it looks.",
      soldier: 'A foot soldier of the fleet in a crested bronze helmet, ashore and not pleased about it.',
      shieldbearer: 'Armoured: he walks behind a sack of grain taller than he is. Sunder it, or bring Arcane.',
      flyer: 'Warded. White, unhurried, and its beak holds more than its belly can. It crosses the harbour, not the causeway.',
      brute: 'Came down the canal from the river and is not going back. Slow, heavy, and all but impossible to shove.',
    },
  },
  egg: {
    alexandria: {
      scroll: { name: 'The Overdue Scroll', note: 'Borrowed from the Library some time ago. The fine does not bear thinking about.' },
      cat: { name: 'The Harbour Cat', note: 'Asleep on the warmest stone in the city. It was here before the lighthouse and expects to be here after.' },
      jar: { name: 'The Jar That Got Away', note: 'Empty, corked and adrift. It has been round the harbour more times than the pilot.' },
    },
  },
  ability: {
    steamVent: { name: 'Letting off steam' }, shapeShift: { name: 'Changing shape' }, sealHerd: { name: 'The flock' },
  },
  // The lines a visiting boss's card reads out in the Training Ground (numbers are filled in from the ability).
  card: {
    boss: {
      ability: {
        steamVent: 'Letting off steam: every {every} s everything within {radius} tiles of it takes {less_wardMul}% less harm for {duration} s. Freeze, stun or shove it as it squats.',
        shapeShift: 'Changing shape: at {at} health he sheds every hold and changes, first to a quick lion, then to an armoured boar. Keep Arcane for the boar.',
        sealHerd: 'The flock: every {every} s {count} seals haul out behind him. Splash and chains see them off.',
      },
    },
  },
  ui: { stageEvent: { lamp: 'The lamp is being lit. Whoever its beam falls on will take more harm.' } },
} as const;
