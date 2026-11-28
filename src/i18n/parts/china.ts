/** Strings owned by the 'china' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const chinaStrings = {
  world: {
    china: {
      name: 'Ancient China', title: 'The Mist Terraces',
      blurb: 'Karst peaks in mist, paddies like stacked mirrors, and two gates that take turns.',
      her: 'A slender pagoda',
      path: 'West and east gates alternate. Both roads cross the zigzag bridge and pass the moon gate.',
      shrugsOff: 'Shrugs off Storm', fears: 'Fears Tide',
    },
  },
  boss: {
    terracottaGeneral: {
      name: 'The Terracotta General', epithet: 'Fired once. Never forgot it.',
      ability: 'Formation: clay soldiers within 3 tiles take 40% less damage. Destroyed, he re-forms once at 30% health.',
      counter: 'Soak or freeze him as he falls and he stays down. Pick off his escort from outside the formation.',
    },
    nian: {
      name: 'The Nian', epithet: 'Afraid of exactly three things.',
      ability: 'Dread: towers within 3 tiles attack 30% slower.',
      counter: 'A bell or a Catapult impact stuns him for a second. Set him alight and the Dread lifts.',
    },
  },
  enemy: {
    china: { runner: 'Lantern Imp', soldier: 'Clay Spearman', shieldbearer: 'Clay Tower-Shield', flyer: 'Lantern Wisp', brute: 'Clay Colossus' },
  },
  egg: {
    china: {
      rabbit: { name: 'The Moon Rabbit', note: 'Only when the moon stands in the garden gate.' },
      koi: { name: 'The Pale Koi', note: 'One among the red ones, and shy.' },
      dumpling: { name: 'The Lantern That Is Not', note: 'On inspection, a dumpling.' },
    },
  },
  ability: {
    formation: 'Formation', reform: 'Re-forming', dread: 'Dread', flinch: 'Flinch',
  },
} as const;
