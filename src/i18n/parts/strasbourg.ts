/**
 * Strings owned by the 'strasbourg' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (decision 55): until it is, the map and the codex need only its name
 * and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const strasbourgStrings = {
  world: {
    strasbourg: { name: 'Strasbourg', title: 'The Red Spire' },
  },
  track: { 'strasbourg-calm': 'The Red Spire' },
} as const;
