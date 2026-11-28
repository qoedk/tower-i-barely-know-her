/** Strings owned by the 'norse' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const norseStrings = {
  world: {
    norse: {
      name: 'Norse', title: 'The Frostfjord',
      blurb: 'One long road from the longship to Her. It passes itself twice, so one good tower can watch two stretches.',
      her: 'A tall timber stave tower with carved finials',
      shrugsOff: 'Shrugs off Frost', fears: 'Fears Sun',
      routes: { landing: 'Longship landing' },
    },
  },
  boss: {
    draugrJarl: {
      name: 'The Draugr Jarl', epithet: 'Dead, and still chairing the meeting.',
      ability: 'Shield Wall: every 10 s, enemies within 3 tiles gain Armour for 4 s.',
      counter: 'Arcane and Elemental damage ignore the wall. Hold Physical fire until it drops.',
    },
    hrimkaldr: {
      name: 'Hrímkaldr, the Frost Jötunn', epithet: 'Winter, with opinions.',
      ability: 'Immune to Frost. Blizzard: every 18 s, towers within 3 tiles of him freeze solid for 3 s.',
      counter: 'Tap a frozen tower to thaw it. Sun Prisms cannot be frozen and thaw towers within 2 tiles.',
    },
  },
  ability: {
    shieldWall: 'Shield Wall', blizzard: 'Blizzard',
  },
  enemy: {
    norse: { runner: 'Rime Wolf', soldier: 'Draugr Raider', shieldbearer: 'Shieldwall Draugr', flyer: 'Raven Shade', brute: 'Mountain Troll' },
  },
  egg: {
    norse: {
      troll: { name: 'The Boulder That Blinked', note: 'It opens its eyes when the aurora brightens, and only then.' },
      puffin: { name: 'The Unbothered Puffin', note: 'Sitting among the ravens as if it had always been one.' },
      rune: { name: 'The Friendly Runes', note: 'Nobody can read them, but they are plainly smiling.' },
    },
  },
} as const;
