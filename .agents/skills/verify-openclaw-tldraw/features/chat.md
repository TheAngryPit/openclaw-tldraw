# Board beside chat

## Point and Talk

Build the plugin with `node build.mjs`, then run `node --test --test-name-pattern="Talk reference" test.mjs`. Inspect proof/point.png. Verify different taps on two screens, no fallback to another person's point, denial with two linked screens, clear, repoint, review-only access and revocation. Set TLDRAW_LIVE_REFERENCE=1 for the optional Terra adapter using synthetic text. This does not test the microphone.

For device proof, open the same board on iPad and desktop. Grant Review only on iPad. Point at a randomly labelled shape with Pencil. Ask via desktop Talk without saying its label. Confirm the spoken response, then clear the point and check the next request asks for clarification. Check that handwriting still works after leaving Point.

## Sub-features
Keep the chosen drawing beside its conversation.

## How to get to it (user POV)
In client B open Library, select Decision map, then choose Board + chat and Fit board.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Wait for Back to chat, Decision map and Decision inside the visible board. Inspect library-chat.png for the conversation and diagram together.

## Gotchas
A visible chat alone does not establish that the correct drawing survived. Reload persistence is outside this check.

## Native subagent drawing

In a fresh Windows PowerShell with ports 31878 and 31879 free, run node build.mjs, set $env:NATIVE_TEAM='1' and run node turns-test.mjs. Only the main session should be invited. Check one ordinary Enter submission, ten accepted sessions_spawn calls, ten child tool results, parent inspection and identical shape IDs in two Chrome clients. Inspect proof/native-team.png. Run node --test access.test.mjs test.mjs for permission coverage.

With explicit live-model authorization, also set $env:TERRA_TEN='1' before the test. Expect ten gpt-6.1-terra completions and twenty matching strokes. The test provider maps child CLI output to actions. The coordinator is scripted. Do not claim autonomous planning or production proof.

## Image annotation

Build with node build.mjs and run node native-test.mjs --annotation with loopback ports 31738 and 31739 free. Check proof/annotation.png for the selected image and overlaid stroke. Confirm both objects reached the other client. The synthetic vision provider must receive yellow background and dark stroke pixels in one image. Restore a copy and delete only the stroke. The image must remain. This checks file selection, not reading an unsent chat attachment.

Build and run node native-test.mjs --prototype on the same isolated ports. Verify denied access before invitation, image delivery, both directions in two browser contexts and a second chat turn that preserves the linked shape ID. With an authorized Codex subscription, --terra-revision asks Terra to revise the scripted prototype. Use --terra instead for guided generation and revision. Only the synthetic selection and the whiteboard tool definition go to the model for generation. The adapter supplies the layout constraints and final acknowledgments.
