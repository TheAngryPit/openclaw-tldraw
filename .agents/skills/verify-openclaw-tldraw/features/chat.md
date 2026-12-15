# Board beside chat

## Sub-features
Keep the chosen drawing beside its conversation.

## How to get to it (user POV)
On Decision map choose Board + chat.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Wait for Back to chat, Decision map and Decision inside the visible board. Inspect library-chat.png for the conversation and diagram together.

## Gotchas
A visible chat alone does not establish that the correct drawing survived. Reload persistence is outside this check.
