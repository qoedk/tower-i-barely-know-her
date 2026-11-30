/** Strings owned by the 'venice' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const veniceStrings = {
  world: {
    venice: {
      name: 'Venice', title: 'The City on the Water',
      blurb: 'More canal than street. Three islands, two bridges, a boat basin with the road all round it, and the gondolas keep the middle of the water. The driest places to stand are afloat.',
      her: 'The bell tower on the square',
      path: 'Up the alley from the landing stage and over the high bridge, round the boat basin and back under that same bridge, past the campo, over the little bridge, and by the alleys of the north bank to the square.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Storm',
    },
  },
  boss: {
    clockworkColumbine: {
      name: 'The Clockwork Columbine', epithet: 'Wound a little too tight.',
      ability: 'Winding: every 11 s she stops for 2 s to turn her own key, then dashes for 3 s, and no slow holds her while she does.',
      counter: 'She takes half as much damage again while the key turns. Save the hard hits and the superpowers for the winding, and keep the far end of the road covered for the dash.',
    },
    midnightStriker: {
      name: 'Mezzanotte, the Midnight Striker', epithet: 'Has never once been late.',
      ability: 'High Water: every 16 s his hammer comes down on the quay and the canals heave. Every tower afloat within 5 tiles is tossed about and stops for 3 s.',
      counter: 'Towers on dry stone do not feel it, so keep some of the defence ashore. He is bronze: Physical damage is halved until the Armour cracks at half health, and then he walks faster. Storm hurts him most.',
    },
  },
  enemy: {
    venice: { runner: 'Canal Rat', soldier: 'Clockwork Bravo', shieldbearer: 'Maskbearer', flyer: 'Brass Pigeon', brute: 'Furnace Golem' },
  },
  egg: {
    venice: {
      cat: { name: 'The Ferry Cat', note: 'Asleep in a gondola. It has not paid, and nobody is going to ask.' },
      mask: { name: 'The Forgotten Mask', note: 'Hung on a mooring pole after the carnival. The pole has worn it ever since.' },
      pigeon: { name: 'The Pigeon in a Paper Hat', note: 'It thinks it is the admiral. The other pigeons have stopped arguing.' },
    },
  },
  ability: {
    windUp: { name: 'Winding' }, acquaAlta: { name: 'High Water' },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        windUp: 'Winding: every {every} s she stops {telegraph} s to turn her key and takes ×{vuln}, then dashes {dash} s past every slow. Strike while it turns.',
        acquaAlta: 'High Water: every {every} s towers afloat within {radius} tiles are tossed and stop for {toss} s. Keep some of the defence on dry stone.',
      },
    },
  },
} as const;
