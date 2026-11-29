# Responsiveness and mobile pass

The audit of v1.4.0 at twelve window sizes, the problems it found (with the file each one lives in), and the
releases that fix them. Decision 40 onwards in `docs/DECISIONS.md` records the judgement calls.

## How it was measured

Every screen (title, map, briefing, a Greece stage while preparing, in a wave, with a tower's panel open, with the
group panel open, at the fork, with a boss on the road, and the Training Ground) was opened in Chromium at:

| Kind | Sizes (CSS pixels) |
|---|---|
| Phone upright | 360×640, 390×844, 412×915 (the owner's phone) |
| Phone on its side | 740×360, 915×412 |
| Tablet | 768×1024, 1024×768, 1366×1024 |
| Laptop and desktop | 1280×720, 1366×768, 1920×1080, 3440×1440 |

For each, a screenshot and four measurements: the island's box on the screen, how many road and building tiles lie
under a piece of interface, every button smaller than 44 by 44, and anything that runs off the screen.

## What was wrong

### Touch and the browser (fixed in v1.4.1)

| # | Problem | File |
|---|---|---|
| 1 | One finger could not drag a zoomed view: only two fingers panned, so after a pinch the view was stuck where the pinch left it | `src/app/session.ts` (`bind`) |
| 2 | A pinch zoomed about the middle of the screen, not about the fingers, so what was pinched slid away | `src/render/stage.ts` (`zoomBy`) |
| 3 | A tap had to stay within 8 px, the mouse's allowance: a fingertip that rolled lost its tap | `src/app/session.ts` |
| 4 | A finger that slid from the island onto a bar was dropped mid-drag (no pointer capture) | `src/app/session.ts` |
| 5 | The finger left down after a pinch could count as a tap when lifted | `src/app/session.ts` |
| 6 | iOS Safari's own pinch and double-tap zoom were not refused (`gesturestart`, `dblclick`) | `src/app/session.ts` |
| 7 | Buttons kept their hover lift after a tap on a touch screen, and gave nothing under the finger | `src/ui/styles.css`, `src/ui/screens.css` |
| 8 | The stage only heard `resize`: a mobile toolbar sliding away, or a phone turned over, could leave the picture the wrong size | `src/app/session.ts`, `src/app/game.ts` |
| 9 | Panels were sized in `vh`, which on iOS Safari is the screen with the toolbar hidden: the bottom of a tall card sat under the toolbar | `src/ui/*.css` |
| 10 | Only the top and bottom safe areas were respected. On a phone on its side the notch covered the left or right end of both bars | `src/ui/styles.css`, `src/ui/screens.css`, `src/ui/training.css` |
| 11 | The camera framed the island without knowing about safe areas, so with a home bar the island sat under the bars | `src/render/stage.ts` (`pads`) |
| 12 | Sound on iOS: the unlock listened for the start of a touch, which iOS does not count as a gesture, and did not lift the "interrupted" state after a call | `src/audio/index.ts`, `src/audio/engine.ts` |
| 13 | A lost WebGL context (a phone short of memory) left a frozen picture with the battle running on behind it | `src/render/stage.ts`, `src/app/session.ts` |
| 14 | The installed app was locked to landscape, although the game is laid out for an upright phone | `public/manifest.webmanifest` |
| 15 | Kanagawa's impossible mooring frame did not close on an upright screen | `src/render/worlds/kanagawa.ts` |
| 16 | The arrow keys were dealt their tile directions one at a time, which near some camera angles gives two keys the same direction | `src/app/session.ts` (`moveCursor`) |

### Space and layout (v1.5.0)

| # | Problem | Where it shows | File |
|---|---|---|---|
| 17 | A phone on its side gets the smallest island of any screen: bars above and below leave it 216 of 412 px, and it is drawn 347 px wide in a 915 px window | 915×412, 740×360 | `src/render/stage.ts` (`pads`), `src/ui/screens.css` |
| 18 | The Favour bar lies over the left end of the tower bar (the Marshal's button is half hidden) | 915×412, 740×360, 768×1024 | `src/ui/screens.css` (`.bars`) |
| 19 | The tower bar scrolls sideways with no hint: the tenth tower is cut in half | 768×1024, 740×360 | `src/ui/screens.css` (`.towerbar`) |
| 20 | The selected tower's sheet covers 105 to 142 road and building tiles; the group panel covers 141 to 193 | upright phones | `src/ui/screens.css` (`.tpanel`) |
| 21 | The opening notice lies over the top of the island | 360×640 | `src/ui/screens.css` (`.banner`) |
| 22 | The top bar takes two rows (114 px) on an upright phone, and the settings cog duplicates what the pause menu offers | upright phones | `src/ui/Hud.tsx`, `src/ui/screens.css` |
| 23 | The group panel is cut off at its sixth row with no sign that it scrolls | 915×412, 740×360 | `src/ui/screens.css` |
| 24 | The pause menu touches the top and bottom of the screen | 915×412, 740×360 | `src/ui/screens.css` |
| 25 | The title's name lies across the island behind it | 768×1024 | `src/ui/screens.css` (`.title`) |
| 26 | Margins are fixed numbers in the camera code, not the measured bars, so every change to a bar needs a matching edit there | all | `src/render/stage.ts` (`pads`) |
| 27 | On 3440×1440 the interface keeps its 15 px type and hugs the far corners, a long way from the island | ultrawide | `src/ui/styles.css` |

### Hit areas and accessibility (v1.5.0)

| # | Problem | File |
|---|---|---|
| 28 | The Endless switch is 40 by 36 (44 by 36 on a desktop) | `src/ui/screens.css` (`.endless-switch`) |
| 29 | "Select all", "Deselect", the scope switch and the six target buttons in the group panel are 40 high | `src/ui/screens.css` (`.tpanel .head .all`, `.gpanel .pick`) |

### Performance (v1.5.1)

| # | Problem | File |
|---|---|---|
| 30 | A phone was drawn as coarsely as a desktop window: 1 device pixel per CSS pixel on the low tier (which "auto" picks for any phone with four cores or fewer) and 1.5 on medium, on screens of 2.6 and more | `src/render/fx/ctx.ts`, `src/render/stage.ts` |
| 31 | Nothing adapted: a phone that could not keep up at its tier simply ran slowly | `src/app/session.ts` |
| 32 | A paused stage drew every frame | `src/app/session.ts` |

The stress scene (40 towers, 150 enemies) on a 412×915 screen, Chromium's main thread slowed four times, software
GL (so the figures compare one setting with another; they are not a phone's frame rate):

| Drawn at | Pixels | Mean frame |
|---|---|---|
| 1 (old low) | 0.38 million | 42 ms |
| 1.5 (old medium, new low) | 0.85 million | 52 ms |
| 2 (old high, new medium) | 1.51 million | 74 ms |
| 2.625 (new high) | 2.6 million | 93 ms |
| "auto", after adapting to 60% | 0.38 million | 33 ms |

Draw calls peak at 37 (budget 150). Unthrottled at 2 the same scene takes 34 ms here.

## After v1.5.0

The same audit, run again (`node tools/qa/responsive.mjs`):

| Finding | Before | After |
|---|---|---|
| Island on a phone on its side | 232 px of height to stand in at 915×412 | 342 px: tiles 47% larger (about 50% at 740×360) |
| Controls under 44 by 44 | 1 to 10 on every stage screen | none at any size |
| Tiles under the group panel, upright phone | 141 (412×915), 171 (390×844) | 43, 94: the island steps up as far as the top bar lets it |
| The selected tower under its own panel | often | never: the island steps aside until it is 44 px clear |
| Tower bar | scrolled, tenth tower cut, at 768×1024 and 740×360 | all ten whole at every size, 568×320 included |
| Favour bar | over the tower bar at three sizes; the Marshal outside it on desktops | apart from the towers, all five buttons inside |

Still as it was, on purpose or for later:

- **360×640 with many towers selected**: the group panel still covers most of the island (192 tiles). There is no
  free height to step into on a screen that short, and the panel's fixed boxes cannot shrink (decision 35).
- **The fork dialog** covers the island at every size. It is a choice that stops play, and says so.
- **The Training Ground on a phone on its side** keeps bars along the top and bottom (decision 41).
- **One selected tower on an upright phone**: its sheet still covers ground (105 tiles at 412×915), but not the
  tower, and nothing is being placed while it is open.

## What could not be checked here

There is no phone, no tablet and no Safari on iOS in this build environment, only desktop browser engines given a
phone's window, touch events and pixel density. Each release note lists what was left to a real device.
