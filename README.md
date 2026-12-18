# tldraw for OpenClaw 🎨 — Draw where you talk

Open a whiteboard in an OpenClaw conversation. People can draw together, ask an agent to edit the same shapes and keep talking while the board changes.

![Two participants editing a Plan to Build flowchart in OpenClaw](docs/board.png)

## Why I built this

I think tldraw and OpenClaw are a match made in heaven. I wanted to be able to sketch a flow with a friend, point at a box and say “move this step before checkout.” Then either of us could grab what the agent just drew and keep going.

That’s why I chose a hybrid approach. Sometimes a sketch belongs right there between two messages. Sometimes you need the whole screen, two people and a few agents. And sometimes someone has already shared a perfectly good tldraw.com file.

| Where you start | What happens |
| --- | --- |
| In an OpenClaw conversation | The tldraw SDK powers a shared board. Open it inline, in a larger panel or in a dashboard. Everyone edits the same shapes within their permissions. |
| With a tldraw.com link | Open the hosted file with its existing sharing settings. Signing in may require a separate browser tab. The file stays on tldraw.com. There’s no automatic sync with the session board. |

I’d love to see shared canvases become a building block for OpenClaw 2.5. Or 3.0, depending on how quickly someone draws a new version number. 😄

This is an independent developer preview. [See the roadmap](docs/roadmap.md) or [try the component example](examples/design-review.mjs).

## Install

This unofficial developer preview runs native UI code in your Control UI. Use a disposable Gateway profile with native plugin UI enabled. Review the code and requested capabilities first. The flags trust this local build and accept its capabilities. The compatibility scanner flagged generated code and global assignments in the bundle and could not scan the entire worker. From the repository root with Node 26 and npm, build the local plugin and install it into that profile.

```sh
npm ci --ignore-scripts
node build.mjs
openclaw --profile board-lab plugins install ./release --force --accept-capabilities
openclaw --profile board-lab plugins enable tldraw
```

Restart the **board-lab** Gateway and open its Control UI. Use the source checkout for these instructions. Earlier preview archives have fewer features.

## Quick start

The toolbar, menus and buttons follow your Control UI theme, including custom themes. Each person can choose their own theme for the same board. To show your photo beside your cursor in another editor's window, set a profile photo in OpenClaw. If the photo is unavailable, the cursor keeps its name. The demo portraits and accounts stay out of the installation.

1. Open a conversation and click **Whiteboard** beside the attachment button.
2. Draw a rectangle. Open the same conversation in a second browser with editor access.
3. Move the rectangle in the second browser. Watch it move in the first, then undo the move.

To try the boards from the film, open **Library → Maré examples → Pencil to packaging**. Drag one pencil stroke, bend the red curve, then move the bottle mockup. Each example opens as a new board in the session. [Explore all 18 boards](examples/mare/).

Try pasting this into the canvas. Drag either box to see the connector follow.

```mermaid
flowchart LR
  A[Plan] --> B[Build]
```

## Bring the board into chat

Try “Map out Research, Build and Launch so we can rearrange the steps together.” The bundled tldraw skill guides the agent toward editable boards for collaborative work. Ask for `/tldraw` on hosts with skill commands. Set `plugins.entries.tldraw.config.suggestions` to `explicit` to discourage automatic suggestions. This guides the model and does not change permissions.

For a new diagram, grant the conversation access under **Agents → Allow diagrams for 15 minutes**. You can close the panel. Keep a quick sketch in chat or open the same session board on a larger screen. Each participant can use their own viewport.

On a host with inline plugin views, ask your agent to show the board using `whiteboard_show`. The message stores a board reference. Opening the conversation again loads the current drawing with your current permissions. Showing a board grants the agent no drawing rights.

For a dashboard, use the plugin widget kind `tldraw:canvas` with `boardId` set to `main`. The host supplies the session. A widget without mutation access requests a read-only connection.

| Surface | Evidence |
| --- | --- |
| Conversation | Two Chrome clients opened a seeded tool result on a test Gateway. Only the editor could draw. In a separate test, Terra 6.1 chose an editable board for a launch plan through the native Codex provider. The 11 cards appeared inline and the board reopened after reload. |
| Dashboard | A native dashboard on the test Gateway synced two pen strokes between an editor and a viewer. The viewer could not add a stroke. |

![Live board restored in the conversation after a tool call](docs/inline.png)

## Work with people and agents

