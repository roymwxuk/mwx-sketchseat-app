# 0010. The standard plan has the drawing's exact size, marker size and positions

- Status: Accepted (trial, like ADR 0008)
- Date: 2026-11-28
- Supersedes in part: [ADR 0009](0009-standard-plan-keeps-drawn-positions.md) (smaller buttons on the plan, and pulling edge tables inside); [ADR 0008](0008-standardised-floor-plan-view.md) (plan width up to 60rem)

## Context

The plan was drawn at the full width of the page, up to 60rem, while the drawing is shown at its own size, at most 65% of the viewport height. Its markers were also smaller than in the drawing view. Toggling between the views therefore changed the size of the map and of every table and seat, which made comparing them hard.

## Decision

- In plan mode, the drawing image stays in place but invisible, so the map keeps exactly the drawing's width and height. The SVG plan fills that box. Its view box has the image's aspect ratio, so it is never distorted.
- Every table and bar seat sits at exactly the same position in both views. Edge tables are no longer pulled inside the plan; chairs near the edge may overhang it.
- The plan's frame is an outline, not a border, so it does not shrink the drawing area or offset the plan from the markers.
- Table and bar-seat buttons on the plan use the same size and style as in the drawing view. The editor's preview labels match the editor markers.
- The editor preview uses an invisible copy of the draft image in the same way.

## Consequences

- Switching between **Standard plan** and **Original drawing** changes only the background. The map size and every marker's position and size stay put.
- The plan is as large as the drawing is displayed. A small image gives a small plan.
