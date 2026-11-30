/**
 * Strings owned by the 'copenhagen' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (docs/WORLDS.md, "The cities"): until it is, the map and the codex
 * need only its name and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const copenhagenStrings = {
  world: {
    copenhagen: { name: 'Copenhagen', title: "The Merchants' Harbour" },
  },
  track: { 'copenhagen-calm': "The Merchants' Harbour" },
} as const;
