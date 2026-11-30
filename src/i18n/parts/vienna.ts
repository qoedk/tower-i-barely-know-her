/**
 * Strings owned by the 'vienna' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (docs/WORLDS.md, "The cities"): until it is, the map and the codex
 * need only its name and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const viennaStrings = {
  world: {
    vienna: { name: 'Vienna', title: 'The Chevron Roof' },
  },
  track: { 'vienna-calm': 'The Chevron Roof' },
} as const;
