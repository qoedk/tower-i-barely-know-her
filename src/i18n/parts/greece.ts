/**
 * Strings owned by the 'greece' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Greece's names and epithets already live in en.ts; only keys that are new since the vertical slice are here.
 */
export const greeceStrings = {
  world: {
    greece: {
      blurb: 'White marble and pale sand on an Aegean gradient. One long S-curve, and a prized terrace inside it.',
      her: 'A round marble lighthouse-tower with a beacon',
      affinity: 'Nothing is shrugged off here, and nothing is feared.',
    },
  },
  boss: {
    minotaur: {
      codex: 'All horn and shoulder. Every 10 seconds he paws the ground, then sprints three tiles and ignores every slow on the way.',
      counters: 'A freeze, a stun or a knockback while he is pawing the ground cancels the charge.',
    },
    talos: {
      codex: 'A bronze automaton, Armoured. Every 12 seconds he kneels to vent heat and takes double damage. At half health his bronze glows: the Armour goes and he walks faster.',
      counters: 'Save your superpowers for the vent. Arcane cuts through the Armour while he still has it.',
    },
  },
  ability: {
    charge: { name: 'Charge', warn: 'He is pawing the ground.' },
    vent: { name: 'Vent', warn: 'He is kneeling to vent heat.' },
    enrage: { name: 'Glowing Bronze', warn: 'His bronze is starting to glow.' },
  },
  enemyCodex: {
    greece: {
      runner: 'Half goat, all hurry. Arrives in swarms.',
      soldier: 'Upright, spear in hand, in no particular rush. The baseline.',
      shieldbearer: 'Armoured behind a bronze disc. Sunder it, or bring Arcane.',
      flyer: 'Warded, and it ignores the path altogether. Only towers that reach the air can touch it.',
      brute: 'One eye, two tonnes, half as bothered by control as it should be.',
    },
  },
  egg: {
    greece: {
      owl: { name: 'The Olive Owl', note: 'It blinks now and then. It has seen your build and has thoughts.' },
      horse: { name: 'The Toy Horse', note: 'On wheels, behind a column, and definitely empty. Probably.' },
      amphora: { name: 'The Swimming Fish', note: 'One painted fish does a lap of its pot when it thinks nobody is looking.' },
    },
  },
} as const;
