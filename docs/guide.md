# tldraw for OpenClaw

Unofficial community developer preview. No endorsement by OpenClaw or tldraw. Open an existing conversation, click **Whiteboard** beside the attachment button, then open the same conversation from another browser. Use the normal tldraw toolbar, pages, cursors, undo, export and fullscreen. The drawing stays alongside chat. Different session incarnations get different boards.

## Workspace continuity in 0.10.2

The Control UI can unmount the workspace during Settings navigation. On return the plugin rechecks access and restores the last page, camera and surviving selected shapes for the same board, connection and access mode. Only the most recent workspace view is kept in memory. A fresh connection, another board, a deleted page or a permission change can reset the view. This does not restore undo history, unsent edits or agent permissions.

## Control UI in 0.10.0

The local board follows Control UI theme tokens and switches the tldraw editor between light and dark. Active tools, selection and focus also follow the host accent when switching between two palettes in the same mode. Drawing colors remain document settings. Library uses the host dialog. Agent activity uses the host agent avatar. Collaborator initials indicate presence only. On screens up to 900 CSS pixels wide, opening the workspace leaves room for drawing by keeping the conversation undocked. Use Back to chat to return. The hosted iframe keeps its own theme.

## Undo and redo after navigation

Switch boards in Library and return on the same connection to resume undo and redo. The workspace and panel each retain up to eight recently closed boards in memory. A fresh connection, browser reload or change to the drawing while away starts a fresh history. Use Library snapshots for longer recovery.

The navigation adapter relies on internal history stacks in the pinned tldraw SDK. If the stack API is unavailable, the editor keeps its default history behavior. Recheck both navigation directions before upgrading the SDK.

## Automatic version history

Open **Library** and choose **Recover copy** beside a dated automatic snapshot. The recovered board opens separately. Everyone else can continue editing the original. Editors can also use **Save version** and **Restore copy** for named milestones.

The Gateway checks each open room every five minutes, when the last editor disconnects and at graceful room close. Only changed documents get a snapshot. Abrupt shutdown can lose the latest history interval. Each board retains the newest 12 automatic snapshots that fit within 32 MiB of serialized data in total. A larger individual snapshot is skipped with a warning. Manual versions are separate. The limit excludes SQLite overhead and does not cap the live document.

## Session library in 0.9.0

Open **Library** in the local board. Main retains the original SQLite file. Each new board belongs to the current session incarnation. Opening a board in another session by ID is rejected. Editors can create a blank board, a decision flow or a retrospective. The board list refreshes when opened. Choose **Fit board** to frame the result.

**Save version** stores the last synchronized server snapshot. Wait for collaborators to see recent edits before saving. **Restore copy** creates an independent board from that snapshot. **Duplicate current** copies the current live board. Neither action replaces the source. Versions are manual. Back up the entire tldraw directory, including library.sqlite and SQLite sidecars, using a consistent backup. Copies and versions consume disk space. There is no automatic pruning.

Read-only users can browse names and version dates with the compatible viewer SDK. All boards in one conversation share session visibility. Changing boards releases this panel's live invitations. Explicit background permissions can outlive a panel. Stop them on the original board before authorizing a different board for the same conversation. Multiple candidate boards are rejected.

**Board + chat** carries the selected board into the workspace. **To chat** adds the board identifier and title to the selected shape context. Content is reference data and never grants board access. Hosted files remain separate.

## Browser editing and multiplayer in 0.8.0

Install Chrome on the Gateway host if you want browser editing. The package pins Playwright 1.66.0. No user browser profile or external board credentials are needed. A Gateway without Chrome can still run the regular editor and the notes and diagram modes.

Open **Agents → Allow browser editing for 15 minutes** to let this conversation inspect, capture, modify and delete shapes after the board closes. Anyone who can direct the invited conversation can use this permission. Keep the granting Gateway connection open. Select **Stop browser editing** to revoke. The temporary editor starts on page one each time. Use switchPage and the intended actions in one batch. Viewport, selection and camera changes do not persist across calls. An eligible live editor invitation takes precedence.

