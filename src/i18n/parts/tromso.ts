/**
 * Strings owned by the 'tromso' work package. Deep-merged into `en` by src/i18n/en.ts.
 * The world is named and ordered but not built (decision 55): until it is, the map and the codex need only its name
 * and title, and the Sound Test the name of its procedural bed. Its builder adds the rest.
 */
export const tromsoStrings = {
  world: {
    tromso: { name: 'Tromsø', title: 'The City Under the Lights' },
  },
  track: { 'tromso-calm': 'The City Under the Lights' },
} as const;
