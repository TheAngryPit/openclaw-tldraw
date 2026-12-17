# Whiteboard roadmap

17 December 2026. Done refers to the specific behavior tested. Each entry describes its limits.

## Delivery order

| Priority | Work | Evidence needed |
| --- | --- | --- |
| First | 33 with 5 and 30 | One shared board inside Windows Canvas and chat |
| P0 | 34, then 32 and 35 | One live task and one physical pen and voice edit |
| P1 | 36, then 22 and 37 | Reopen decisions and verify a source change |
| Parallel checks | 31, 27, 11, 24 | Preferences, themes and hosted access |
| Deferred | 4, 29, 10 | Background autonomy, swarm coordination and cross-Gateway work |

Core owns generic host controls ([#225548](https://github.com/openclaw/openclaw/issues/225548)), scoped grants ([#225549](https://github.com/openclaw/openclaw/issues/225549)) and identity. The plugin owns shared editing, object adapters and visual feedback. Domain workflows belong in downstream extensions. No new collaboration mode is required.

## 1. Real-time board sync (Done)

Two Chrome contexts exchanged shapes and arrows on the same operator account. Distinct accounts are tracked in 13.

## 2. Board library and templates (Done)

Create, duplicate, save and restore copies. Decision flow tested in two browsers. Automatic history is 06.

## 3. Agent drawing and editing (Done)

Two simulated agents drew separate strokes of a single house concurrently. Two Chrome clients received both shape IDs. See 18 for the live ten-agent run.

## 4. Autonomous background agents (Partial)

Timed grants support notes, diagrams and browser editing. Connection loss ends access. No autonomous scheduler.

## 5. Native identities and roles (Partial)

People lists Gateway profiles and effective access. Two synthetic proxy identities connected as editors on isolated 2026.12.8. Both saw both editors. Browser fixtures verified Viewer and live revocation. Core f930f90291bd with explicit profile roles admitted the editor and denied the reader. Viewer access was off. Read mode still missing in 03d0bcd888f0. PR #222619 fff2970b1b0 passed live in two Chrome contexts with viewerAccess enabled. The editor and viewer saw the same two shape IDs after a denied write join and a viewer draw attempt. Real login methods and upstream approval remain pending. Board-only on 2026.12.8. Inbox opened the original thread on 2026.12.15-beta.1 and main f930f90291b.

## 6. Automatic version history (Done)

Recovered an older drawing into a separate board. Main retained the newer comment and reply. Tested disconnect, restart, scope, 12 snapshots and 32 MiB retention. Five-minute timer not timed in the UI.

## 7. Comments and mentions (Done)

15 Dec. Two proxy profiles verified Inbox delivery and opening the original comment on main f930f90291b and 2026.12.15-beta.1. On 2026.12.8 the sender sees a board-only notice. Two human profiles and two scripted agents replied in one native thread. Only Scout was tagged. Revocation blocked its next reply. A viewer reopened the thread and legacy drawing. A real isolated Gateway dispatched a tagged session and a synthetic model replied. Human unread alerts and direct thread navigation passed. Two authenticated profiles tested native Inbox delivery and reopened the original comment on 2026.12.15-beta.1.

## 8. Shared editing without locks (Done)

Supersedes the previous conflict guard. Two authorized agents moved and relabeled one shape concurrently. One corrected the text directly. Undo and redo kept x=365 and a later move to x=370 in both browsers. Undoing a move preserved text from another editor, including a new edit before redo. Concurrent label replacements converged on one text in both editors. Undo and redo preserved subsequent peer text while moving the shape. Same-axis moves converged on 380 in one run and 395 in another. Undo and redo preserved later peer positions. Same parent only. Recheck the internal history hook when upgrading tldraw.

## 9. Large files and media (Done)

PNG recovery passed in packaged Control UI. WebM played on a peer and a viewer after restart. Offline archive and restore preserved live boards, manual saves and checkpoints. Other codecs remain untested.

## 10. Cross-Gateway collaboration (Planned)

Deferred to a general OpenClaw design. Explore Reef for introductions only. Require scoped grants and revocation before live sync. No custom Gateway link in this plugin.

## 11. Sync with tldraw.com (Partial)

Codex created a shape visible in OpenClaw and an independent guest browser. Both browsers exchanged live edits and removed their test shapes. Page, selection and viewport links passed. Three simulated profiles passed. One editor lost access, including viewer fallback and reload. The other two exchanged new shapes in both directions. On a second hosted board the Codex guest drew a rectangle, the browser owner removed it and disabled sharing. Reopening failed in Codex and a fresh anonymous browser required login. Owner access survived reload. Original board verified too. An active anonymous guest lost the canvas. A fresh visit required sign-in. Sharing remained off after owner reload. Hosted sharing only offered link-wide access on these boards.

## 12. Native Control UI integration (Done)

Host palette, responsive controls and workspace recovery tested. Physical mobile and real agent avatar checks remain.

## 13. Independent participant permissions (Done)

Chrome test with simulated profiles passed. Two editors delegated independently. Revoking one invitation left the other active. Revoking the second editor disconnected their agent. The same profile rejoined as a viewer and could neither edit nor delegate. The native dialog and pickers were exercised against a real test Gateway. Review allowed inspection and denied capture. Revocation denied inspection. Full access allowed editing and capture. Original goal: two independent accounts. External authentication remains an optional integration check.

## 14. Two agent turns on one board (Done)

Gateway 2026.12.8 and plugin 0.10.2. Two shared-owner Chrome connections invited main for notes and scout for full access. Concurrent chat.send calls used synthetic model responses. Both tools returned Note added and both browsers displayed both unique notes. Original goal of live inference remains an optional integration check.

## 15. Live cursors and agent activity (Done)

Local candidate. Both Chrome clients mounted native main and scout avatars and showed both notes. Viewer followed two successive point actions and lost the marker after expiry. Movement follows reported actions only. No inferred pointer path.

## 16. Undo and redo across navigation (Done)

Packaged Control UI retained undo and redo across two switches. Same connection only, eight recent boards per surface. Changed drawings invalidate history.

## 17. Visual context for agents (Done)

Viewport PNG, page and editable shape IDs together. Verified with two browsers.

## 18. Swarm drawing from one request (Done)

Lab proof. Terra 6.1 divided one brief among ten parallel Terra workers. A local adapter synchronized their strokes in ten Gateway sessions. Two Chrome clients agreed on 20 boat strokes and 23 final strokes. Overlap 3.664 s and 3.180 s. Same operator. See 28 for native chat dispatch.

## 19. Annotate in chat (Done)

Local file picker on the shared board. Two clients saw the image and stroke. A synthetic vision provider received both in the same PNG. Restored a version and deleted the stroke independently. Pending chat attachments are unavailable in the composer SDK.

## 20. Editable Mermaid diagrams (Done)

Flowcharts, state diagrams, sequences and mind maps passed paste, sync, undo and redo. SQLite confirmed both arrow endpoints after redo. Packaged Control UI on fff2970b1b0 delivered a flowchart and undo to a viewer. 6,820,905 UI bytes. Paste can overlap existing shapes. Use a clear area.

## 21. Research maps (Done)

Editable claim, source and counterexample. A peer opened an intercepted HTTPS fixture with its fragment. Replacing and removing links and reopening a background citation after restart passed.

## 22. Sketch to prototype (Partial)

A selected Checkout sketch reached a test provider. Terra 6.1 produced linked Cart and Confirmed frames with guided layout constraints. Two browsers navigated both ways. In a separate run Terra revised a scripted prototype through a constrained adapter. Both clients saw Pay now on the original shape and followed its preserved link. Native Codex with Terra 6.1 created Cart and Confirmed from a selected sketch with explicit instructions. Both clients followed both links and saw the original button renamed Pay now. Copy screens returned its ID, label and target through a test clipboard. Freehand markup interpretation and downstream code generation remain unverified.

## 23. Visual workflows (Partial)

Decision flow opened a native Control UI composer proposal on an isolated Gateway. Dismiss kept the draft. Use appended three steps and prerequisites without sending. Grouped Mermaid and cycle checks passed in the browser fixture. Workboard to chat proposes selected tasks for review. Native run tracking, live task writes and execution remain pending.

## 24. Hosted agent editing (Planned)

Use official MCP on an open tldraw.com file. Test identity and concurrent edits independently of document sync in 11.

## 25. Native presence and accessibility (Done)

People uses native tldraw follow and stop. Enter toggled follow, Escape restored focus, slash chat reached the peer, and agent pointers had zero transition duration with reduced motion. Tested in separate browser contexts with simulated profiles.

## 26. Custom canvas experiences (Done)

Project checklist uses native shapes with template metadata and contextual actions. One Chrome client completed Draft, the second reopened it and the first saw the change. The packed toolkit entry passed four standalone consumer tests covering dashboard references, diagrams, workflows, prototypes and task drafts. A separate Design review plugin received a live rectangle from Whiteboard in view-only mode on an isolated Gateway with Core PR #222619. Browser fixtures also verified promotion to editor, drawing, downgrade and disposal through the canvas export. Design review also registered an interactive card via registerBoardComponent. A live Core #222619 Gateway delivered the approval to the read-only preview. Browser fixtures verified two-way changes, unloading, version migration on edit and a readable fallback on older clients. Components extend native rectangles with versioned JSON. Arbitrary custom geometry and new server-side shape schemas are outside this API.

## 27. Canvas styles and themes (Partial)

Two clients kept matching shape IDs in light and dark themes. Default strokes measured 15.87:1 and 17.00:1 against the canvas. Other palette colors and custom themes in simultaneous sessions remain pending.

## 28. Native subagents on the same board (Done)

One ordinary chat message. Only the coordinator was invited. Ten native sessions_spawn runs used Terra 6.1 through a test provider. The scripted coordinator inspected all 20 strokes. Two Chrome clients confirmed identical shape IDs. Parent revocation, expired runs, sandbox denial and review isolation passed. This replaces the separate dispatch form and composer action.

## 29. Agent-led swarm coordination (Partial)

Last priority. Native child execution works. A test provider assigns the slots and verifies all returned IDs. Verify autonomous planning and visual review with a live coordinator, including a correction on the same board.

## 30. Embedded boards in chat and dashboards (Done)

Two Chrome clients reopened a seeded conversation on the PR Gateway. Both saw the same two rectangles. The viewer could not draw. The native dashboard on the PR Gateway showed two matching editor strokes and no viewer stroke in a 444 x 392 widget. The pen toolbar and R shortcut worked without typing into chat. Terra 6.1 chose whiteboard_show via a test adapter. The Gateway executed it and Chrome restored the live board after reload. The adapter supplied the final text. Direct provider integration remains untested.

## 31. Natural board selection (Partial)

Terra 6.1 chose whiteboard_draw and whiteboard_show from a catalog of Gateway tools including show_widget. The request named no tool. The direct Codex run on Core 9d57c9e7a69 used the signed-in provider without a test adapter. With temporary diagram access, Chrome showed 11 cards and at least two arrows inline and restored the live board after reload. A /visualize prompt also produced ten editable cards and arrows through Terra and restored the board on reload. This proves an observed choice, not a Core routing guarantee. Test explicit preferences next.

## 32. Second screen and pen input (Partial)

A Chromium pen stroke with varying pressure reached a viewer from an inline editor at 1024 × 768. Point resolved Research while another browser pointed to Launch. Core 9d57c9e7a69 passed a synthetic transcript and consult event through its Talk controller. An adapter ran Terra 6.1 against the plugin test and returned Research to the mock voice bridge in 79 seconds. The adapter supplies the link between the controller and the browser fixture. A separate native Codex test placed two random labels on the board. A simulated pen selected one in one Chrome context. Terra 6.1 returned the exact label in the other context from a text question containing neither label, with Review access. The point survives a same-view remount without propagating to another participant. Verify physical Pencil, palm rejection, direct voice routing, microphone, speech playback and latency on iPadOS. Check for an official tldraw notes integration before planning live sync.

### Reproduce the direct tests

Build the plugin and set `TLDRAW_TEST_CLI` to the built Core checkout's `openclaw.mjs`. Run `node turns-test.mjs --direct-board` then `node turns-test.mjs --direct-point` and `node turns-test.mjs --direct-prototype`. All three use temporary Gateway state on loopback port 31878 and the user's signed-in Codex home. They consume real model usage and write screenshots under `proof/`. Use synthetic content only.

## 33. Native Windows Canvas (Planned)

Open the same board inline and on a paired Windows node through canvas.present. Verify edits both ways, viewer denial, revocation and reopen. Check embedded rendering versus browser handoff. Preserve URL restrictions and keep credentials out of links. Record any missing host capability before proposing Core changes.

## 34. Live objects and agent actions (Planned)

Connect one Workboard task by stable ID. A human and an agent use the same authorized action. Verify source updates, concurrent edits, viewer denial and revoked access. Reuse 23 and 26.

## 35. Spoken and handwritten feedback (Planned)

Circle a target and request an edit aloud. Verify the intended target changes while another participant moves it. Preserve unrelated edits. Depends on 32.

## 36. Project boards and visual history (Planned)

Reopen a project from another authorized thread. Compare the original selection with its current state and undo one change without losing later work. Reuse 6 and 16.

## 37. Prototype to source (Planned)

Link an editable preview to source, apply a scoped change and show the tested result beside the original. Preserve hand edits. Builds on 22.
