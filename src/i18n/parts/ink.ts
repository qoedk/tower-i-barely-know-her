/** Strings for the Ink Mountains, a bonus stage (DECISIONS 38). Deep-merged into `en`. */
export const inkStrings = {
  world: {
    ink: {
      name: 'The Ink Mountains', title: 'Mostly Left Blank, on Purpose',
      blurb: 'Peaks, pines and a great deal of paper with nothing on it. The mist is the unpainted part. The dragon is only passing through, and is on Her side.',
      her: 'A slender pagoda on the highest rock, with one lantern lit',
      path: 'Along the shore from the landing, up the pine col, back along the terrace, over the zigzag bridge and round the crag.',
      shrugsOff: 'Shrugs off Tide', fears: 'Fears Storm',
    },
  },
  boss: {
    inkstoneTortoise: {
      name: 'The Inkstone Tortoise', epithet: 'It carries the ink. Not carefully.',
      ability: 'Spilled ink: every 11 s it tips a blot onto the road ahead. Towers standing in the blot see a little over half as far until it dries, 5 s later.',
      counter: 'It takes a second and a half to tip. Freeze, stun or shove it and the ink stays put. Build either side of the road, not all in one place.',
    },
    mistElder: {
      name: 'The Mist Elder', epithet: 'Older than the mountain. Vaguer, too.',
      ability: 'Into the mist: every 16 s it fades for two and a half seconds, takes almost no damage and steps out three tiles further on. Brush strokes: at two thirds and one third of its health it paints four foot soldiers behind itself.',
      counter: 'It gathers mist for two seconds first: spend your powers before or after, not during. A rewind fetches it back. Keep something for the soldiers.',
    },
  },
  enemy: {
    ink: { runner: 'Ink Imp', soldier: 'Brush-stroke Guard', shieldbearer: 'Stone Tortoise', flyer: 'Paper Crane', brute: 'Boulder Ogre' },
  },
  egg: {
    ink: {
      pearl: { name: "The Dragon's Pearl", note: 'Only its reflection. The dragon let you have that much.' },
      brush: { name: "The Painter's Brush", note: 'Still wet. Whoever it was has only stepped out.' },
      crane: { name: 'The Unpainted Crane', note: 'Nobody drew it. The paper simply left a gap that shape.' },
    },
  },
  ability: {
    inkSpill: { name: 'Spilled ink' }, mistWalk: { name: 'Into the mist' }, brushStrokes: { name: 'Brush strokes' },
  },
} as const;
