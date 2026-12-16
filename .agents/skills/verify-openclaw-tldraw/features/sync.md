# Live editing

## Sub-features
Draw together and see changes in both directions.

## How to get to it (user POV)
Open Workshop in both clients and click Whiteboard.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Use tools.rectangle for Idea in A and Prototype in B, then tools.arrow in A. Check proof/one.png, proof/two.png, proof/three.png and proof/native.png. Look for Bidirectional sync passed in stdout.log.

## Gotchas
These contexts share an owner. They cannot establish invited-user access.

## Participant controls

Run node --test access.test.mjs test.mjs after building. Confirm native follow toggles with Enter and Escape returns focus to People. Verify slash chat reaches the other editor and reduced motion disables pointer transitions. Inspect proof/follow.png. After revocation the removed editor must disappear while the other two continue editing. The simulated sessions do not establish provider login coverage.

### Native role check on write-only Core
Set TLDRAW_TEST_CLI to the isolated Core checkout openclaw.mjs with tsx installed. Create a fresh proof directory containing an empty scratch subdirectory. Run node .agents/skills/verify-openclaw-tldraw/inbox.mjs <proof-directory> --reader from the built plugin. The fixture seeds explicit creator and spectator profiles. Check hello scopes for read/write and read respectively, a live editor, denied join and an access alert. Viewer access is disabled. A refused unregistered watch method is not a request to grant admin. Do not infer roles from identityScopes alone.

### Shared read mode on #222619
On a compatible built checkout, use the same setup with --viewer instead of --reader. This opts into viewerAccess. Verify both sessions reach Gateway live, the viewer lacks operator.write, and the editor join fails for the viewer. Use the rectangle button because the Control UI composer can capture shortcuts. Before and after the viewer attempts to draw, add one editor rectangle. Both clients must show exactly the same two IDs and both roles. Inspect editor.png and viewer.png for toolbar and theme differences. This UI proof supplements the Gateway revocation tests.

### Mermaid paste
Run node --test --test-name-pattern=Mermaid test.mjs after building. Check all four native diagram families in two browsers, undo/redo, two distinct persisted arrow endpoints after redo, malformed text fallback and isolation from a third session. Inspect proof/mermaid-*.png for clipping. Use --viewer --mermaid in the compatible Gateway run to verify flowchart delivery and undo through the packaged UI. Measure the actual release/dist/control-ui directory as well as the generated modules. Old hashed chunks can invalidate the size check.

For embedded boards run inbox.mjs with a fresh proof directory containing scratch/, --viewer --embedded and TLDRAW_TEST_CLI pointing at a built read-authority Core. Verify nonzero bounds in both clients, two shared editor shapes and no viewer shape. This seeds a tool result. It does not prove model invocation or the native dashboard host.

Use --viewer --dashboard instead to create a widget with board.widget.put and open /dashboard/main in two Chrome contexts. Check both host screenshots for clipped controls. Require two identical shape IDs after the reader attempts to draw between the editor's two changes. Run these cases sequentially because they share the test port.

With an authorized Codex subscription, run node turns-test.mjs --show-board from the plugin root. Set TLDRAW_TEST_CLI to the built Gateway entry. This uses the Windows Codex CLI and sends only a synthetic prompt and whiteboard tool definitions to Terra. The adapter supplies the final acknowledgment. Verify whiteboard_show was selected, the Gateway returned the tool summary and proof/show-board.png shows Gateway live after reload. For --dashboard check R creates a rectangle without adding a character to chat.