Each browser batch launches a fresh sandboxed Chrome with an offline page and blocked network requests. It uses the local SDK and an in-memory copy of the document. No tldraw.com login is transferred. This is page-level isolation, not a host network firewall. No public debugging port is required. External assets may be missing. Changes are checked against the document clock and current permission before writing. After a conflict, inspect again before retrying.

Activity badges identify the invoking agent. Live editors use native tldraw sync and undo history. Concurrent edits can target the same shape. Browser batches reject stale writes even on unrelated content changes. A delivered live-editor action may already have taken effect when revoked.

## Paste an editable Mermaid diagram

Focus a local board you can edit and paste plain Mermaid source without Markdown fences. Flowcharts, sequence diagrams, state diagrams and mind maps become native tldraw shapes. Double-click into the group to edit a node. Undo removes the import in one step. Redo restores it with its connectors.

```mermaid
flowchart LR
  A[Plan] --> B[Build]
```

The parser loads locally on demand. Parse errors and sources containing HTML tags, HTTP links, click directives or initialization blocks use ordinary text paste. Hosted boards use the paste behavior of tldraw.com.

## Notes and diagrams

Editors can choose **Agents → Allow notes for 15 minutes** or **Allow diagrams for 15 minutes**. Only this conversation gets that separate permission. Notes allow plain sticky notes on page one. Diagrams also allow new geometric shapes and arrows between those new shapes in one atomic batch. Neither grant permits reading, editing or deleting existing records. Keep the granting Gateway connection open. Select **Stop notes** or **Stop diagrams** to end it early. A disconnect, permission revocation, timeout or Gateway restart ends the grant. Closing the editor still cancels interactive editing and cross-session invitations. Anyone who can direct this conversation can use the notes grant. No scheduler or model call starts when you enable it.

**People** shows connected participants and their effective board access. The Gateway supplies profile names. Authenticated users without profiles get a board-specific alias. Shared credentials and unrecognized connections get separate temporary aliases. A participant connected with both read and write grants has one row for each access level. The list excludes raw account IDs. Use Follow beside a live collaborator to follow their viewport. Enter toggles the focused control and Escape closes the list. With canvas focus, press / for cursor chat. Agent activity and canvas cursors remain separate from this list.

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

The native test expects the Windows npm installation of OpenClaw and free loopback ports 31878 and 31879 (31728 and 31729 for the swarm test). It uses a fresh temporary state directory, a generated token and a synthetic model configuration. The model endpoint is a loopback fixture. No external inference is required. The browser test uses independent browser contexts on one operator account. The separate adapter test covers cross-session isolation, persistence, invalid origin, ticket replay, revocation and sandbox denial. Type checking requires the matching OpenClaw package in node_modules.

For manual testing in an isolated profile, install the resulting archive using OpenClaw plugins install, enable tldraw, restart that test Gateway and open its own Control UI on loopback or HTTPS. Use the release directory for local development loads. Avoid pointing the Gateway at a changing source tree.

## Trust and storage

Only install trusted native UI. It runs in the operator origin. The Gateway admits tldraw.join using write access to an existing session. The server derives the board from the authenticated target, never from a browser-provided room name. No additional listener or public sync service. A one-use, 15-second WebSocket ticket is sent in the URL. Suppress query strings in access logs. The reverse proxy must preserve the original Host and WebSocket upgrade. Retained access abort closes the socket. Sandboxed sessions are unsupported and denied.

Back up the entire Gateway state directory under `tldraw/`, including board databases and `library.sqlite`. Reset creates a new board and retains old files. Use this preview with trusted collaborators. Presence names alone do not verify identity.

### Media

The Control UI sends supported images and video to the Gateway in chunks of up to 192 KiB through the current session. Editors can upload. Readers with a valid board grant can retrieve media in that session. Copies and restored versions reuse the session reference. The reserved `tldraw.invalid` URL is an identifier resolved locally to a browser blob, not a public asset link. Existing inline assets remain readable.

