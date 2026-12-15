---
name: verify-openclaw-tldraw
description: Verify the private OpenClaw tldraw 0.9.0 release in the Windows Control UI with Chrome, two editors and an isolated Gateway before sharing it with testers.
---

## Launch
From the repository root use a separate PowerShell 7 process. Run Doctor first. Then run:

    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1

Use the existing repo dependencies, Windows npm OpenClaw (tested with 2026.12.8), Node with node:sqlite, Chrome, gh and cached Playwright 1.66.0. The helper downloads the private release, checks its pinned digest and installs dependencies offline with lifecycle scripts disabled. It starts native-test.mjs --library with a fresh temporary home and generated token. Gateway readiness requires /readyz, seeding Workshop via sessions.patch and two live canvases (Both boards live). Never run concurrent labs or target a personal Gateway.

For a trusted local 0.10.2 archive built with node build.mjs and npm pack ./release --ignore-scripts, append -Candidate to both commands. This checks local copy integrity only. It also runs the theme and viewport journey. Inspect theme-*.png and modal-*.png for 1440, 820 and 390 CSS pixels. Host theme attributes are simulated, not changed via Settings.

## Doctor
    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Doctor

Expect Doctor OK before launch. This reads GitHub metadata and checks the local prerequisites and free TCP ports 31738 and 31739. Stop on failure. Never run this preflight during an active test.

## Drive
Use the launch command once for all [mapped journeys](features/README.md). Playwright opens two Chrome contexts on the same synthetic owner session, clicks Whiteboard, waits for .oc-board [data-live=true] and .tl-canvas, then drives the editor. The model endpoint is synthetic. This exercise covers local boards, not hosted login, distinct human permissions or live inference.

## Evidence
The printed proof/verify-* directory holds hash.txt, stdout.log, stderr.log, exit.txt, catalog.json and proof/*.png. Require exit zero from both the UI and wrapper. Review before and after frames against the feature map and verify SQLite names and version. Keep logs local. Avoid sharing credentials, URLs with fragments or the disposable database.

## Cleanup
The harness closes Chrome, its own Gateway child and the model listener. The wrapper checks ports, sends only its scratch directory to the Recycle Bin and checks surviving evidence. On interruption inspect the printed directory and port ownership. Stop only confirmed lab children and recycle only that run's scratch after exit. Preserve evidence.

## Helpers
verify.ps1 is the only helper. Use the two commands above without dot-sourcing. Revalidate the release pin and journey expectations together for a new version.

## Real Settings journey
    pwsh -NoProfile -File .agents/skills/verify-openclaw-tldraw/verify.ps1 -Candidate -Settings

This runs the four board journeys plus settings.mjs instead of the simulated theme sweep. Requires access to the public tweakcn preset registry. Inspect [continuity](features/settings.md) separately from automatic board recovery. A finished run alone cannot prove uninterrupted editing.
