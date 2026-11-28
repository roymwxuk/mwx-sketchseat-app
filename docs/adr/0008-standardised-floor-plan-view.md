# 0008. A standardised floor plan view, alongside the original drawing

- Status: Accepted (trial: the plan and the original drawing are both offered until one is chosen). Grid snapping, overlap resolution and sizes superseded by [ADR 0009](0009-standard-plan-keeps-drawn-positions.md).
- Date: 2026-11-28
- Related: ADR 0006 (API repository), ADR 0007 (API repository)

## Context

Customers booked on top of the restaurant's own drawing. Drawings vary widely in neatness, scale and style, so the booking view looked different for every restaurant, and a messy sketch made tables hard to read. The project owner wants a display that looks the same whatever the input, without losing the original until the new view has proven itself.

## Decision

The frontend draws a **standardised plan** as SVG from the published layout:

- A 24-column grid keeps the drawing's proportions. The number of rows follows the image's aspect ratio.
- **Tables** use one standard look, sized by capacity. A rectangular table is one cell for up to two guests and one cell wider for each further pair. A round table's diameter grows with capacity. Chairs are generated evenly around the table from its capacity, not copied from the drawing.
- **Bars** are a counter with stools one cell apart along the bar's main axis. The stools are grouped by bar number.
- Tables snap to the grid and move to the nearest free spot when their chairs would overlap a bar or another table. Bars are placed first, because they are long and least able to move.
- The existing booking buttons are positioned on the plan, so availability, selection and booking work the same in both views.

Customers see the plan by default, with a **Standard plan / Original drawing** toggle that is remembered in the browser. The editor has a read-only **Preview standard plan** option for checking a draft before publication.

Two display fields were added to `table_placement` (migration `V9`): `shape` (`rect` or `round`) and `bar_group` (which bar a bar seat belongs to; required for bar seats, empty for tables). The AI returns a shape per table (a circle, including one with an X, is `round`) and numbers the bars it finds. Both fields are editable in the editor and never affect booking.

## Alternatives considered

- **Snap stored coordinates in the editor.** Would make the drawing view tidier too, but changes data the owner placed deliberately, and still would not standardise shapes and chairs.
- **Render on the server (image or SVG).** One more endpoint and cache for something the browser can draw from data it already has.
- **Replace the drawing outright.** Rejected for now. The owner wants to compare both views on real plans first.
- **Use the AI's detected chair positions.** More faithful to the drawing, but brings back the variation the plan is meant to remove.

## Consequences

- Every restaurant's booking view looks alike and stays readable on small screens.
- The plan is an approximation. Relative positions are kept and overlaps resolved, but exact distances, walls and room shape are not shown. The original drawing remains available for that.
- Orientation of long tables is not modelled. Rectangular tables are drawn horizontally, and bars follow the direction of their stools.
- The counter is drawn on the side of the stools facing the middle of the room, which can be wrong for bars along an interior wall.
- When one view is chosen, this ADR should be superseded, and the other view either removed or kept as a secondary option.
