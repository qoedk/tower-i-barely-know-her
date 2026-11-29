/** Strings for the bonus stage (the Impossible Stair, v1.2) and for bonus stages in general. Deep-merged into `en`. */
export const paradoxStrings = {
  world: {
    paradox: {
      name: 'The Impossible Stair', title: 'A Study in Going Up',
      blurb: 'Paper, pencil and a staircase that climbs all the way round to where it began. The doors are worse. She says the view is lovely, wherever it is.',
      her: 'A belvedere whose upper floor disagrees with the lower one',
      path: 'Three short roads joined by two pairs of doors, once round the endless stair, then along the rampart.',
      shrugsOff: 'Shrugs off Frost', fears: 'Fears Sun',
    },
  },
  boss: {
    doorman: {
      name: 'The Doorman', epithet: 'He holds it open. Mostly for himself.',
      ability: 'Pocket door: at 70% and 40% health he opens a door of his own and steps out five tiles further on.',
      counter: 'The door takes a second and a half to open. Freeze, stun or shove him and it shuts. A rewind brings him back through.',
    },
    vanishingPoint: {
      name: 'The Vanishing Point', epithet: 'Nearer than it looks.',
      ability: 'Two places: at half health it becomes two bodies, on purpose, each a little smaller, and both must fall. Up is down: every 13 s, towers on high ground see half as far for 4 s.',
      counter: 'Splash and chains hurt both halves at once. Do not lean on the high ground alone.',
    },
  },
  enemy: {
    paradox: { runner: 'Tile Lizard', soldier: 'Faceless Pawn', shieldbearer: 'Walking Door', flyer: 'Paper Bird', brute: 'Curl-up' },
  },
  egg: {
    paradox: {
      contrary: { name: 'The Contrary Walker', note: 'Everyone on that stair is going up. This one is also going up.' },
      skyDoor: { name: 'The Door to Somewhere Else', note: 'A different afternoon. It shut again before you could ask.' },
      tinyTower: { name: 'The Smallest Tower', note: 'It tessellates. She is flattered.' },
    },
  },
  ability: {
    pocketDoor: { name: 'Pocket door' }, twoPlaces: { name: 'Two places' }, upsideDown: { name: 'Up is down' },
  },
  ui: {
    map: {
      bonusHeading: 'Off the map',
      bonus: 'Bonus stage',
      bonusOpen: 'Open {name}, a bonus stage: {title}',
      bonusLocked: 'Clear {world} to find it',
      bonusNote: 'Nothing here counts towards the seven shores.',
      bestTime: 'Best on {difficulty}: {time}',
    },
    briefing: {
      bonusNote: 'A bonus stage. Its stars and best times are kept for their own sake: no XP, and nothing here counts towards the campaign.',
      doors: 'Doors',
      doorsNote: 'A door marked with a disc leads to the other disc; a lozenge leads to the other lozenge. Point at a door to see where it goes.',
    },
    results: {
      bonusNote: 'A bonus stage: no XP. She kept the time, though.',
      bestTime: 'Best time',
      newBest: 'a new best',
      bonus: 'A door has appeared: {name}',
    },
    door: {
      sun: 'Sun door', moon: 'Moon door',
      goesIn: '{mark}: walkers go in here and come out at the other {mark}.',
      comesOut: '{mark}: walkers who went in at the other {mark} come out here.',
    },
    caption: { door: '[a door closes somewhere else]' },
  },
} as const;
