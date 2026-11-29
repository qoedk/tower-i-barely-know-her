/** Strings owned by the 'saintmichel' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const saintmichelStrings = {
  world: {
    saintmichel: {
      name: 'Mont-Saint-Michel', title: 'The Abbey in the Tide',
      blurb: 'A granite mount in a bay of sand. The causeway is a road for part of the hour and sea for the rest of it.',
      event: {
        name: 'The Tide', warn: 'The tide is coming in.', hit: 'The sands are under water.',
        note: 'From wave 2 the sea covers the sands and the low causeway for 11 s in every 35: towers there stop until it goes out, and whoever walks the flooded road is slowed by 20%. Towers on the mount and towers afloat carry on.',
      },
      her: 'The abbey spire, gilt at the tip',
    },
  },
  boss: {
    quickmire: {
      name: 'The Quickmire', epithet: 'Has never once given back a boot.',
      counter: 'Every 11 s the ground within 2.5 tiles of it turns to quicksand for 5 s: towers there work at half speed, and towers on the sands stop for 3 s. Meet it from the ramparts and from the water.',
    },
    tideWarden: {
      name: 'The Tide Warden', epithet: 'Missed the last tide in. Has been walking since.',
      counter: 'A drowned knight in barnacled plate: Armour, and he cannot be pushed back. At 70% and 40% health he calls the tide in out of turn, and on flooded road he strides 40% faster. His anchor holds the hardest-hitting tower within 4.5 tiles for 4 s. Storm hurts him most; keep the late defence dry or afloat.',
    },
  },
  enemy: {
    saintmichel: { runner: 'Sandhopper', soldier: 'Brine Man-at-Arms', shieldbearer: 'Pavise Limpet', flyer: 'Spout Gargoyle', brute: 'Wrack Hulk' },
  },
  ability: { quicksand: 'Quicksand', springTide: 'Spring Tide', tideborne: 'Tideborne', anchorCast: 'Cast Anchor' },
  egg: {
    saintmichel: { vane: 'The weathervane that is a fish', sheep: 'The sheep in the diving helmet', bottle: 'The message in a bottle' },
  },
  // The lines a visiting boss's card reads out in the Training Ground (numbers are filled in from the ability).
  card: {
    boss: {
      ability: {
        quicksand: 'Quicksand: every {every} s towers within {radius} tiles work {less_rateMul}% slower for {duration} s, and on sand they stop for {sink} s. Build on stone.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard has no sands to flood.
        springTide: 'The spring tide stays at Mont-Saint-Michel. It comes in over the sands, and this yard has none.',
        tideborne: 'Tideborne: at high water he walks flooded road {speedMul} times as fast, where others wade. Meet him on dry stone.',
        anchorCast: 'Cast Anchor: every {every} s he stops, then holds your hardest-hitting tower within {range} tiles for {stun} s. Never lean on one tower.',
      },
    },
  },
  ui: { stageEvent: { tide: 'The tide is coming in. The sands will flood.', theTide: 'The tide is coming in. The sands will flood.' } },
} as const;
