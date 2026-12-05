---
paths:
  - "src/render/**"
  - "tools/perf/**"
---

# Rendering

The renderer reads a `Sim` and reacts to its events; it never decides anything. `StageView` (`src/render/stage.ts`) builds a stage's view.

- **Draw calls are the budget**: 150 in the stress scene (`tools/perf/budgets.ts`). Static geometry is built once with `Geo` (`src/render/geo.ts`), which bakes the three-tone shading into vertex colours: one `Geo` is one draw call.
- **The camera is fixed orthographic isometric.** The +z face of a box is screen-left (base tone), the +x face screen-right (dark tone); -x and -z faces are never seen.
- **One `WebGLRenderer` per canvas** for the life of the page; a `StageView` disposes everything else it made when its stage closes. `bun run perf --cycles 10` opens and closes stages and reports leaks; `bun run perf` checks the budgets.
- **Frozen contracts**: `TowerModel` (`src/render/towers/types.ts`), `WorldArt` (`src/render/worlds/types.ts`), `BossModel` (`src/render/bosses/index.ts`), `Skin` (`src/render/enemies.ts`).

## `src/render/fx/`

- `batch.ts`: a `Batch` holds many separately posable objects in one mesh; each tile column, prop and tower is a vertex run with a pivot, and posing one rewrites only its run. Objects the player must see behind (a deck over a boss, ground over a hovered tile) move to a translucent twin by swapping index ranges.
- `pool.ts`, `shapes.ts`: `ShapePool` draws every small moving thing (arrows, stones, sparks, rings, status glyphs) as instanced meshes refilled each frame.
- `figures.ts`: instanced enemy figurines, articulated bosses, shadows, health bars, status marks, death scenes. `towers.ts`: every tower in two draw calls, with eased poses for placing, upgrading, firing and selling.
- `effects.ts`, `bosses.ts`: particles, lightning, spells, and one registration per boss or stage-event `fx` name via `registerFx`. Until registered, an `fx` with `x2 > 0` draws a generic ring. `numbers.ts` is the optional damage-number layer.
- `assembly.ts`: the block-by-block build and collapse of a stage as pure pose functions of time; skipped under reduced motion.
- `sky.ts`: a CSS gradient behind the transparent canvas with up to four parallax layers of CSS shapes; no draw calls.
- `ctx.ts`: quality tiers (pixel-ratio cap, particle counts); Auto picks from core count and screen size (`autoQuality` in `src/app/session.ts`).

Motion is slow and eased; reduced motion (`settings.reducedMotion`) holds decoration, the sky and the assembly still.
