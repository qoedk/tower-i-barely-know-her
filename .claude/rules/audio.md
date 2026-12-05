---
paths:
  - "src/audio/**"
  - "tools/audio/**"
  - "public/audio/**"
  - "docs/SPEND.md"
---

# Audio

The checks are numeric, so a change that matters to the ear goes to David to listen to.

- **Sound effects are synthesised** at play time, never sample files: a sound is a `Patch` of plain-record layers (`src/audio/types.ts` explains each field) built from `src/audio/synth.ts`.
- **Everything is in key.** Pitched layers give `note: [degree, octave]`, never a frequency. `MusicDirector` (`src/audio/director.ts`) reads each world's key, scale and tempo from `public/audio/manifest.json`. Each tower keeps its register (`REGISTER`, `src/audio/sounds/common.ts`).
- Sounds marked `quant: true` wait up to 60 ms for the next sixteenth note; interface sounds and the player's own actions are never delayed.
- Sound ids: `tower.<tower>.<fire|impact|upgrade|power>`, `tower.downgrade`, `enemy.<role>.death`, `boss.*`, `world.*`, `spell.*`, `champion.*`, `ui.*`. Sound Test names are in `src/i18n/parts/audio.ts`.

## Where things live

| What | File |
|---|---|
| Tower sounds | `src/audio/sounds/towers.ts` |
| Enemy and boss sounds | `src/audio/sounds/enemies.ts` |
| Interface, cadences, leak gong, stage events, spells, Champion | `src/audio/sounds/ui.ts` |
| Procedural bed timbres per world, intensity layers | `src/audio/sounds/worlds.ts` |
| Which event plays which sound (`FX`) and the fallbacks by tower family | `src/audio/mapping.ts` |
| Buses, per-family budgets (`FAMILY`), combat limiter (`COMBAT`), master chain | `src/audio/sfx.ts` |
| Duck depths, layer thresholds, quantise limit | `src/audio/director.ts` |
| Bed fades, tension, the beat, scenes | `src/audio/engine.ts` |
| Keys, scales, tempos and each recording's facts | `public/audio/manifest.json` |

A manifest entry with `"file": null` plays the procedural bed. Practice and bonus scenes are in `PRACTICE_SCENES`, outside `SCENE_IDS`: procedural only, no manifest entry.

## Paid generation

Music and images cost money and are capped; every paid call is a row in `docs/SPEND.md`.

- Music: `bun run audio:music` calls ElevenLabs. Start with `--dry-run` (plan and cost, nothing spent); `--only <track>` retakes one track; `--init` writes missing manifest entries for free. The script enforces the caps (24 generations, 45 minutes, 60% of the remaining allowance, one take and at most one retake, a retake only when an objective check fails, no retry after an API error). Keys come from `ENV_FILE` or `./.env` and are never printed.
- `bun run audio:process --only <id>` processes a file placed at `tools/audio/.raw/<id>.mp3` and checks it (about −23 LUFS, true peak at or below −2 dBTP, no silence over 8 s).
- A world ships on its procedural bed; a generated track for it is David's call.
- Images (PanelForge): 30 in total, never an automatic retry.
- Prompts (`tools/audio/prompts.ts` for music) describe qualities; never name a game, studio, artist or band.
