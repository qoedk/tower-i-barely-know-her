# Teaser credits

*Tower… I Barely Know Her!* teaser, 61 s, 1920×1080 and a 1080×1920 cut. Storyboard: `STORYBOARD.md`.
A frame every two seconds: `contact-sheet.jpg`.

| Part | Source |
|---|---|
| Picture | The shipped game, rendered offline frame by frame from the production build by `tools/promo/capture.mjs`. No footage, art or effects from anywhere else; the only things added are the captions, the place names and the end card |
| Captions and end card | Set in Jost (Indestructible Type, SIL Open Font License 1.1, bundled through `@fontsource/jost`), in the game's own panel style |
| Music | The game's menu theme, `public/audio/menu-theme.mp3` (generated for the game with ElevenLabs Music, logged in `docs/SPEND.md`) |
| Effects | Eleven of the game's own synthesised sounds, rendered through `src/audio/offline.ts` |
| Narration | ElevenLabs text to speech, model `eleven_v4`, library voice "Cherine Hani – Warm Storyteller" (voice id `eiNgkRczHJmif3gxSoyz`). One call, 445 characters, two takes (the tool's default), 908 credits; the second take is used: `tools/promo/assets/narration.mp3`. A synthetic voice, not a recording of a person reading for this project |
| Edit and mix | ffmpeg 6.1: H.264 + AAC, yuv420p, faststart; −16.0 LUFS integrated, true peak −1.5 dBTP |

Not used: Suno, any generated image or video, any stock footage or stock sound.

The narration was cut at its pauses by measurement (nobody building this could listen to it), so the first
thing to check by ear is that each spoken line lands on its caption.