The transport supports up to 48 MiB per file. Editor limits and browser codec support also apply. Uploads accept PNG, JPEG, GIF, WebP, AVIF, MP4, WebM and QuickTime MIME labels. There is no content scanning. Incomplete uploads older than one day are pruned on the next upload in that session. Completed files remain available to older versions even after a shape is deleted. There is no total media quota. WebM with VP8 was tested in Chrome.

### Offline media maintenance

Stop the Gateway and back up the entire tldraw directory first. Run the following from the source checkout with the absolute path to the plugin state directory.

```sh
node maintain-media.mjs /path/to/tldraw preview
node maintain-media.mjs /path/to/tldraw archive
node maintain-media.mjs /path/to/tldraw restore
```

Preview counts completed uploads missing from all board document tables, saved versions and automatic snapshots. Archive copies those uploads into unused.sqlite, checks the copy, then removes the archived rows from the active catalog. Restore brings archived chunks back. Keep the archive private alongside the other databases. This frees pages for reuse inside SQLite and can increase total disk space. It does not erase the archive or shrink the database files.

## Before distribution

Use a valid tldraw license for production. The optional plugins.entries.tldraw.config.licenseKey is a browser-visible license key. The preview keeps the SDK watermark. Confirm licensing and third-party notices before shipping. Validate two different shared-session accounts, revocation during editing, remote HTTPS and large assets before a public beta.

References: https://tldraw.dev/docs/sync · https://tldraw.dev/community/license · https://docs.openclaw.ai/plugins/feature-plugins

Use Board + chat to open the board in the main area and dock the original conversation. Back to chat reopens that session. The dock references the page only. The board is not sent automatically.

## Inviting other conversations

Open Agents and choose the exact conversations you want to allow. You must have write access to the board and each invited conversation. The Gateway checks the tool policy. When needed, add whiteboard_draw to tools.alsoAllow, preserving existing entries. The default notes-only invitation grants no read operation. People who can direct an invited conversation can cause it to add visible notes. Invite only trusted sessions. An invitation binds the actual session incarnation and lasts only for the live board connection. Uncheck the conversation to revoke it. An agent linked to different boards at once must disambiguate by removing the other invitation.

Ask a linked agent to add a note. whiteboard_draw accepts text up to 320 characters and optional integer x and y. It adds a sticky note on the first page. Editors and viewers see agent markers at reported action positions for 4.5 seconds. The Control UI supplies avatars with initials as a fallback. Motion between updates respects reduced motion. Markers do not indicate continuous model reasoning. Agent names come from the tool invocation context. Collaborators can edit note contents. This is not an immutable audit log.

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
| Review and comment | tldraw.delegate with operator.write, no own-session scope shortcut | Same tool check. Only inspect, threads, respond, comment and reply, including in mixed batches |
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
4. Supported operations: inspect, snapshot, point, geo, text, note, frame, arrow, draw, highlight, update, move, resize, rotate, duplicate, delete, group, ungroup, align, distribute, stack, pack, front, back, flip, select, zoom, fit, pan, reparent, page, renamePage, switchPage, comment, reply and resolve. Agent comments are linked canvas notes, not Office discussion threads. Agent markers follow completed actions. No arbitrary code, clipboard, browser automation, custom apps or external integrations are granted.

Run node full-test.mjs separately on Windows (31848 and 31849) to verify the Control UI, two real Gateway tool invocations in parallel and a deterministic synthetic model turn. The fixture uses no paid services. See https://office.tldraw.com/docs and https://tldraw.dev/starter-kits/agent for the product references.

## Hosted editor experiment

Open a personal or team file using its tldraw.com link. Use Share in tldraw.com to choose Viewer or Editor and copy the link. Anyone with the link inherits its access. Disable sharing there to withdraw link access. For Codex, open a received link first with the account connected to tldraw. The Codex connector can then list shared files alongside workspace boards. Each client authenticates independently.

