/**
 * Strings owned by the 'milan' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Milan is the last of the six cities (.claude/rules/worlds-and-maps.md, "Real cities").
 */
export const milanStrings = {
  world: {
    milan: {
      name: 'Milan', title: 'The Marble Forest',
      blurb: 'A flat city under a pale sky, with the mountains somewhere behind the haze. A cathedral with more spires than anybody has finished counting, a glass arcade where the two best streets cross, a red-brick castle with a park behind it, an orange tram, canals along the south side, and out on the western edge a stadium where somebody has left a stage up.',
      event: {
        name: 'Fashion Week', warn: 'The runway lights are warming up. It is fashion week.', hit: 'Lights on. Nobody on the road will be hurried, or slowed.',
        note: 'From wave 2 the runway lights along the road come on for 9 s in every 33, after 4 s of warming up. While they are on, everybody on foot struts: 85% of their own pace, and no slow touches them and nothing hurries them. They can still be frozen, stunned, shoved and hurt. Pigeons do not do catwalks, and nobody tells anything with a title how to walk.',
      },
      her: 'The cathedral: a wide white-marble front with a stepped gable, and over the whole roof a forest of thin spires, the tallest in the middle',
      path: 'From the south bank of the canal over the iron footbridge, up to the glass arcade and north through it, along the back street and down past the castle gate, under the stadium\'s high walk, round the ramp tower and up it, back over the high walk and down its stair, along the tram street, then east through the arcade, across its own earlier road under the dome, and over the square to the cathedral.',
    },
  },
  boss: {
    runawayTram: {
      name: 'The Runaway Tram', epithet: 'Next stop, Her.',
      codex: 'An orange tram that left the depot without a driver and has been keeping to no timetable since. Armoured, and it does not leave its line for a shove. Every 9 seconds it rings its bell, stops, and the 4 walkers nearest it get on. Whoever is aboard is off the road, out of reach of every tower, and travelling at the speed of a tram. It seats 12.',
      counters: 'Its passengers get off where it is wrecked, with the health they got on with, or two tiles short of Her if it gets that far. So wreck it early, with few aboard and a long road still ahead of them. Freeze or stun it while the bell is ringing and the doors stay shut. Arcane goes through the Armour.',
      counter: 'Armour, and no shove moves it. Every 9 s, after 2 s of bell, the 4 nearest walkers within 2.2 tiles get on (12 seats): nothing can reach them while they ride. They get off where it is wrecked, or 2 tiles short of Her. Freeze or stun it during the bell and nobody boards. Wreck it early.',
    },
    oldSerpent: {
      name: 'The Serpent of the Old Arms', epithet: 'It has had its mouth full for seven hundred years.',
      codex: 'The great blue serpent off the city\'s old coat of arms, crown and all, down off the wall at last. Warded, and far too long to shove. Every 9 seconds it swallows the walker nearest it, whole, and 4% of its health comes back; it is not fussy about whose side they are on. And it goes by its tongue: under the dome of the arcade, where the road crosses itself, it stops for 3 seconds to taste the air.',
      counters: 'The first time it stops at the crossing, freeze it, stun it, turn it back with a rewind, or take a twentieth of its health off in those 3 seconds: it loses the scent and goes the long way round. Leave it in peace and it takes the short way, straight on for the cathedral. The second time it stops there, freeze, stun or rewind it and it takes the wrong turning: round the castle and the stadium all over again. Build at the crossing. Physical harm goes through its Ward and Arcane does half; and keep its escort dead, because a hungry serpent mends nothing.',
      counter: 'Ward: Arcane does half, Physical half as much again. No shove moves it. Every 9 s it swallows the nearest walker within 2.5 tiles and mends 4%. At the arcade\'s crossing it stops 3 s to taste the air. First visit: freeze, stun or rewind it, or take 5% of its health off, or it takes the short cut to the cathedral. Second visit: freeze, stun or rewind it and it goes round the castle and the stadium again. Build at the crossing.',
    },
  },
  ability: {
    allAboard: { name: 'All Aboard', warn: 'Its bell is ringing. The doors are about to open.' },
    swallow: { name: 'Swallow', warn: 'It is eyeing the nearest walker.' },
    crossroads: { name: 'The Crossroads', warn: 'It has stopped under the dome to taste the air.' },
  },
  enemy: {
    milan: { runner: 'Espresso Runner', soldier: 'Mannequin', shieldbearer: 'Portfolio Bearer', flyer: 'Piazza Pigeon', brute: 'Lump of Fog' },
  },
  enemyCodex: {
    milan: {
      runner: 'Small and quick. It has had four, standing at the bar, and would like a fifth.',
      soldier: 'It walked out of a shop window on the best street in town and has not blinked since.',
      shieldbearer: 'Armoured: it walks behind a portfolio a metre across. The work inside is, it says, not ready to be seen. Sunder it, or bring Arcane.',
      flyer: 'Warded. It flies straight over the canal, the tram street and the arcade. It has been fed by visitors all its life and fears nothing. Only towers that reach the air can touch it.',
      brute: 'A piece of the fog off the plain, thick enough to lean on. Slow, and nobody can say quite where it ends.',
    },
  },
  egg: {
    milan: {
      bracelet: { name: 'The Friendship Bracelet', note: 'Thirteen beads on a bit of elastic, the kind that gets traded at the stadium gate. Two nights in July, and the place has not been as loud since.' },
      heel: { name: 'The Lucky Heel', note: 'A piece of the arcade floor with the bull on it, worn to a hollow where people turn three times on one heel for luck. The bull has not had any.' },
      panettone: { name: 'The Panettone', note: 'Tall, domed, and in a box with a ribbon. Somebody was given it, and somebody means to give it to somebody else.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        allAboard: 'All Aboard: every {every} s the {count} nearest walkers within {range} tiles get on ({seats} seats), out of all reach until it is wrecked. Stun it and none board.',
        swallow: 'Swallow: every {every} s it eats the nearest walker within {range} tiles and mends {pct_heal}% of its health. Nobody in reach, nothing mended.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the crossing is where Milan's road meets itself, and the yard's road never does.
        crossroads: 'The Crossroads stays in Milan: it is where the road crosses itself under the arcade\'s dome, and this yard\'s road never does.',
      },
    },
  },
  track: { 'milan-calm': 'The Marble Forest' },
  ui: { stageEvent: { fashionWeek: 'The runway lights are warming up: while they are on, nobody on foot can be slowed or hurried.' } },
} as const;
