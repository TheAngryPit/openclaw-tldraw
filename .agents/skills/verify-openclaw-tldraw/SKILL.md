---
name: verify-openclaw-tldraw
description: Verify current packaged OpenClaw tldraw builds and the private 0.9.0 release in the Windows Control UI with Chrome, two editors and an isolated Gateway before sharing it with testers.
---

## Launch
For the current local build, check that release/ contains the intended build first. From the repository root run these commands serially.

    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Current -Settings -Doctor
    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Current -Settings

This lane packs release/ offline in scratch and records the archive digest plus server and UI hashes in hash.txt and current.json. Doctor checks the manifest’s skills directory and compares the bundled tldraw instructions with the source. The drive repeats that check on the extracted archive before installation. This detects missing or stale instructions but does not prove that a model loaded them. It never rebuilds source or overwrites the root archive. The root 0.10.2 archive may predate comments despite the same version. Use this lane for all six journeys. It requires the public tweakcn registry. Inspect proof/thread.png after the six Settings cases. In the current package, verify proof/automatic.png shows manual and automatic versions together. Check proof/recovered.png for the later drawing without the newer thread. Confirm the test returns to Main and opens the retained reply. This exercises last-editor disconnect, not the five-minute timer. Inspect proof/media.png for the recovered synthetic PNG. Confirm stdout.log reports more than 1 MiB stored and the saved Media version contains a short reference. In the recovered board, verify that a rectangle survives a round trip, Ctrl+Z removes it, and Ctrl+Shift+Z brings it back after another round trip. Focus the editor without clicking a shape or clearing the selection. Check the five shape counts in stdout.log. Run node --test access.test.mjs test.mjs separately for WebM playback, viewer access after restart, stale history rejection and offline archive recovery.

For the pinned private release use a separate PowerShell 7 process. Run Doctor first. Then run:

    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1

Use the existing repo dependencies, Windows npm OpenClaw (tested with 2026.12.8), Node with node:sqlite, Chrome, gh and cached Playwright 1.66.0. The helper downloads the private release, checks its pinned digest and installs dependencies offline with lifecycle scripts disabled. It starts native-test.mjs --library with a fresh temporary home and generated token. Gateway readiness requires /readyz, seeding Workshop via sessions.patch and two live canvases (Both boards live). Never run concurrent labs or target a personal Gateway.

For a trusted local 0.10.2 archive built with node build.mjs and npm pack ./release --ignore-scripts, append -Candidate to both commands. This checks local copy integrity only. It also runs the theme and viewport journey. Inspect theme-*.png and modal-*.png for 1440, 820 and 390 CSS pixels. Host theme attributes are simulated, not changed via Settings.

## Doctor
    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Doctor

Expect Doctor OK before launch. Only the pinned release reads GitHub metadata. Doctor checks syntax, local prerequisites and free TCP ports 31738 and 31739. Stop on failure. Never run this preflight during an active test.

## Drive
Use the launch command once for all [mapped journeys](features/README.md). Playwright opens two Chrome contexts on the same synthetic owner session, clicks Whiteboard, waits for .oc-board [data-live=true] and .tl-canvas, then drives the editor. The model endpoint is synthetic. This exercise covers local boards, not hosted login, distinct human permissions or live inference.