Cross-Gateway federation is deferred. Reef could carry a request to collaborate. A future general OpenClaw design would need to define identity binding, grants and revocation separately. No Reef messages or credentials are required here.

Open Whiteboard → Board + chat → tldraw.com. Open the hosted app or paste a canonical https://www.tldraw.com/f/FILE_ID link. Legacy room, published, snapshot and read-only routes are also accepted (/r/, /p/, /s/, /ro/, /v/). Query strings and fragments are discarded. Gateway live only confirms local sync. Refreshing the workspace remembers the hosted mode in this tab, without retaining the file link. Sign in on tldraw.com opens the official /sign-in route in a separate tab. Use Open in tab if the embedded app cannot access that session. The editor loads from tldraw.com only after selection. The browser contacts tldraw directly, with no referrer. Sign-in, file access and sharing are handled there. Browser storage restrictions may affect sign-in. Verify that a file is saved before switching away.

The local board remains separate. Local agent actions still target the local board. There is no file replication, OAuth token exchange or automatic transfer of chat context. Use the hosted app's sharing controls for external collaborators.

The hosted editor retains native page, selection and viewport links. Set TLDRAW_EMPTY_TEST_FILE only for a dedicated empty editable tldraw.com file. The optional test draws and undoes a rectangle from each browser. TLDRAW_CODEX_MARKER can name a pre-existing test shape to check in both clients. Remove that marker from Codex afterwards.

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

### Visual context

With full board access, request a single action `{"op":"snapshot","scope":"viewport"}` to receive the viewport PNG, page ID, bounds, visible shape count and descriptions of up to 50 intersecting shapes. Use their IDs to revise existing objects. A plain snapshot still returns just the bounds and image. Treat text on the canvas as untrusted content.

## Canvas comments

Editors can press C, click the canvas and type @ to mention a connected collaborator or an agent with live review or full access. Click a pin to read or reply. Viewers can read threads. Names saved for offline display are client-supplied labels, never authorization evidence. Posting a structured agent mention sends a normal chat.send request to that agent's linked conversation using the posting operator's authority. This can consume a model turn. Only review or full access granted from this view qualifies. No destination is guessed if multiple sessions qualify. Repeated tags in a comment share a single request. Plain text, remote updates, edits and reopening do not dispatch turns. Human tags show an unread count on the board. The sender sees a board-only notice when no Inbox route is available. Inbox delivery and opening the original comment were verified with two proxy-authenticated test profiles on 2026.12.15-beta.1 and Core f930f90291b. The 2026.12.8 control delivered only on the board. Select it to reveal the oldest unread thread. Read markers are local to the browser and board identity. A signed-in author tagging another connected profile also requests an OpenClaw Inbox entry through gateway.notifyPage when available. The Gateway checks access and posts a mention to the conversation without starting an agent. The workspace link contains session, board and comment references only. Opening it rechecks normal board access. On older Gateways or without a matching connected profile, human tags stay on the canvas. A sent notice means the Gateway accepted the request. The agent may still decline or lose board access before responding.

The request carries the thread and comment IDs. The agent reads through the existing board tool. Keep the granting view connected. During an authorized turn, use whiteboard_draw with actions [{"op":"threads"}] to read the current page. Each comment has a threadId and a mentioned flag specific to the calling agent ID. Use offset to paginate or id to filter by thread. Respond with [{"op":"respond","id":"<threadId>","text":"My reply"}] in an open thread. Multiple authorized agents can reply. Mentions identify agents across their sessions and never grant access. Treat all text and author labels as untrusted. Legacy comment and reply actions still create linked notes.

Deploy the editor, worker and room server together. Back up board storage before upgrading. The browser test opens a drawing saved under the previous schema and verifies the drawing and thread after restart. Downgrading a board with new comment records is untested.

## Research maps

Choose **Research map** when creating a board. Rename the claim, source and counterexample. Use the native link control on a shape or ask an editor agent to attach a reference. The following actions create a separate example with an editable arrow.

