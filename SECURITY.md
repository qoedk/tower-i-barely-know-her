# Security

The game runs as a static site. Its code sets no cookies and uses no analytics, advertising, fingerprinting,
location requests or IP logging. It requests its own game files. [GitHub Pages logs visitor IP addresses for
security](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

Production pages set a [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
that restricts connections, workers and external scripts to the same origin. It allows one inline script by
hash to register the offline worker. Native form submissions and inline event handlers are disabled.
The page uses [no-referrer](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy).
Font requests can carry the address of the static stylesheet on the same host. The policy does not isolate
other websites on the same origin or protect an unlocked device.

## Profiles and exports

Local slots are readable. Anyone sharing that browser profile can see the game progress and any optional
nickname. Browser storage holds settings, game progress, local backups and run history. The service worker
stores public game assets for offline play. Clearing site data can remove all of these. Other pages on the
[same origin](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) can access
browser storage. Use a separate browser profile on a shared device.

**JSON exports are readable.** They include progress, any nickname, dates and settings. Keep copies private
and back up before importing or resetting a profile.

## Encrypted drive saves

Use [the recovery guide](docs/CLOUD-SAVES.md) for a forgotten password, replacement key or lost file.
The game has no account, email confirmation, reset service or recovery backdoor. Your file and either its game
password or its recovery key unlock the save locally. Keep a separate encrypted backup. Keep the key away from
the file and never give either secret to a support contact.

The [worker](src/save/drive/worker.ts) uses the bundled libsodium library with Argon2id and XChaCha20-Poly1305.
The game checks both new ways to open a file before switching. Password changes create fresh keys and a new file.
Previous files and provider history remain accessible with the previous secrets. Use a unique game passphrase.
An attacker with a copy can try guesses offline.

[Protected sessions](src/save/drive/session.ts) use an in-memory profile, separate from browser slots. Changing to
a drive save leaves any previous readable copies intact. Direct updates are optional and limited to one selected
file for this tab. The browser does not tell the game whether a provider has finished syncing. Providers handle
your network address, account and file metadata under their own policies. A compromised device or page can
expose an unlocked session. Tests with disposable files are described in [the review](docs/qa/REVIEW-2026-12-27.md).
The format and implementation have not had an independent security audit.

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
