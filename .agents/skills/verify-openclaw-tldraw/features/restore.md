# Version recovery

## Sub-features
Save and restore an independent snapshot.

## How to get to it (user POV)
Open Library on Main, fill Title and click Save version.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Save Initial sketch. Draw Later edit in B. Click Restore copy in A. Verify Prototype survives and Later edit appears only in the source. Check library.png and catalog.json.

## Gotchas
Wait for the later edit to reach A before restoring. An empty restored canvas fails.
