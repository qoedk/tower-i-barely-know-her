/** Strings owned by the 'faroe' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const faroeStrings = {
  world: {
    faroe: {
      name: 'The Faroe Islands', title: 'The Falling Waters',
      blurb: 'Two green islands in a grey sea. A lake that pours off the cliff, a black shore under it, and weather that arrives without knocking.',
      event: {
        name: 'The Sea Fog', warn: 'Sea fog is rolling in.', hit: 'The shore is under fog.',
        note: 'From wave 2 a sea fog lies on the cove, the strand under the cliff and the sea for 12 s in every 34: towers there see 40% less far until it lifts. The village, the headland and the lake stay clear.',
      },
      her: 'The turf-roofed lighthouse on the headland',
    },
  },
  boss: {
    nykur: {
      name: 'The Nykur', epithet: 'A grey horse by the lake. Its hooves point the wrong way.',
      counter: 'Every 12 s it shakes out a mist 2.6 tiles wide for 5 s: towers in it see 45% less far, unless they stand on high ground. At half health it bolts 5 tiles past every slow; freeze, stun or shove it as it rears.',
    },
    stackGiant: {
      name: 'The Giant and the Witch', epithet: 'Two sea stacks. They came to tow the islands away, and overslept.',
      counter: 'Stone: Armour, and he cannot be pushed back. Every 12 s he stamps and towers on high ground within 3.4 tiles are thrown down for 3.5 s. At 70% and 40% health the witch calls the sea fog in out of turn. Sun hurts them most; keep some of the defence on the middle ground and on the lake.',
    },
  },
  enemy: {
    faroe: { runner: 'Skerry Hopper', soldier: 'Wrack Walker', shieldbearer: 'Whalebone Warder', flyer: 'Storm Skua', brute: 'Turf Troll' },
  },
  ability: { mistMane: 'Mist Mane', lakeBolt: 'Bolt for the Lake', landslip: 'Landslip', witchFog: "Witch's Whistle" },
  egg: {
    faroe: { puffin: 'The puffin in the knitted jumper', roofSheep: 'The sheep grazing the roof', letterBox: 'The letter box at the edge of the world' },
  },
  // The lines a visiting boss's card reads out in the Training Ground (numbers are filled in from the ability).
  card: {
    boss: {
      ability: {
        mistMane: 'Mist Mane: every {every} s towers within {radius} tiles see {less_rangeMul}% less far for {duration} s. High ground looks over it.',
        lakeBolt: 'Bolt for the Lake: at {at} health it rears, then gallops {tiles} tiles past every slow. Freeze, stun or shove it as it rears.',
        landslip: 'Landslip: every {every} s he stamps and towers on high ground within {radius} tiles are thrown down for {stun} s. Keep some on the flat.',
        // Works only where the sea fog is the weather: off the islands the whistle calls nothing (see Requests in the world's report).
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard has no sea for a fog to come in from.
        witchFog: "The Witch's Whistle stays on the Faroe Islands. It calls the fog in off the sea, and this yard has none.",
      },
    },
  },
  ui: { stageEvent: { seaFog: 'Sea fog is rolling in. Towers on low ground will see less far.' } },
} as const;
