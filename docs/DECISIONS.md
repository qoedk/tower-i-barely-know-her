# Decisions

Judgement calls made during the build, newest last. Format: what, why, what else was considered.

1. **Copyright holder is "Rob (qoedk)".** The GitHub account has no public display name (`gh api user` returns null), so the local git name plus the login is used. Considered: login alone.
2. **Node 22 pinned in `.nvmrc`.** It is the LTS line installed on the owner's machine and all tooling supports it; pinning what is installed keeps local and CI identical. Considered: Node 24, which would need an install outside this folder.
3. **Deploy workflow re-runs the fast verify steps itself** rather than waiting on the CI workflow, so a push to `main` deploys in one pipeline and still cannot publish a failing build. The live smoke test runs as the final deploy job.
4. **Default Playwright project is Chromium; Firefox and WebKit run with `E2E_ALL_BROWSERS=1`.** Keeps `verify` and CI fast, as §19.4 asks for Chromium in CI; the three-browser run is part of Phase 6 and the handover evidence.
5. **Subagents, not scripted workflows, for the fan-out.** The brief makes subagents the default and workflows optional; subagents with owned file sets and worktrees cover every fan-out here with less orchestration overhead. Considered: workflows for the six world builds.
6. **GDD.md is written at release, from the game as built.** The brief is the design until then; a second design document written up front would only drift. Considered: writing it in Phase 1 as the table suggests.
7. **The sky is a CSS gradient behind a transparent canvas.** Gradients, the sun disc and slab clouds cost no draw calls and animate for free; boss entrances darken it with a CSS filter. Considered: a full-screen shader quad.
8. **Three-tone shading is baked into vertex colours** (one `Geo` = one draw call) rather than computed in a shader, which keeps every static mesh on a single shared material. Considered: the normal-based shader the brief also allows.
9. **Wave-boundary snapshots are taken both when a wave is cleared and when Play is pressed**, so towers built during a pause survive a reload. Both are wave-boundary states, as section 17 requires.
10. **Tide-style area attacks and auras resolve against enemies in range, not against path tiles.** It is equivalent for play and far simpler; the renderer draws the wave on the path.
