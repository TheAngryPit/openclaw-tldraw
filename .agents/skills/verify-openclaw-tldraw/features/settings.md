# Settings theme continuity

## Sub-features
Built-in themes, mode switching, importing Amethyst Haze from tweakcn, entering a custom accent and preserving the visible canvas and selection.

## How to get to it (user POV)
Open Decision map beside the conversation. Duplicate the page using its menu, fit the diagram, pan and select all five shapes on the copy. Open the identity menu, Settings, Appearance, Theme. Choose the palette, then Back to app. Do not reopen Whiteboard.

## Driving it with Playwright
Run the Windows helper with -Candidate -Settings as documented in [Launch](../SKILL.md#launch). settings.mjs drives the actual controls. It imports the public amethyst-haze preset using the built-in Import theme dialog. It sends no board content to tweakcn. Use only a disposable profile. Check settings.json and the matching settings-*.png and board-*.png pairs. Require the active tool, selection stroke and focus to match the host accent, light/dark mode to agree and five shapes to remain. Compare the panel and drawing colors visually.

## Gotchas
A retained hidden side panel can mask workspace disposal. retained measures the originally visible canvas, selected checks To chat · 5 after returning, and live measures only the hidden panel. A false retained flag reports a host remount. Record it separately. Require selected, samePage and sameView for restoration. Compare the same five IDs and their canvas-relative bounding boxes to within one CSS pixel against before-*.png and settings.json. Never claim the original instance survived when retained is false. Network or registry failures block the import proof. Do not substitute CSS injection.