## Evidence
The printed proof/verify-* directory holds hash.txt, stdout.log, stderr.log, exit.txt, catalog.json, catalog.stderr.log and proof/*.png. An empty catalog.json after an unsuccessful read is inconclusive. Inspect catalog.stderr.log before diagnosing a mismatch. Require exit zero from both the UI and wrapper. Review before and after frames against the feature map and verify SQLite names and version. Keep logs local. Avoid sharing credentials, URLs with fragments or the disposable database.

## Cleanup
The harness closes Chrome, its own Gateway child and the model listener. The wrapper checks ports, sends only its scratch directory to the Recycle Bin and checks surviving evidence. On interruption inspect the printed directory and port ownership. Stop only confirmed lab children and recycle only that run's scratch after exit. Preserve evidence.

## Helpers
verify.ps1 owns launch and teardown. native-test.mjs imports settings.mjs on the Settings path. Never invoke settings.mjs alone. Use the two commands above without dot-sourcing. Revalidate the release pin and journey expectations together for a new version.

## Real Settings journey
    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Candidate -Settings

This runs the four board journeys plus settings.mjs instead of the simulated theme sweep. Requires access to the public tweakcn preset registry. Inspect [continuity](features/settings.md) separately from automatic board recovery. A finished run alone cannot prove uninterrupted editing.

## Native Inbox on the beta

Use a fresh private lab directory for every run. From the project root in PowerShell 7, with the current release/ already built, run the preflight and helper serially. This requires npm access and the same Chrome prerequisites as above. The seeded Workshop uses the beta CLI. After seeding, two generated identities connect through a loopback-only test proxy with read and write scopes. Never point the helper at a personal Gateway. The beta and disposable profiles live under scratch.

    $lab = Join-Path (Get-Location) ('proof/inbox-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path "$lab/scratch" | Out-Null
    npm.cmd install --prefix "$lab/scratch" --ignore-scripts --no-audit --no-fund openclaw@2026.12.15-beta.1
    if ($LASTEXITCODE) { throw 'Beta install failed' }
    node --check .agents/skills/verify-openclaw-tldraw/inbox.mjs
    if ($LASTEXITCODE -or (Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 31738,31739)) { throw 'Inbox preflight failed' }
    node "$lab/scratch/node_modules/openclaw/openclaw.mjs" --version
    if ($LASTEXITCODE) { throw 'Beta CLI unavailable' }
    node .agents/skills/verify-openclaw-tldraw/inbox.mjs $lab | Tee-Object "$lab/inbox.log"

For a built Core checkout, set TLDRAW_TEST_CLI to the absolute openclaw.mjs path in a fresh shell and use a fresh lab with an empty scratch directory. Skip the beta package install in this case. Require the final notification RPC to report sent before testing the Inbox. A pending result or the unread marker alone proves no Inbox delivery. For the 2026.12.8 negative control only, append --board-only and require the local response and the sender warning in local.png.

Require exit zero for the normal Inbox test, inspect inbox.png and opened.png in the lab root and verify the link lands on Review the board. On failure check diagnostic.png if present. Confirm both ports are free. After verifying the lab path and absence of live children, recycle only its scratch directory. Keep evidence private. No production credentials are required.

## Concurrent edits in the local browser harness

Run node build.mjs then node --test access.test.mjs test.mjs. Require both editor snapshots to agree on either submitted label. Undo and redo must move the shape between 370 and 390 while keeping the peer text entered before each operation. Repeat on SDK upgrades because the replay check uses an internal editor method. This uses simulated agents and real Chrome contexts, separate from packaged Gateway verification.
For concurrent moves, check that both canvases and both agent snapshots agree. Do not require a fixed winner. After a later peer move, undo must keep x=405 and redo must keep x=390 while the local label changes.

## Research maps

Check the Research map template in proof/research-map.png for legible labels and two bound arrows. The local browser test opens an intercepted HTTPS fixture in a new tab, checks its fragment, replaces and removes the link, and verifies a background citation after restart. Never navigate to arbitrary board content for this check.

## Maré film boards

Run `node build.mjs`, then `node native-test.mjs --mare` from the repository root with both loopback ports 31738 and 31739 free and TLDRAW_LAB_PACKAGE unset. Use the same native Gateway prerequisites as the current lane. The test opens each Library example in a fresh session. Check proof/mare/ for the gallery, the comment thread and the second editor. Compare the studio shape IDs in both browsers after concurrent strokes and after switching away and back. Verify the reply survives reopening and selecting Brass updates the other lamp view. Run `node --test examples/mare/mare.test.mjs` to check local assets, editable strokes and curves, prototype navigation targets and cancellation before a revoked write. The session users are automated. This lane does not prove a live model turn or the concept chat.
