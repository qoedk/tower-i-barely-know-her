/**
 * Strings owned by the 'capetown' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Cape Town under its mountain, the last world (.claude/rules/worlds-and-maps.md, "Real cities"; decision 55).
 */
export const capetownStrings = {
  world: {
    capetown: {
      name: 'Cape Town', title: 'The Table and its Cloth',
      blurb: 'A city at the foot of a mountain with a top as flat as a table, on a wide blue bay at the bottom of Africa. A peak like a crouching lion on one side and a sharper one on the other, a slope of houses painted pink and lime and blue, a star-shaped castle on the old shore, a red clock tower and a little swing bridge on the harbour, a cable car to the top, a long white beach with penguins on it, and, when the south-easter blows, a white cloth of cloud laid over the mountain.',
      event: {
        name: 'The Cape Doctor', warn: 'The cloth is gathering on the mountain. The south-easter is coming.', hit: 'The Cape Doctor is blowing: downhill is quick, uphill is hard work, and the gulls hang in the air.',
        note: 'From wave 2 the south-easter blows for 10 s in every 34, after 4 s of the tablecloth gathering on the mountain. It blows from the mountain to the bay: anybody walking away from the mountain goes half as fast again, anybody walking up towards it goes at 90% of their pace, and the gulls make headway at 60%. Slows still bite on top. Nothing with a title notices weather.',
      },
      her: 'Table Mountain: a long, flat-topped wall of grey sandstone across the back of the island, cut by gullies, with green scrub at its foot, the cable car running up to its top and a white cloth of cloud lying over its edge',
      path: 'Ashore at the jetty, along the waterfront and over the swing bridge, up into the city and east to the Castle, back west a street higher beside the way it came, up past the Company\'s Garden and west again to the Bo-Kaap, up through its painted houses, east along the road under the cliffs, and up the zig-zag path to the top of the table.',
    },
  },
  boss: {
    dutchman: {
      name: 'The Flying Dutchman', epithet: 'Never to make port.',
      codex: 'An old ship with torn sails and a cold light at the stern, that was trying to round the Cape in a storm a few hundred years ago and has been trying ever since. It sails up the road on a bank of its own fog. Warded. Every 10 seconds it goes as thin as the fog, and for 3 seconds only three tenths of anything thrown at it gets through. The first time it is sunk it goes down into the fog and comes back 3 tiles further down the road with a third of its health and a little more.',
      counters: 'Freeze or stun it as it starts to fade and it stays solid. Save the big blows for when it is solid. Sink it while it is Frozen and it stays sunk: ice holds it fast. Physical harm goes through its Ward, and frost finds it more than anything here.',
      counter: 'Ward: Arcane does half, Physical half as much again. Every 10 s, after 1 s, it fades for 3 s and takes 30% harm: freeze or stun it first. The first time it is sunk it comes back 3 tiles down the road with 35% health, unless it was Frozen.',
    },
    adamastor: {
      name: 'Adamastor', epithet: 'The giant of the Cape of Storms.',
      codex: 'The giant out of the old poem, made of the rock of the Cape, with storm cloud for hair and a beard, who meets the ships that come round it. Armoured, slow, and too heavy to shove. Every 12 seconds he lifts his arms and a squall breaks over every tower within 3.5 tiles, and for 5 seconds they work at half their pace. Every 16 seconds he tears a rock off the mountain and throws it at the costliest tower within 5 tiles, which is out for 4 seconds. With half his health gone the storm stays with him, and every tower within 2.5 tiles of him works at seven tenths of its pace.',
      counters: 'Freeze or stun him while he lifts his arms and the squall does not break. Keep the costly towers more than 5 tiles from the road where he walks, or accept that one will be out for a while. Arcane harm cracks his rock; arrows and stones bounce. Frost hurts him most.',
      counter: 'Armour: Physical does half, Arcane half as much again. No shove moves him. Every 12 s, after 2 s, towers within 3.5 tiles work at half pace for 5 s: freeze or stun him first. Every 16 s the costliest tower within 5 tiles is out for 4 s. From half health, towers within 2.5 tiles work at 70%.',
    },
  },
  ability: {
    fade: { name: 'Fade', warn: 'It is going thin.' },
    neverPort: { name: 'Never to Make Port', warn: 'It is coming back out of the fog.' },
    squall: { name: 'Squall', warn: 'He is lifting his arms.' },
    boulder: { name: 'Boulder', warn: 'He is tearing a rock off the mountain.' },
    capeOfStorms: { name: 'The Cape of Storms', warn: 'The storm is closing round him.' },
  },
  enemy: {
    capetown: { runner: 'Dassie', soldier: 'Penguin', shieldbearer: 'Fur Seal', flyer: 'Kelp Gull', brute: 'Baboon' },
  },
  enemyCodex: {
    capetown: {
      runner: 'A small round brown animal like a guinea pig, which is somehow related to the elephant. It lives on the rocks, suns itself on them and runs over them very fast.',
      soldier: 'About knee high, in a black coat with a white front, and in no hurry at all. It is a long way from its beach, and it has not stopped to ask the way.',
      shieldbearer: 'Armoured: it humps up the slipway behind a bodyboard somebody left on the beach, pushing it in front of it. Sunder it, or bring Arcane.',
      flyer: 'Warded. A big white gull with dark wings, straight off the harbour wall, looking for chips. Only towers that reach the air can touch it.',
      brute: 'A big grey baboon down off the mountain, who knows how to open a car door, a bin and a picnic basket. Slow, heavy and not frightened of anybody.',
    },
  },
  egg: {
    capetown: {
      protea: { name: 'The Protea', note: 'A big pink flower like a crown, off a bush in the mountain\'s scrub, which needs a fire now and then to set its seed.' },
      koesister: { name: 'The Koesister', note: 'A plump spiced dumpling, fried, dipped in syrup and rolled in coconut, from a kitchen in the Bo-Kaap on a Sunday morning. Somebody put it down for a moment.' },
      picnic: { name: 'The Picnic Basket', note: 'Opened, emptied and left on its side, with the cloth pulled out and one apple nobody wanted. The baboons have been, and they were thorough.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        fade: 'Fade: every {every} s, after {telegraph} s, it fades for {duration} s and takes only {pct_taken}% harm. Freeze or stun it first.',
        neverPort: 'Never to Make Port: the first time it is sunk it comes back {back} tiles down the road with {pct_hp}% health, unless it was Frozen.',
        squall: 'Squall: every {every} s, after {telegraph} s, towers within {range} tiles work at {pct_rate}% for {duration} s. Freeze or stun him first.',
        boulder: 'Boulder: every {every} s the costliest tower within {range} tiles is out for {stun} s.',
        capeOfStorms: 'The Cape of Storms: from {at} health, towers within {radius} tiles of him work at {pct_rate}%.',
      },
    },
  },
  track: { 'capetown-calm': 'The Table and its Cloth' },
  ui: { stageEvent: { capeDoctor: 'The cloth is gathering on the mountain: while the south-easter blows, walkers hurry downhill, toil uphill, and the gulls hang in the air.' } },
} as const;
