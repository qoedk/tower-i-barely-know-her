/** Strings owned by the 'aztec' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const aztecStrings = {
  world: {
    aztec: {
      name: 'Aztec', title: 'The Floating Gardens',
      blurb: 'Two causeways cross the lake and meet at the plaza. The gardens are small, so every tile matters.',
      her: 'A stepped temple-tower with a twin stair',
      shrugsOff: 'Shrugs off Tide', fears: 'Fears Frost',
      routes: { north: 'North causeway', west: 'West causeway' },
    },
  },
  boss: {
    eagleCaptain: {
      name: 'The Eagle Captain', epithet: 'Morale is high. Suspiciously high.',
      ability: 'Rallying cry: every 12 s, enemies within 3 tiles move 30% faster for 4 s.',
      counter: 'Thin the escort before he calls, and keep slows on the crowd around him.',
    },
    jaguarColossus: {
      name: 'The Jaguar Colossus', epithet: 'A statue with somewhere to be.',
      ability: 'Armoured. Every 15 s it crouches for 1.5 s, then leaps 2.5 tiles. Its roar on landing clears slows from enemies within 3 tiles.',
      counter: 'A knockback, rewind or freeze during the crouch cancels the leap. Arcane breaks its armour.',
    },
  },
  ability: {
    rally: 'Rallying cry', leap: 'Leap', roar: 'Roar',
  },
  enemy: {
    aztec: { runner: 'Axolotl Dart', soldier: 'Obsidian Blade', shieldbearer: 'Feather Shield', flyer: 'Quetzal Wisp', brute: 'Stone Jaguar' },
  },
  egg: {
    aztec: {
      axolotl: { name: 'The Shy Axolotl', note: 'It lives under the garden and comes up for three seconds at a time.' },
      cacao: { name: 'The Odd Cob', note: 'One of the maize cobs was a cacao pod all along.' },
      disc: { name: 'The Stone That Sulked', note: 'One ring had turned the wrong way. You put it right.' },
    },
  },
} as const;