**Agents** opens the Control UI permissions dialog for this board. Filter by agent, check a conversation and choose its access level. Uncheck it to revoke. These grants apply to the board. They do not modify the person's Gateway role. See [Control UI integration](docs/control-ui.md) for SDK requirements and test coverage.

Open **Agents** to grant drawing access. Ask an agent to change a shape someone else drew. Use the same board for follow-up edits. Revoke its access when finished.

Read-only participants need a Gateway with [session read authority](https://github.com/openclaw/openclaw/pull/222619) and `plugins.entries.tldraw.config.viewerAccess` enabled. Keep it disabled on older Gateways. A viewer can still copy visible information.

A tldraw.com link opens a separately hosted file. Its owner controls sharing on tldraw.com. Local board roles do not grant access there.

## Point from a second screen

1. Open the same session board on both devices. On the drawing device choose **Agents → This conversation → Review and comment**. Use **Full access** only for edits. Leave the other screen unlinked.
2. Tap **Point**, then tap a shape with the Pencil, a finger or a mouse. Leave the shape selected and the board open. Ask in chat or in a Talk client that consults that session's agent, “What does this one say?”
3. Returning to the same live view restores the point if that shape is still selected. This does not renew an agent invitation. **Clear point** removes the reference. Changing selection also clears it. Linking two live editors to the same conversation makes the reference ambiguous. Unlink one and retry.

The reference belongs to the linked editor. Anyone able to direct the invited conversation can ask about it. It does not identify a speaker. The tool reads the current shape ID, text, geometry and related shape metadata, without sending a screenshot or microphone data. Existing access policy applies. A Talk client that does not consult the agent or excludes `whiteboard_draw` cannot resolve a point.

## Visual workflows

Select labelled cards and the arrows between them, or select a grouped Mermaid flowchart. Choose **Workflow to chat** alongside the conversation. OpenClaw shows an editable draft proposal with your current text and a snapshot of the steps in dependency order. Use or dismiss the proposal, then edit and send from chat when ready. Changes on the board do not update a pending draft. Use plain arrows. Conditions, loops and separate per-step tool bindings are not supported.

## Project checklist

Create **Project checklist** from Library. Select a card and use **Mark done** or **Reopen task**. Each card is an ordinary tldraw shape. Completed cards use a dashed green outline. The shared completion flag lives in `meta.completed`, independently of the card label. Select one or more checklist cards and use **Workboard to chat** to propose a review in the native composer. This snapshots selected tasks only. The agent needs its own Workboard tools and permissions. This action neither creates cards nor keeps them in sync. For a variation, add a template in `toolkit.mjs`, expose it in `library.tsx`, then use `meta.template` in `board-actions.tsx` to offer actions for that template. The standard sync schema stays unchanged.

## Sketch to prototype

1. Select the rough drawing. Under **Agents**, grant **This conversation** full board access if you trust the agent to edit the board. Keep the board open.
2. Enter optional instructions such as “Make a checkout flow and give me a way back.” Click **Make prototype**. This saves a version and sends a PNG of your selection, the selected shape IDs and your instructions to the conversation. Use a vision model with access to `whiteboard_draw`.
3. Click the play marker on a linked shape to focus its destination frame. Each participant can explore independently. Select the frame or a linked button together with your markup, describe the change and click **Revise prototype**.

These are editable tldraw shapes. The links move the camera within the current page. They never submit a form, run generated JavaScript or charge a customer.

4. Select a shape on the page and use **Screens to chat** to propose the layout in the conversation, or **Copy screens** to copy JSON for all frames and their direct children, including coordinates and navigation targets. Review the data before sharing. This is a layout reference, not runnable application code.

![Cart frame generated from a Checkout sketch in the guided Terra test](docs/prototype.png)

## Roadmap

The [full roadmap](docs/roadmap.md) tracks 21 completed items, 9 in progress and 7 planned. These are priorities for discussion, with no release dates attached.

| Stage | What we want people to do |
| --- | --- |
| Working in the preview | Sketch together, follow cursors, mention people in comments, recover a version, annotate images and turn Mermaid into editable shapes. Agents can inspect the viewport and edit the same objects. |
| First | Verify the same live board in Windows Canvas and inline chat, then connect a live task and test pen and voice feedback. |
| Other checks | Check permissions with real sign-ins, custom themes and an existing tldraw.com file. |
| Sketch to prototype | Select a wireframe, ask an agent to build a preview, mark up the result and iterate in the same conversation. |
| Visual workflows | Review a diagram and send steps to chat. Direct tool bindings and per-step results are still planned. |
| Hosted boards | Let agents edit an open tldraw.com file through the official MCP integration, respecting the file owner's sharing settings. |
| Custom experiences | Use a shared project checklist on native shapes. Custom shape types and migrations are still planned. |
| Later | Explore background work after disconnect and autonomous coordination through native subagents. Cross-Gateway collaboration belongs in a broader OpenClaw design. |

## Embed a live board in another Control UI plugin

Use [Design review](examples/design-review.mjs) to put the session's shared drawing alongside your own UI. Enable Whiteboard in the same Control UI window and bundle this small client with your plugin. Whiteboard supplies the editor, theme and live Gateway connection. Give the container a height.

```js
import { mountBoard } from 'openclaw-tldraw/canvas'

function mount(container, context) {
  const options = next => ({
    host: next.host,
    sessionKey: next.props.sessionKey,
    boardId: 'main',
    canMutate: next.props.canMutate === true,
  })
  const board = mountBoard(container, options(context))
  return {
    update(next) { board.update(options(next)) },
    dispose() { board.dispose() },
  }
}
```

Pass the host's current session and permissions on every change. Omit `canMutate` for a read-only preview. Viewing requires `viewerAccess` and a Gateway with session read authorization. An edit request still needs Gateway approval. Embedded boards do not expose grant controls. If Whiteboard loads later the preview waits for it.

## Add an interactive component to the board

A trusted Control UI plugin can register a component during activation. Open **Library → Add to this board → Review card** with [Design review](examples/design-review.mjs) enabled. One editor can approve the card and another can reopen it. The decision is shared board data, not a signed approval or an external action.

```js
import { registerBoardComponent } from 'openclaw-tldraw/canvas'

const unregister = registerBoardComponent({
  id: 'my-plugin/counter', label: 'Counter', version: 1, initial: 0,
  validate: Number.isSafeInteger,
  describe: count => `Count ${count}`,
  render(root, { state, readOnly, update }) {
    const button = document.createElement('button')
    button.style.pointerEvents = 'auto'
    button.textContent = `Count ${state}`
    button.disabled = readOnly
    button.onpointerdown = event => event.stopPropagation()
    button.onclick = () => update(current => current + 1)
    root.append(button)
  },
})
// Call unregister() when the host deactivates your plugin.
```

- Use a unique lowercase `plugin/component` ID. Install the same plugin on each client that needs its controls. An ordinary rectangle carries the text from `describe` plus versioned JSON in `meta.ocComponent`. No client downloads executable code from a board.
- Treat board state as untrusted. Validate it, use textContent for labels and keep secrets out of the board. Render can return a cleanup function. Re-rendering replaces the controls. Keep the card background draggable by enabling pointer events only on interactive elements.
- The Gateway still authorizes edits. The updater reads the latest local state. Concurrent writes to the same value follow ordinary tldraw conflict handling. Do not use the example as an atomic counter.
- For older data, supply a pure `migrate(previous, fromVersion)` that returns the current format. The next edit saves it. Missing definitions, unsupported versions and rejected data display the native text instead. No Gateway schema change is required.

## Build with the toolkit

Import the optional ESM entry from the locally built package. It runs without a Gateway, React or tldraw dependencies. The Whiteboard uses the same template, workflow and prototype helpers.

```js
import { boardRef, dashboardBoard, diagram } from 'openclaw-tldraw/toolkit'

const inlineArgs = boardRef('main')
const dashboardArgs = dashboardBoard('Planning', 'main')
const actions = diagram('flow')
actions[0].text = 'What should we build?'
```

These are data builders. Use the authorized host's whiteboard_show, dashboard and whiteboard_draw tools respectively. The host resolves the session and permissions. No helper opens a connection or grants access. Only use the advertised tldraw:canvas kind. The inline view belongs to the tldraw plugin.

- `diagram` returns independent editable action lists for flow, research, retro and checklist. Checklist actions alone do not set Library template metadata.
- `workflow` orders labelled shapes and bound arrows. `prototypeScreens` selects frames and direct children. `workboardDraft` formats task data for review.
- For editable collaborative requests, the bundled skill recommends a live board. This does not replace Core's /visualize command or register a renderer inside show_widget. A model can still choose another format.

## Development

Use Chrome for the browser tests. See the [developer guide](docs/guide.md) for the OpenClaw SDK checkout, media storage, recovery, permissions and multiplayer tests.

```sh
node build.mjs
node --test access.test.mjs test.mjs
```

## License

This repository declares no open-source license. Review the [tldraw SDK license](https://tldraw.dev/community/license) before deploying or distributing a build.
