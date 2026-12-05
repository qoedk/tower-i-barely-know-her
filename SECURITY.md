# Security

The game is a static site. It has no backend, makes no network requests other than for its own files, sets no
cookies and collects nothing. Saves live in the browser's own storage on the player's device.

## Supported versions

Only the latest release, which is the version deployed at https://qoedk.github.io/tower-i-barely-know-her/.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting instead: on the repository page choose
**Security**, then **Report a vulnerability**. You should hear back within a week.

Things worth reporting include a way to run script from a crafted save file, a dependency with a known flaw that
reaches the shipped bundle, or a secret that has found its way into the repository or its history.

## Secrets

API keys for asset generation are used only by the scripts in `tools/` on a developer's machine and are read from
`.env`, which is never committed. `bun run check:secrets` scans the tree, and CI scans the whole history.