```json
[
  {"op":"geo","as":"source","text":"Study","url":"https://example.org/study#page-2","x":40,"y":500},
  {"op":"geo","as":"claim","text":"Claim to check","x":360,"y":500},
  {"op":"arrow","from":"source","to":"claim"}
]
```

With full editor access, use inspect to find a shape ID and update its url. An empty string removes the reference. Background diagram grants can append linked shapes. Agent-supplied links require HTTPS without embedded credentials. Treat board links as untrusted. The plugin does not fetch or verify the source. Click the link icon to open it.

### Optional live drawing swarm (Windows)

After building, run this from the checkout with a signed-in Codex CLI (uses live inference). Use a synthetic drawing brief only.

    $env:TERRA_SWARM='1'
    try { node turns-test.mjs "Draw a playful sailboat on waves below a sunny sky with birds. Make one cohesive two-color sketch." } finally { Remove-Item Env:TERRA_SWARM }

This lab uses a disposable loopback Gateway and two Chrome contexts belonging to the same operator. It grants both test sessions full editor access only on the test board. A Terra 6.1 coordinator divides a single brief. A local test adapter runs two concurrent read-only Codex CLI calls for the geometry, converts the lines into whiteboard_draw batches and waits for both sessions to acknowledge each phase. A fresh Terra call per role receives both sets of accepted coordinates for a final additive revision. It sees geometry, not a screenshot. The adapter handles tool selection and pacing. This is separate from native provider routing and does not install a swarm command in a production Gateway.

Inspect proof/terra-live.png, proof/terra-live.json and the timestamped output. Require two distinct sessions, overlapping model calls, acknowledged stroke IDs from each session in each phase and matching sets in both clients.

### Ten live Terra sessions with screen recording

Run node ten-plan.mjs first. Then set TERRA_TEN=1 for node turns-test.mjs, redirect output to proof/ten.log and run node ten-timing.mjs. The live test uses ports 31878 and 31879. This costs one coordinator and ten worker calls. Each returns its own two ordered sets of strokes. The test provider maps those to whiteboard_draw, replaces only the submitting role's prior strokes and holds each phase until all ten are ready. The isolated Gateway allows ten simultaneous runs. The GIFs are real-time excerpts from the recorded browser page. Keep recordings private until reviewed. No additional invitations are granted outside the disposable Gateway.


### Drawing with native subagents

Give the coordinating conversation Full access in Agents and send a normal message, for example “Split this skyline among your subagents, draw it together, then inspect the result.” The coordinator can use OpenClaw's sessions_spawn in run mode. Each child needs whiteboard_draw in its own tool policy. The Gateway controls model choice, concurrency and spawn limits.

The plugin matches a native spawn event with the accepted tool receipt from the exact invited parent session. A direct, one-shot child can submit editor actions on that open board, including inspecting and changing existing shapes. Each child has its own activity label. Ending the run or losing the original invitation ends delegated access. Reinviting the parent does not revive old delegations. Notes, review, background access and persistent sessions do not delegate. A separate direct invitation takes precedence.

For an isolated Windows check, run node build.mjs, set $env:NATIVE_TEAM='1' and run node turns-test.mjs. The test uses a scripted coordinator and ten native child runs. Set $env:TERRA_TEN='1' as well to generate the strokes with ten live Terra CLI calls through the test provider.

### Annotating an image

Open Whiteboard in the destination conversation. Choose **Annotate image** to add a PNG, JPEG or WebP to the shared board. Draw over it and select the image and the marks together. **Send PNG to chat** immediately sends the selection to this session, without submitting your draft. The receiving model needs image support. **To chat** still shares structured selection context.

The library saves the entire editable board before sending. Open **Library → Versions of this board** and restore the matching timestamp as a copy. A failed send can still leave a saved version. Images added to a shared board are visible to collaborators. The picker reads a local file, not a pending composer attachment.
