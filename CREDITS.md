# Credits

Which tool produced which asset. The game was built in one run with Claude Code.

| Asset | Made with | Notes |
|---|---|---|
| Code, game design as built, maps, waves, balance | Claude Code | From the brief in `docs/BRIEF.md`. |
| Towers, enemies, bosses, scenery | Claude Code | Built in code from primitive shapes with three.js. No model files. |
| Sound effects | Claude Code | Synthesised at run time with the Web Audio API (`src/audio/`). No samples. |
| Music beds in `public/audio/` | ElevenLabs Music | One bed per world and a menu theme. The prompt, model, date and measurements of every track are in `public/audio/manifest.json`. |
| App icons in `public/icons/` | Claude Code | Drawn by `tools/pwa/icons.mjs`. |
| Screenshots in `docs/screenshots/` | Claude Code | Captured from the game by `bun run screenshots` in headless Chromium. No generated images are used anywhere. |
| Typeface | Jost | By Owen Earl, SIL Open Font Licence 1.1, self-hosted through `@fontsource/jost`. |

The game uses three.js, Preact and signals, zod and [libsodium.js](public/libsodium-LICENSE.txt).
Vite, Vitest, Playwright, TypeScript, ESLint and Prettier support the build and tests.
See [package.json](package.json) and [bun.lock](bun.lock) for the version list.

Every name, shape and sound is original to this project.
