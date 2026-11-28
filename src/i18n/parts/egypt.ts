/** Strings owned by the 'egypt' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const egyptStrings = {
  world: {
    egypt: {
      name: 'Egypt', title: 'The Gilded Delta',
      blurb: 'Sandstone causeways beside a turquoise river at dusk. The river splits your ground in two.',
      her: 'An obelisk-tower with a bright capstone',
      affinity: 'Shrugs off Sun. Fears Tide.',
    },
  },
  boss: {
    vizier: {
      name: 'The Unravelled Vizier', epithet: 'Forty centuries of paperwork, and still filing.',
      codex: 'An empty suit of bandages that has not noticed it is empty. At 60% and 30% health his wrappings unwind and six Scarab Skitters spill out.',
      counters: 'Keep something with splash near wherever he will cross those marks. A slow on the swarm buys the rest of your towers time.',
    },
    sphinx: {
      name: 'The Sphinx of Ash', epithet: 'She does not ask twice.',
      codex: 'Warded. Every 20 seconds she poses a riddle, and the three towers that have dealt the most damage are Silenced for 4 seconds, bound in ribbons of sand.',
      counters: 'Tap a silenced tower to free it at once. Physical damage breaks her Ward, and Tide is what the whole Delta fears.',
    },
  },
  ability: {
    unravel: { name: 'Unravel', warn: 'His wrappings are coming loose.' },
    riddle: { name: 'Riddle', warn: 'She is asking. Your best towers are about to be bound.' },
  },
  enemy: {
    egypt: { runner: 'Scarab Skitter', soldier: 'Tomb Guard', shieldbearer: 'Gilded Sentinel', flyer: 'Dust Falcon', brute: 'Crocolith' },
  },
  enemyCodex: {
    egypt: {
      runner: 'Small, quick and never alone.',
      soldier: 'It has guarded the same door for a very long time and would like a word with whoever moved the door.',
      shieldbearer: 'Armoured behind a great dull-gilt disc. Arcane cuts through it.',
      flyer: 'Warded, and it keeps to the air above the river. Only towers that reach the air can touch it.',
      brute: 'A stone crocodile. Slow, enormous and half as bothered by control as it should be.',
    },
  },
  egg: {
    egypt: {
      cat: { name: 'The Restless Cat', note: 'One of six identical statues is not entirely a statue.' },
      scarab: { name: 'The Diligent Scarab', note: 'It has been rolling that ball along that wall since before the wall.' },
      glyph: { name: 'A Familiar Glyph', note: 'Somebody carved a tiny defence tower into the wall. Somebody knew.' },
    },
  },
} as const;
