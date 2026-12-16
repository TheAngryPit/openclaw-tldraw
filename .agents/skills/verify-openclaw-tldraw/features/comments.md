# Native comments

## User journey
Return to Main in the first Workshop window after the Settings sequence. Use Comment on the toolbar, click the canvas, post Check the prototype and reply Review complete under that pin.

## Live proof
Run [the current build lane](../SKILL.md#launch). settings.mjs checks the first board is live and still contains Later edit. Inspect proof/thread.png for both messages in the same thread. Require Native comment and reply on Main passed in stdout.log.

## Limits
Both clients use the same synthetic owner. This does not establish profile isolation or delivery. For a separate Inbox check, use two signed-in profiles with access to one session and a Gateway exposing api.runtime.gateway.notifyPage. Mention the other connected profile and open the resulting Inbox entry as that person. Verify the correct board and thread. A board-only unread indicator or a mocked SDK result cannot prove delivery. The 2026.12.8 lab lacks this method.
