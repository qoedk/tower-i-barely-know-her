/**
 * Strings owned by the 'hamburg' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (decision 55): until it is, the map and the codex need only its name
 * and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const hamburgStrings = {
  world: {
    hamburg: { name: 'Hamburg', title: 'The Wave on the Warehouse' },
  },
  track: { 'hamburg-calm': 'The Wave on the Warehouse' },
} as const;
