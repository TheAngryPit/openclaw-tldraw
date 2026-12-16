# Board library

## Sub-features
Create a decision flow, switch boards and duplicate.

## How to get to it (user POV)
Click Library, choose Template and enter a Title.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Select flow, Create board, Fit board. Open Decision map in B. Duplicate current as Second map in A. Check Decision in both copies and Later edit on Main. Compare library-flow.png and catalog.json.

## Gotchas
The flow test does not cover Blank, Retrospective or Research map. For the separate Research map browser check, follow [Research maps](../SKILL.md#research-maps).

## Plugin components

Build first with `node build.mjs`. Run `node --test --test-name-pattern="plugin cards" test.mjs` for two editors, removal and re-registration, a viewer, a separate session and version migration. Inspect proof/components.png. The test host provides the library dialog and an empty catalog. Board traffic uses tldraw sync.

With TLDRAW_TEST_CLI pointing at a Core checkout supporting session read, run `node native-test.mjs --consumer`. The real Library must offer Review card from the second plugin. Approve it on Whiteboard and verify Design approved in Design review with no Reopen review button. Inspect proof/consumer.png. The two tabs use the same test operator with different view capabilities.
