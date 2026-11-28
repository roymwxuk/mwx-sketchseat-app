# 0009. The standard plan keeps drawn positions, and the grid is background only

- Status: Accepted (trial, like ADR 0008). Smaller plan buttons and the edge-table exception superseded by [ADR 0010](0010-standard-plan-matches-drawing-size.md).
- Date: 2026-11-28
- Supersedes in part: [ADR 0008](0008-standardised-floor-plan-view.md) (grid snapping, overlap resolution and sizes)

## Context

The first standard plan ([ADR 0008](0008-standardised-floor-plan-view.md)) snapped tables to a 24-column grid, moved tables apart when their chairs overlapped, and respaced bar stools one cell apart. On a real plan this looked loose and moved tables away from where the owner drew them. The owner asked for a more compact plan based on the original positions, with the background only *looking like* a grid.

## Decision

- Tables and bar stools are drawn at their positions from the layout. Nothing is snapped or moved. The only exception is a table at the very edge, which is pulled in just far enough to keep its chairs inside the plan.
- The grid is decoration: 40 columns, with rows following the image's aspect ratio. Item sizes use the same unit, so the plan is about 40% more compact than before.
- Sizes: a rectangular table is 0.9 units deep and 0.9 units wide for up to two guests, plus 0.75 units for each further pair. A round table's diameter is 0.9 to 2.3 units by capacity. Chairs are 0.17-unit circles 0.3 units from the table edge.
- A bar counter runs from its first to its last stool, on the side facing the middle of the room.
- On the plan, booking buttons and editor labels are smaller, so they do not hide the tables.

The rest of ADR 0008 stands: standard shapes and chairs generated from capacity, shape and bar number on placements, the plan/drawing toggle, and the editor preview.

## Alternatives considered

- **Keep snapping with smaller cells.** Tidier alignment, but still moves items and can merge nearby tables onto the same cell.
- **Resolve overlaps only, without snapping.** Keeps most positions, but still moves tables the owner placed deliberately.

## Consequences

- The plan matches the owner's layout one to one, so the editor is where spacing is fixed. Overlapping markers in the draft overlap on the plan.
- Uneven stool spacing from the drawing is kept.
- The plan looks standard (shapes, chairs, colours, grid background) without changing where anything is.
