# Decisions

Judgement calls made during the build, newest last. Format: what, why, what else was considered.

1. **Copyright holder is "Rob (qoedk)".** The GitHub account has no public display name (`gh api user` returns null), so the local git name plus the login is used. Considered: login alone.
2. **Node 22 pinned in `.nvmrc`.** It is the LTS line installed on the owner's machine and all tooling supports it; pinning what is installed keeps local and CI identical. Considered: Node 24, which would need an install outside this folder.
3. **Deploy workflow re-runs the fast verify steps itself** rather than waiting on the CI workflow, so a push to `main` deploys in one pipeline and still cannot publish a failing build. The live smoke test runs as the final deploy job.
4. **Default Playwright project is Chromium; Firefox and WebKit run with `E2E_ALL_BROWSERS=1`.** Keeps `verify` and CI fast, as §19.4 asks for Chromium in CI; the three-browser run is part of Phase 6 and the handover evidence.
5. **Subagents, not scripted workflows, for the fan-out.** The brief makes subagents the default and workflows optional; subagents with owned file sets and worktrees cover every fan-out here with less orchestration overhead. Considered: workflows for the six world builds.
