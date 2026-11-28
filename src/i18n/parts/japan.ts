/** Strings owned by the 'japan' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const japanStrings = {
  world: {
    japan: {
      name: 'Feudal Japan', title: 'The Castle of Falling Petals',
      blurb: 'A white keep at dusk, cherry trees shedding, and a road that winds all the way round before it arrives.',
      her: 'The keep itself',
      path: 'One long clockwise spiral around the castle base.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Frost',
    },
  },
  boss: {
    ronin: {
      name: 'The Masked R\u014dnin', epithet: 'Between jobs.',
      ability: 'Parry: for 2 s in every 6 he takes a stance and deflects every Physical projectile.',
      counter: 'Elemental and Arcane damage still land. Hold Physical fire until the blades drop.',
    },
    gashadokuro: {
      name: 'Gashadokuro, the Starving Giant', epithet: 'Assembled from everyone who lost here before you.',
      ability: 'At 66% and 33% health he collapses into a bone pile for 5 s while 10 skeletal Ashigaru climb out.',
      counter: 'The pile takes double damage: unleash everything, and keep something back for the skeletons.',
    },
  },
  enemy: {
    japan: { runner: 'Shinobi Shade', soldier: 'Ashigaru', shieldbearer: 'Tate Bearer', flyer: 'Crow Tengu', brute: 'Oni Bruiser' },
  },
  egg: {
    japan: {
      tanuki: { name: 'The Hollow Tanuki', note: 'Pon.' },
      butterfly: { name: 'The Blue Butterfly', note: 'One, among all that pink.' },
      daruma: { name: 'The One-Eyed Daruma', note: 'It was waiting for somebody to finish the job.' },
    },
  },
  ability: {
    parry: 'Parry', bonePile: 'Bone pile',
  },
} as const;
