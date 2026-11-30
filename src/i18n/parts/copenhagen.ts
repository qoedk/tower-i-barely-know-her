/** Strings owned by the 'copenhagen' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const copenhagenStrings = {
  world: {
    copenhagen: {
      name: 'Copenhagen', title: "The Merchants' Harbour",
      blurb: 'A harbour city under a wide pale sky. The gabled houses of Nyhavn at the quay, three long Lakes down the western edge, the Round Tower in the middle of the old town, green copper on every roof that could afford it, and more bicycles than people.',
      event: {
        name: 'Rush Hour', warn: 'Bicycle bells. Rush hour is coming down the Lakes.', hit: 'Rush hour. Nobody crosses the cycle lane.',
        note: 'From wave 2 the bicycles come down the cycle lane by the Lakes for 8 s in every 29, after 4 s of bells. The lane crosses the road twice, at the two causeways, where the white teeth are painted. Whoever arrives on foot waits there, in a crowd, and when the lane clears they all set off together, 40% faster for 4 s. Swans fly over it, and the bicycles go round anything with a title.',
      },
      her: 'Amalienborg: the palace on the octagon, pale stone under a green copper roof, with the rider in the middle of the square',
      path: 'From the quay along Nyhavn, round Kongens Nytorv and up the ramp under the high bridge, west past the Round Tower and out over a causeway between the Lakes, down the far bank and back over the next causeway, past the Round Tower again, across the high bridge, down its stair, up the palace stair, through the Colonnade and round the rider.',
    },
  },
  boss: {
    nightWatchman: {
      name: 'The Night Watchman', epithet: 'Ten o\'clock, and all is not well.',
      codex: 'He walked these streets after dark, called the hours and saw to the lamps. Now he puts them out. Every 11 seconds he lifts his lantern, sings the hour, and every tower on the island sees 45% less far: for 3 seconds the first time, and a second longer each time after, up to 7.',
      counters: 'The dark is his and ends when he does, so he is worth every hard hit you have. Towers close to the road notice it least; a defence that leans on long reach notices it most.',
      counter: 'Every 11 s, after 2 s with his lantern raised, he puts the lamps out: every tower sees 45% less far for 3 s, and 1 s longer each time, up to 7 s. The dark ends the moment he falls. Build close to the road and bring him down early.',
    },
    tinderboxDog: {
      name: 'The Dog with Eyes like the Round Tower', epithet: 'He sat on the gold. He would like it back.',
      codex: 'The third dog of the tinderbox story, the big one. Armoured, and too heavy to push. Every 13 seconds he throws the two towers nearest him into the air, and they are out of the fight for 4 seconds. At 66% and 33% health somebody strikes the tinderbox and he fetches: a bound of 5 tiles past every slow. He does not wait for bicycles.',
      counters: 'A witch\'s blue-checked apron lies on the road at the Round Tower\'s door, and any of the three dogs set on it will sit: 5 seconds, quite still, taking half as much harm again. Build round the apron. Freeze, stun or shove him as he gathers himself and the fetch is off. Arcane goes through the Armour, and the Sun is not something he sees much of.',
      counter: 'Armour, and no shove moves him. Every 13 s he throws the 2 nearest towers within 4.5 tiles in the air for 4 s. At 66% and 33% health he fetches: 5 tiles past every slow, unless he is frozen, stunned or shoved during the 1.5 s warning. On the blue-checked apron by the Round Tower he sits for 5 s and takes ×1.5: build there.',
    },
  },
  ability: {
    lightsOut: { name: 'Lights Out', warn: 'He is raising his lantern to call the hour.' },
    toss: { name: 'Toss', warn: 'He is eyeing the nearest towers.' },
    fetch: { name: 'Fetch', warn: 'Somebody has struck the tinderbox.' },
    apron: { name: 'The Witch\'s Apron' },
  },
  enemy: {
    copenhagen: { runner: 'Harbour Nisse', soldier: 'Tin Soldier', shieldbearer: 'Plate Bearer', flyer: 'Wild Swan', brute: 'Bridge Troll' },
  },
  enemyCodex: {
    copenhagen: {
      runner: 'Small, quick, in a red cap. It was promised porridge with butter on, and there was no butter.',
      soldier: 'Cast from an old tin spoon, twenty-five to the box. Steadfast, which is to say it does not stop.',
      shieldbearer: 'Armoured: it walks behind a dinner plate of the good blue-and-white. Sunder it, or bring Arcane.',
      flyer: 'Warded. One of eleven brothers, flying straight over the canal, the old town and the bicycles. Only towers that reach the air can touch it.',
      brute: 'It lived under a bridge until the bridge was listed. Slow, and in no mood.',
    },
  },
  egg: {
    copenhagen: {
      cygnet: { name: 'The Ugly Duckling', note: 'One grey one among the white ones. It will be along in the spring.' },
      pea: { name: 'The Pea', note: 'A single pea. Somebody upstairs has not slept a wink.' },
      bike: { name: 'The Bicycle in the Harbour', note: 'There is always one. Nobody saw it go in, and nobody is going in after it.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        lightsOut: 'Lights Out: every {every} s, after {telegraph} s of warning, every tower sees {less_rangeMul}% less far for {duration} s, and {longer} s longer each time, up to {most} s. It ends when he does.',
        toss: 'Toss: every {every} s he throws the {count} nearest towers within {range} tiles in the air for {stun} s. Keep the hard hitters a step back from the road.',
        fetch: 'Fetch: at {at} health he bounds {tiles} tiles past every slow. Freeze, stun or shove him during the {telegraph} s warning and he stays.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the apron lies at the Round Tower's door, and the yard has no such door.
        apron: 'The Witch\'s Apron stays in Copenhagen. It lies on the road by the Round Tower, where he sits on it for 5 s and takes ×1.5; this yard has no apron.',
      },
    },
  },
  track: { 'copenhagen-calm': "The Merchants' Harbour" },
  ui: { stageEvent: { rushHour: 'Bicycle bells. Rush hour is coming: nobody on foot will cross the cycle lane.' } },
} as const;
