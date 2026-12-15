# tldraw for OpenClaw

Unofficial community developer preview. No endorsement by OpenClaw or tldraw. Open an existing conversation, click **Whiteboard** beside the attachment button, then open the same conversation from another browser. Use the normal tldraw toolbar, pages, cursors, undo, export and fullscreen. The drawing stays alongside chat. Different session incarnations get different boards.

## Workspace continuity in 0.10.2

The Control UI can unmount the workspace during Settings navigation. On return the plugin rechecks access and restores the last page, camera and surviving selected shapes for the same board, connection and access mode. Only the most recent workspace view is kept in memory. A fresh connection, another board, a deleted page or a permission change can reset the view. This does not restore undo history, unsent edits or agent permissions.

## Control UI in 0.10.0

The local board follows Control UI theme tokens and switches the tldraw editor between light and dark. Active tools, selection and focus also follow the host accent when switching between two palettes in the same mode. Drawing colors remain document settings. Library uses the host dialog. Agent activity uses the host agent avatar. Collaborator initials indicate presence only. On screens up to 900 CSS pixels wide, opening the workspace leaves room for drawing by keeping the conversation undocked. Use Back to chat to return. The hosted iframe keeps its own theme.

## Session library in 0.9.0

Open **Library** in the local board. Main retains the original SQLite file. Each new board belongs to the current session incarnation. Opening a board in another session by ID is rejected. Editors can create a blank board, a decision flow or a retrospective. The board list refreshes when opened. Choose **Fit board** to frame the result.

**Save version** stores the last synchronized server snapshot. Wait for collaborators to see recent edits before saving. **Restore copy** creates an independent board from that snapshot. **Duplicate current** copies the current live board. Neither action replaces the source. Versions are manual. Back up the entire tldraw directory, including library.sqlite and SQLite sidecars, using a consistent backup. Copies and versions consume disk space. There is no automatic pruning.

Read-only users can browse names and version dates with the compatible viewer SDK. All boards in one conversation share session visibility. Changing boards releases this panel's live invitations. Explicit background permissions can outlive a panel. Stop them on the original board before authorizing a different board for the same conversation. Multiple candidate boards are rejected.

**Board + chat** carries the selected board into the workspace. **To chat** adds the board identifier and title to the selected shape context. Content is reference data and never grants board access. Hosted files remain separate.

## Browser editing and multiplayer in 0.8.0

Install Chrome on the Gateway host if you want browser editing. The package pins Playwright 1.66.0. No user browser profile or external board credentials are needed. A Gateway without Chrome can still run the regular editor and the notes and diagram modes.

Open **Agents → Allow browser editing for 15 minutes** to let this conversation inspect, capture, modify and delete shapes after the board closes. Anyone who can direct the invited conversation can use this permission. Keep the granting Gateway connection open. Select **Stop browser editing** to revoke. The temporary editor starts on page one each time. Use switchPage and the intended actions in one batch. Viewport, selection and camera changes do not persist across calls. An eligible live editor invitation takes precedence.

Each browser batch launches a fresh sandboxed Chrome with an offline page and blocked network requests. It uses the local SDK and an in-memory copy of the document. No tldraw.com login is transferred. This is page-level isolation, not a host network firewall. No public debugging port is required. External assets may be missing. Changes are checked against the document clock and current permission before writing. After a conflict, inspect again before retrying.

Activity badges show the invoking agent ID with generated initials. They describe tool calls and expire automatically. They are not verified profile photos. Concurrent agent batches targeting the same explicit shape ID are rejected while the first is in flight. Separate IDs can run concurrently in live editors. Groups, implicit relationships and human edits are not locked. Browser batches reject stale writes even on unrelated content changes. A delivered live-editor action may already have taken effect when revoked.

## Notes and diagrams

Editors can choose **Agents → Allow notes for 15 minutes** or **Allow diagrams for 15 minutes**. Only this conversation gets that separate permission. Notes allow plain sticky notes on page one. Diagrams also allow new geometric shapes and arrows between those new shapes in one atomic batch. Neither grant permits reading, editing or deleting existing records. Keep the granting Gateway connection open. Select **Stop notes** or **Stop diagrams** to end it early. A disconnect, permission revocation, timeout or Gateway restart ends the grant. Closing the editor still cancels interactive editing and cross-session invitations. Anyone who can direct this conversation can use the notes grant. No scheduler or model call starts when you enable it.

