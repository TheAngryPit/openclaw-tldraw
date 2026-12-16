# Control UI integration

Checked against the installed 2026.12.8 SDK and [Core bb38c75abe2](https://github.com/openclaw/openclaw/tree/bb38c75abe24df7ae9ac7cf749d163ef607a9d54). The native controls were tested on the installed 2026.12.8 package in isolation and on a second lab Gateway using [#222619 at 9d57c9e7a69](https://github.com/openclaw/openclaw/pull/222619). The Control UI SDK entry, component definitions and host component adapter match the inspected main revision.

| Surface | Host responsibility | Plugin responsibility |
| --- | --- | --- |
| Permissions and Library | mountDialog handles focus and dismissal | Content, grant descriptions and validation |
| Agents and access | mountAgentPicker, mountSelectPicker, sessions.observe | Filter, conversation membership and board-specific levels |
| Templates | mountSelectPicker | Templates, storage and creation |
| Notifications | ui.showToast on newer hosts, Gateway notifyPage for supported Inbox delivery | Inline fallback on older hosts, persistent errors, unread comment navigation |
| Conversation | Inline view, widget, page, panel, dock, composer and actions | Shared drawing and context |
| Presence | Authenticated session and agent avatars | tldraw presence, cursor colors and following |
| Review card | Session authorization and sync access | Collaborative state, no privileged approval |

The host SDK supplies no general board grant manager. The plugin checks the current session, connection and tool policy before granting scoped access. Closing the dialog does not revoke a grant. Background access expires after 15 minutes or disconnect. Keep native execution approvals independent.

Settings rows and status controls are scoped to Settings. Ordinary buttons, checkboxes, text and file inputs use HTML and host theme tokens. Appearance controls for agent profiles would change the wrong object. Board colors, drawing tools and comments stay with tldraw.

[Core session read support](https://github.com/openclaw/openclaw/pull/222619) is required for viewerAccess. The [main descriptor](https://github.com/openclaw/openclaw/blob/bb38c75abe24df7ae9ac7cf749d163ef607a9d54/src/gateway/methods/descriptor.ts#L34-L36) only declares write mode. Never substitute write access to emulate a viewer. No additional Core change is required for the native pickers or dialogs.

## Reproduce

Build with `node build.mjs`, set TLDRAW_TEST_CLI to the built test Core openclaw.mjs and run these separately with free loopback ports.

- `node native-test.mjs --controls` checks temporary access, confirmations, delegation, revocation and Decision flow creation.
- `node full-test.mjs` exercises two agents on an isolated Gateway. Inspect and snapshot must return 200 and 403 respectively under review. Inspect must return 403 after revocation. Full access must permit updates and snapshots.
- `node turns-test.mjs --show-board --inline-card` uses a synthetic tool selection and two browser contexts to verify an inline card and reload.
