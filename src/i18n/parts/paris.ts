/**
 * Strings owned by the 'paris' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (docs/WORLDS.md, "The cities"): until it is, the map and the codex
 * need only its name and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const parisStrings = {
  world: {
    paris: { name: 'Paris', title: 'The Lamplit Quays' },
  },
  track: { 'paris-calm': 'The Lamplit Quays' },
} as const;
