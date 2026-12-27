# Encrypted saves on your own drive

**Available in 1.26.0.** Open [the game](https://qoedk.github.io/tower-i-barely-know-her/) and choose **Play**. You can play locally, create an encrypted `.towersave` file or open one. Your file identifies the game you want to play. There is no game username, email address, hosting account or login cookie.

The game reads and writes a file that you select. A service you already use, such as iCloud Drive, OneDrive or Google Drive, can sync it between devices. The game has no connection to your provider's account or API. A USB drive or a manual copy works too.

## Set up the first device

1. Choose **Set up a drive save**. Start a new game or protect a copy of the active local profile. To copy a different local profile, play that slot first, then open **Settings** from the map.
2. Enter a unique **game password** twice. A password manager can generate one. Use 15 to 256 characters. Paste is allowed. The game checks for obvious repeats, sequences and easy guesses on the device. Never enter your drive account password.
3. Save the **recovery key** separately, for example in a password manager or on paper. Enter all eight groups to confirm. The game shows it once. Anyone with the file and either secret can unlock the save.
4. Save **a new file** in a private folder that syncs. If you download a copy, move it into the folder and choose **Check saved file**. The game compares the actual bytes. Keep a second encrypted backup somewhere else.
5. Check the preview and choose **Play from this file**. Where available, you can allow automatic updates for the selected file for this tab. The game will ask again next session.

Making a protected copy leaves the original browser slot, any previous JSON exports and earlier downloads as they were. Local slots and JSON are readable. Before deleting the original, open the encrypted file on a second device and confirm that the progress is correct. Keep your backup.

## Play elsewhere

On the first device open **Drive save** in the pause menu or **Manage drive save** on the map. During a wave the checkpoint returns to the start of that wave. Planning edits can be captured directly. Use one device and tab at a time.

| What you see | What to do |
| --- | --- |
| Changes to save | Update the selected file if automatic updates are on. Otherwise save a new file or download a new copy and select it again to check it. |
| Latest checkpoint checked against the file | Choose **Lock and leave**. Wait for the drive client to finish uploading and for the other device to finish downloading. The game can verify local bytes only. |
| File changed, unavailable or busy | Keep this tab open. Save a separate encrypted copy. Compare progress in both files before choosing which one to continue. The game never merges two branches of progress. |
| Locked progress in this tab | Unlock pending changes and save them to a file. Closing or reloading this tab discards that temporary copy. |
| Encryption failed | Retry using the password or key while the tab is still open. Only a successfully encrypted checkpoint can survive locking. |

On the other device choose **Play → Open a drive save**, select the latest file, enter your password or use **Forgot password? Use recovery key**. Check the rank, stars and any saved wave. Continue the stage or play from the map. The game leaves that device's local slots alone.

[Direct file pickers](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker) work in some secure desktop browsers. A browser without those APIs, a temporary mobile copy or a refused permission uses manual file selection and download. If a cloud file is online only, make it available offline first. Browsers and mobile operating systems can discard tabs without warning. Save before closing or switching apps.

## Recover access or change a password

| What happened | How to recover |
| --- | --- |
| Forgot the username | Choose the file. A local nickname has no role in unlocking it. |
| Forgot the game password | Choose **Forgot password? Use recovery key**. Enter the key for that file. After unlocking, open **Manage drive save → Change password or replace key**. Use the recovery key again to authorise the change. |
| Lost the key or want a new password | Unlock with the current password. In the same menu, re-enter the password or key, set a password, confirm a fresh key and check the new file. Choose **Use the new file**. |
| Lost a device | Retrieve the synced file or backup. Sign the lost device out through your provider and change the game's password and key. Earlier copies remain readable with their original secrets. |
| Lost the file or access to the drive | Try the provider's recovery service, version history or your separate encrypted backup. A recovery key cannot reconstruct a missing file. |
| Lost both secrets | The game has no reset service or backdoor. Try an older backup for which you still have a matching password or key, or a remaining browser profile. |

The password and key are **alternative** ways to unlock a file. Either secret is enough on its own. Rotation changes the keys for the replacement file and future writes to it. It cannot revoke an older copy or delete a provider's version history.

## Privacy and trust

The small **Saves and privacy** notice is dismissible in memory. The game sets no cookies, uses no tracking, makes no location request and has no account, analytics, profile upload, IP logging or email service. It fetches its own static assets. [GitHub Pages logs visitor IP addresses for security](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). A provider can see its own account details, network addresses, filename, file size, changes and sharing settings. Use a local file and a trusted offline copy of the game if you need to avoid online sync.

| Inside the encrypted file | Left out |
| --- | --- |
| XP, stars, worlds, achievements, boosts, codex IDs, curiosities, lessons, bonus progress, aggregate counters and the latest safe checkpoint with its tower choices, automatic actions and reward ledger | Nickname, creation and export dates, slot number, play-by-play history, other players' profiles, device settings, file path, personal account details and debug fields |

Protected play uses a separate in-memory profile. The game locks after ten minutes without input, on a manual lock or on leaving the page. A timer may be suspended while the tab is hidden, so the game checks again on return. A pending encrypted snapshot can remain in the open tab. No file handles, drive passwords, recovery keys or unlocked drive profiles are written to browser storage. Browser password managers, download history, clipboard tools and the operating system are outside the game's control.

Encryption protects a closed file. A compromised device, extension or version of the game could observe a secret during use. The current site shares the `qoedk.github.io` [origin](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) with other projects. The game restricts scripts, forms and requests with its [page policy](../tools/pwa/plugin.ts) and disables drive access in the debug bridge, developer mode and frames. These controls cannot establish the trustworthiness of all code on the origin. Read [SECURITY.md](../SECURITY.md) for reporting and limitations.

## File format and implementation

- [Format v1](../src/save/drive/format.ts) limits the whole file to 256 KiB. A fixed header carries `TOWSAVE1`, preset 1, a fresh random 16-byte generation value, a 16-byte salt and two wrapped copies of a random 32-byte data key. Unknown formats and lengths fail before password derivation. No KDF parameters come from untrusted input.
- [The worker](../src/save/drive/worker.ts) uses the pinned [libsodium.js](https://github.com/jedisct1/libsodium.js) sumo build bundled with the game. [Argon2id v1.3](https://doc.libsodium.org/password_hashing/default_phf) derives a wrapping key from the NFC-normalised UTF-8 password using 64 MiB of memory and three operations. A separate random 32-byte recovery key wraps the same data key. A stolen file permits offline password guessing, so a strong unique password matters.
- [Authenticated encryption](../src/save/drive/cipher.ts) uses [XChaCha20-Poly1305](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction) with an independent random 24-byte nonce for each operation. Each wrap authenticates its role and the header prefix. The body authenticates the entire header, including both wraps, and contains a version, revision, parent and [allowlisted progress](../src/save/drive/progress.ts). The game reopens a new file both ways before offering it. It validates the checkpoint and map in a disposable profile before accepting it.
- Replacing credentials re-authenticates the current snapshot and generates a new header, salt, data key and recovery key. Only the encrypted payload refers to its parent. The worker clears key buffers where practical and is terminated on lock or cancellation. JavaScript cannot guarantee erasure of every memory copy.
- [Automatic updates](../src/save/drive/files.ts) require opt-in. The game takes a same-origin Web Lock, checks the current bytes, requests an [exclusive writable stream](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable), checks again before close and reads back after close. A failed or conflicting write stops automatic updates. Another computer or sync client can still change a file outside that lock. An authentic older file cannot be distinguished from an intentional restore without a trusted version service.
- A manual download is checked only after the player selects the downloaded file again. A new destination must be empty. No directory permission is required. No stored handle or automatic cloud login survives closing the tab.

## Evidence and limits

[Unit tests](../tests/unit/drive.test.ts) exercise authentication, rotation and accidental data inclusion. [File checks](../tests/unit/drive-files.test.ts) simulate full disks, interrupted writes, conflicts and incorrect read-backs. [Browser journeys](../tests/e2e/drive.spec.ts) exercise setup, local play, encrypted download and read-back, recovery, failed unlocks, interrupted encryption, lock, responsive controls and profile separation. The direct-write test uses a disposable browser-private file in Chromium in place of an operating-system picker. [Regression evidence](qa/REVIEW-2026-12-27.md) covers compatibility with earlier saves.

These tests use synthetic profiles. They do not certify a particular drive provider, native permission prompt, physical phone or independent security audit. Future format changes must keep an unlock and export path for existing players. Validate restores before enabling replacement writes on a new platform.