On a Gateway implementing [session read authority](https://github.com/openclaw/openclaw/pull/222619), opt in with `plugins.entries.tldraw.config.viewerAccess: true`. Leave it off on 2026.12.8. If joining as an editor fails, the client tries a separate read method with operator.sessions.read. The server requires retained session authority, enforces both document and object read-only access and rejects delegation. Viewers can see and copy shared content. Hosted files follow the permissions on tldraw.com.

## Background drawing

Send this to whiteboard_draw in the authorized conversation. Choose an unused area before closing the board. Coordinates are page pixels. Choose **Fit board** if new shapes are outside the viewport. An invalid shape, duplicate alias or reference outside the batch rejects the whole diagram. Limit each batch to 50 actions.

    {"actions":[
      {"op":"geo","as":"draft","text":"Draft","x":440,"y":110,"color":"blue"},
      {"op":"geo","as":"publish","text":"Publish","geo":"ellipse","x":440,"y":365,"color":"green"},
      {"op":"arrow","from":"draft","to":"publish","text":"Ready"}
    ]}

## Try it in a lab

Use Node 26, Chrome and OpenClaw 2026.12.8 with native plugin UI enabled. In a fresh Windows development checkout, use PowerShell with the matching OpenClaw installation in the default npm user prefix. The junction supplies the host SDK for tests and type checking. Skip creating it if the correct SDK is already linked.

    npm ci --ignore-scripts
    New-Item -ItemType Junction -Path node_modules/openclaw -Target (Join-Path $env:APPDATA 'npm/node_modules/openclaw')
    npm test
    node native-test.mjs
    node native-test.mjs --library
    node native-test.mjs --background
    node native-test.mjs --background --worker
    $env:BROWSER_EDIT='1'
    try { node --test test.mjs } finally { Remove-Item Env:BROWSER_EDIT }
    node swarm-test.mjs
    node full-test.mjs
    npm pack ./release

The native test expects the Windows npm installation of OpenClaw and free loopback ports 31738 and 31739 (31728 and 31729 for the swarm test). It uses a fresh temporary state directory, a generated token and a synthetic model configuration. The model endpoint is a loopback fixture. No external inference is required. The browser test uses independent browser contexts on one operator account. The separate adapter test covers cross-session isolation, persistence, invalid origin, ticket replay, revocation and sandbox denial. Type checking requires the matching OpenClaw package in node_modules.

For manual testing in an isolated profile, install the resulting archive using OpenClaw plugins install, enable tldraw, restart that test Gateway and open its own Control UI on loopback or HTTPS. Use the release directory for local development loads. Avoid pointing the Gateway at a changing source tree.

## Trust and storage

Only install trusted native UI. It runs in the operator origin. The Gateway admits tldraw.join using write access to an existing session. The server derives the board from the authenticated target, never from a browser-provided room name. No additional listener or public sync service. A one-use, 15-second WebSocket ticket is sent in the URL. Suppress query strings in access logs. The reverse proxy must preserve the original Host and WebSocket upgrade. Retained access abort closes the socket. Sandboxed sessions are unsupported and denied.

The Gateway stores each board in its state directory under tldraw/<hash>.sqlite. Back up these files with Gateway state. Reset creates a new board. Old files are retained. Inline media is appropriate for small trusted assets only. Keep this preview to trusted collaborators. No quotas, retention policy or cross-Gateway federation yet. Do not treat presence names as verified identities.

## Before distribution

Use a valid tldraw license for production. The optional plugins.entries.tldraw.config.licenseKey is a browser-visible license key. The preview keeps the SDK watermark. Confirm licensing and third-party notices before shipping. Validate two different shared-session accounts, revocation during editing, remote HTTPS and large assets before a public beta.

References: https://tldraw.dev/docs/sync · https://tldraw.dev/community/license · https://docs.openclaw.ai/plugins/feature-plugins

Use Board + chat to open the board in the main area and dock the original conversation. Back to chat reopens that session. The dock references the page only. The board is not sent automatically.

## Inviting other conversations

Open Agents and choose the exact conversations you want to allow. You must have write access to the board and each invited conversation. The Gateway checks the tool policy. When needed, add whiteboard_draw to tools.alsoAllow, preserving existing entries. The default notes-only invitation grants no read operation. People who can direct an invited conversation can cause it to add visible notes. Invite only trusted sessions. An invitation binds the actual session incarnation and lasts only for the live board connection. Uncheck the conversation to revoke it. An agent linked to different boards at once must disambiguate by removing the other invitation.

Ask a linked agent to add a note. whiteboard_draw accepts text up to 320 characters and optional integer x and y. It adds a sticky note on the first page. Markers report recent writes, not live model reasoning or simulated mouse movement. Agent names come from the tool invocation context. Collaborators can edit note contents. This is not an immutable audit log.

The participant name comes from the authenticated Gateway profile when available. Otherwise the UI shows a board-specific alias. Cursor labels are presentation data, never access credentials.

## Selection

Select shapes and choose To chat. The dock supports four short, removable context fields. The plugin refuses oversized selections. In a composer with proposal support, review the proposed draft instead. The reference includes text, type and position, not image pixels or the whole board. Review before sending.

## Tests

Run npm test for the adapter and browser checks. Run node native-test.mjs and node swarm-test.mjs individually on Windows after building. Both launch isolated test Gateways and local synthetic providers. The model fixture uses direct tool schemas to exercise a deterministic tool call. Neither script changes the active Gateway.

## Gateway identities and delegated access

The Gateway authenticates participants. A linked profile gets one board-scoped identifier across authentication methods. Without a profile the plugin uses an authenticated user ID, then a connection-specific fallback. Shared credentials do not establish an individual identity. Names, cursor data and shape metadata are presentation data and never authorize a request.

| Operation | Gateway contract | Additional limits |
| --- | --- | --- |
| Join local board | operator.write, own-session scope allowed, session write authority | No sandbox-required sessions |
| Add notes only | tldraw.invite with the same scope policy on the invited session | whiteboard_draw must be allowed. No inspection |
| Review and comment | tldraw.delegate with operator.write, no own-session scope shortcut | Same tool check. Only inspect, comment and reply, including in mixed batches |
| Full access | Same delegation contract as review | Explicit per-conversation selection. Includes screenshots and destructive operations |

These are limits on existing authority. They do not create new Gateway roles. A reviewer can inspect board text. Review is a separate choice from notes. Downgrading, revoking or closing the board invalidates pending requests. Commands already delivered to an editor may have taken effect. New shapes record the agent and a board-scoped delegator identifier. This is not a trusted audit log or proof of who prompted a shared conversation.

The hosted editor uses tldraw.com permissions. Local invitations never grant cloud access. No OAuth credentials or session transcripts are forwarded. The iframe cannot enforce additional per-shape restrictions on the service. Future agent calls to the hosted service must pass both Gateway policy and the service's own authorization.

### Core compatibility

Checked against the installed 2026.12.8 SDK and OpenClaw main c4840e9f34c7bfbc95a087c36da0f4345d4a1b53. See src/config/zod-schema.gateway-roles.ts, src/plugins/plugin-api.types.ts and src/gateway/methods/descriptor.ts. Custom role scopes and retained read-only session authority are not available through these contracts. Do not grant operator.write to work around that. Gateway access policy controls admission, not action-level board permissions.

## Full editor access (explicit opt-in per conversation)

After linking a conversation, choose Full access from the conversation selector. This gives anyone who can drive that conversation access through the tool to all board pages, including user content, viewport snapshots and destructive edits. Board content and results returned by a collaborator's browser are untrusted data. Only invite conversations you trust with this data. Do not rely on document fields for access control. Uncheck to revoke future requests. Revocation does not undo committed changes or recall data already sent.

The operator's live editor executes structured actions. Requests use the invited view's existing sync connection and single-use claim, bound to the Gateway connection. Closing or disconnecting the editor removes its invites. Confirmation means the editor applied the batch. Replication and persistence are asynchronous. Inspect before retrying an interrupted operation. The editor must be open. Page changes, selection and camera actions affect the inviting editor. Typical workflow:

1. Ask the agent to inspect the viewport or selection. Use scope page and offset for the next 50 shapes. Filter by text or shape type (geo). Request snapshot separately for a PNG.
2. Use whiteboard_draw with actions. The tool accepts up to 50 actions per batch. Use real IDs from inspect, or temporary aliases within a batch. For example:

~~~json
{"actions":[
  {"op":"geo","geo":"ellipse","text":"Review","x":80,"y":110,"as":"a"},
  {"op":"geo","geo":"diamond","text":"Ship?","x":420,"y":110,"as":"b"},
  {"op":"arrow","from":"a","to":"b","text":"decision"}
]}
~~~

3. Ask a second agent to inspect the diagram and change a label. Moving a bound shape keeps the arrow attached. Each batch creates an undo boundary. Avoid simultaneous edits to the same shape. There is no per-shape reservation.
4. Supported operations: inspect, snapshot, point, geo, text, note, frame, arrow, draw, highlight, update, move, resize, rotate, duplicate, delete, group, ungroup, align, distribute, stack, pack, front, back, flip, select, zoom, fit, pan, reparent, page, renamePage, switchPage, comment, reply and resolve. Comments are linked canvas notes, not Office discussion threads. Agent markers follow completed actions. No arbitrary code, clipboard, browser automation, custom apps or external integrations are granted.

Run node full-test.mjs separately on Windows (31848 and 31849) to verify the Control UI, two real Gateway tool invocations in parallel and a deterministic synthetic model turn. The fixture uses no paid services. See https://office.tldraw.com/docs and https://tldraw.dev/starter-kits/agent for the product references.

## Hosted editor experiment

Open Whiteboard → Board + chat → tldraw.com. Open the hosted app or paste a canonical https://www.tldraw.com/f/FILE_ID link. Legacy room, published, snapshot and read-only routes are also accepted (/r/, /p/, /s/, /ro/, /v/). Query strings and fragments are discarded. Gateway live only confirms local sync. Refreshing the workspace remembers the hosted mode in this tab, without retaining the file link. Sign in on tldraw.com opens the official /sign-in route in a separate tab. Use Open in tab if the embedded app cannot access that session. The editor loads from tldraw.com only after selection. The browser contacts tldraw directly, with no referrer. Sign-in, file access and sharing are handled there. Browser storage restrictions may affect sign-in. Verify that a file is saved before switching away.

The local board remains separate. Local agent actions still target the local board. There is no file replication, OAuth token exchange or automatic transfer of chat context. Use the hosted app's sharing controls for external collaborators.

Run node hosted-test.mjs with Chrome and the Windows npm Gateway installed to exercise anonymous editing and local board recovery on ports 31858 and 31859. Run node hosted-test.mjs --login for a private interactive check. Sign in, create an empty test file, add a unique mark, copy its file link, switch files and reopen it by link. Confirm the mark is still present. Close the temporary browser when done. Anonymous persistence does not establish account access.

## Viewer integration test in Core

Use an isolated Core checkout at 6fe37624d6690e019efa84e47e41dd25a1deb043 with its test dependencies installed. Build the plugin first. The test uses synthetic members and pins the local fixture certificate before sending a ticket. Never use its TLS setup outside this test.

    node viewer-handshake.mjs
    $env:TLDRAW_PACKAGE = (Resolve-Path release).Path
    $env:TLDRAW_INSTALLED = (Resolve-Path (Read-Host 'Extracted package directory after npm install --ignore-scripts')).Path
    $core = Read-Host "Isolated Core checkout"
    $target = Join-Path $core "src/gateway/server.tldraw-viewer.test.ts"
    if (Test-Path $target) { throw "Choose a clean checkout" }
    Copy-Item viewer-core.test.ts $target
    Push-Location $core
    try {
      pnpm exec vitest run --config test/vitest/vitest.gateway-server.config.ts src/gateway/server.tldraw-viewer.test.ts
    } finally { Pop-Location }

The test file is local to the lab. Keep it out of the Core PR. It checks a denied nonmember, session invite, read-only sync handshake, library browsing, rejected board creation on both routes, editor refusal and loss of access after each of two independent changes (invite removal and committed role restriction).
