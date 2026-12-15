# Live editing

## Sub-features
Draw together and see changes in both directions.

## How to get to it (user POV)
Open Workshop in both clients and click Whiteboard.

## Driving it with Playwright
Run the [launch command](../SKILL.md#launch) from the repository root. Use tools.rectangle for Idea in A and Prototype in B, then tools.arrow in A. Check one.png, two.png and native.png and the bidirectional log marker.

## Gotchas
These contexts share an owner. They cannot establish invited-user access.
