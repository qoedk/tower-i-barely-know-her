/**
 * Strings for the Colossus of Rhodes, an ancient wonder (decision 56): a bonus stage built to a campaign world's
 * standard. Deep-merged into `en` by src/i18n/en.ts. The numbers in these lines are the data's own (tests/sim/rhodes.test.ts).
 */
export const rhodesStrings = {
  world: {
    rhodes: {
      name: 'The Colossus of Rhodes', title: 'A Foot on Either Mole',
      blurb: 'A walled harbour town on the sun god\'s island: honey-coloured streets on a grid under the acropolis, a sea wall with a gate in it, ship sheds, jars by the thousand, and two moles that all but meet, with a chain across the gap. Over the gap stands the tallest bronze anybody has cast. Ships pass beneath. Everybody looks up, and that is when things get past.',
      event: {
        name: 'The Harbour Chain', warn: 'The signal ball is coming down. They are lowering the chain.', hit: 'The chain is down, and a galley is rowing in beneath Her for the sea stair.',
        note: 'From wave 2 the chain across the harbour mouth is lowered for 8 s in every 40, after 5 s of warning: the ball comes down the signal mast and the windlass turns. A raiders\' galley rows in beneath Her and, 4 s after the chain went down, puts its crew ashore at the sea stair on the back quay, most of the way along the road already: 4 Sling Boys, with 2 Sea Raiders from wave 5, a Ram Tortoise from wave 6 and a Mantlet Bearer from wave 8. Nothing floats in the fairway the buoys mark.',
      },
      her: 'The Colossus: the sun god in bronze with a crown of rays, a foot on either mole head and the harbour mouth between, one arm raised to hold a bowl of fire for the ships',
      path: 'In at the land gate, west along the upper street, down through the agora, round the block and through the agora again the other way, west along the lower street under the acropolis, down the sea-gate stair to the fishermen\'s quay, east along the back quay and over the galley dock, round the market quay, down the east shore, out along the mole and up the ramp to Her feet.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Storm',
    },
  },
  boss: {
    telchine: {
      name: 'The Telchine', epithet: 'Smith to the sea. Never off duty.',
      codex: 'One of the sea-smiths of the island\'s oldest stories: flippers for feet, a dog\'s head, soot to the elbows, and maker, it says, of the sea god\'s trident, which it brings up often. It cannot walk past a thing without improving it. Warded, and quicker than it looks. Every 10 seconds it lifts its hammer and beats bronze onto everybody within 2.5 tiles, walking or flying, and for 4 seconds they take half the harm.',
      counters: 'Freeze, stun or shove it while the hammer is up and it has to start again. Its Ward halves Arcane, and Physical does half as much again, so let the archers and catapults have it. Catch it early in the town, before the crowd behind has caught it up, or at the sea stair, where a crew may be landing beside it.',
      ability: 'Tempering: every 10 s it beats bronze onto everybody within 2.5 tiles of it, on foot or on the wing. For 4 s they take half the harm.',
      counter: 'The hammer is up for a second and a half first: freeze, stun or shove it and it starts again. Warded: Physical does half as much again, Arcane half. Deal with it before the crowd catches it up.',
    },
    helepolis: {
      name: 'The Helepolis', epithet: 'The Taker of Cities. It took none.',
      codex: 'The great siege tower: nine storeys on eight wheels, plated in iron, shuttered at every port, and left at the walls when the siege was given up. The town sold it for scrap, and the scrap paid for the bronze of the statue in the harbour. It has thought about that for some time and has come for its money. Armoured, slow, and far too heavy to shove. Every 12 seconds its shutters open and its engines knock out the 3 nearest towers within 3.5 tiles for 4 seconds. At 70% of its health the drawbridge drops and 5 Sea Raiders walk out ahead of it. At 40% its plates come off: no Armour from then on, and it rolls 1.35 times as fast.',
      counters: 'Freeze or stun it while the shutters are opening and they bang shut. Spread the towers that matter along the road, more than 3.5 tiles apart, so that no one volley silences them all. Arcane gets through the plates while it has them, and Storm is what it fears. Keep the powers for after the plates come off: it is quicker then, but everything hurts it.',
      ability: 'The Shutters: every 12 s its engines knock out the 3 nearest towers within 3.5 tiles for 4 s. The Sally Port: at 70% of its health 5 Sea Raiders walk out ahead of it. Stripped for Scrap: at 40% its plates come off, its Armour with them, and it rolls 1.35 times as fast.',
      counter: 'Armoured until the plates come off: Arcane does half as much again, Physical half. No shove moves it. The shutters take 2 s to open: freeze or stun it and they shut. Keep your best towers more than 3.5 tiles apart.',
    },
  },
  ability: {
    temper: { name: 'Tempering', warn: 'It is lifting the hammer.' },
    shutters: { name: 'The Shutters', warn: 'Its shutters are opening.' },
    sallyPort: { name: 'The Sally Port', warn: 'The drawbridge is coming down.' },
    stripped: { name: 'Stripped for Scrap', warn: 'Its plates are working loose.' },
  },
  enemy: {
    rhodes: { runner: 'Sling Boy', soldier: 'Sea Raider', shieldbearer: 'Mantlet Bearer', flyer: 'Flying Fish', brute: 'Ram Tortoise' },
  },
  enemyCodex: {
    rhodes: {
      runner: 'Small, barefoot and quick, with a sling round his head for a hat band. The island\'s slingers were the best there were, and every one of them started as a boy who would not stand still.',
      soldier: 'A raider off the galleys, sunburnt, in a leather cap, carrying a boarding pike and a grudge against harbour chains.',
      shieldbearer: 'Armoured: he walks behind a mantlet, a wicker screen on a frame, built to be pushed up to a wall under fire. It is as wide as he is and a good deal taller. Sunder it, or bring Arcane.',
      flyer: 'Warded. It comes in over the walls in a long silver glide, straight across the town and out over the basin. Only towers that reach the air can touch it, and nobody has yet explained what it wants.',
      brute: 'A battering ram under a roof on wheels, which the engineers called a tortoise. The ram\'s bronze head is cast as a ram\'s head, because nobody could resist. Slow, heavy, and all but impossible to shove. The raiders bring theirs by sea and roll it up the sea stair, with only the quays between it and the Colossus.',
    },
  },
  egg: {
    rhodes: {
      rose: { name: 'The Rose', note: 'The island is named for it and stamps it on every coin. This one has come up through the paving without asking anybody.' },
      thumb: { name: 'The Spare Thumb', note: 'Cast in bronze, in case. Few can get their arms round it, which has never stopped people trying.' },
      dolphin: { name: 'The Harbour Dolphin', note: 'It comes in under the chain whenever it likes. Nobody has managed to charge it the harbour dues.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        temper: 'Tempering: every {every} s, after {telegraph} s, everybody within {radius} tiles of it takes {pct_mul}% of the harm for {duration} s. Freeze, stun or shove it first.',
        shutters: 'The Shutters: every {every} s, after {telegraph} s, the {count} nearest towers within {range} tiles are knocked out for {seconds} s. Freeze or stun it first.',
        sallyPort: 'The Sally Port: at {at} health {count} foot soldiers walk out ahead of it.',
        stripped: 'Stripped for Scrap: at {at} health its plates come off. No Armour from then on, and it rolls {speedMul} times as fast.',
      },
    },
  },
  ui: { stageEvent: { chain: 'The chain is going down: a galley will land its crew at the sea stair on the back quay.' } },
} as const;
