# Architecture decision records

Each record captures one significant decision: its context, the decision, the alternatives considered and the consequences. Records are numbered and never rewritten after acceptance. A later record supersedes an earlier one instead.

This repository holds the records about the web app: the standard plan view, editor undo and the English and Japanese UI. SketchSeat numbers its records in one sequence across both repositories, so the gaps here (0001–0007, 0011–0018) are records in the API repository: booking, bar seats, reservations, auth and AI extraction. Paths written in the records, such as `app/src/main.ts`, date from when both halves shared one folder; in this repository they are `src/main.ts`.

| ADR | Title | Status | Date |
| --- | --- | --- | --- |
| [0008](0008-standardised-floor-plan-view.md) | A standardised floor plan view, alongside the original drawing | Accepted (trial), partly superseded by 0009 | 2026-11-28 |
| [0009](0009-standard-plan-keeps-drawn-positions.md) | The standard plan keeps drawn positions, and the grid is background only | Accepted (trial), partly superseded by 0010 | 2026-11-28 |
| [0010](0010-standard-plan-matches-drawing-size.md) | The standard plan has the drawing's exact size, marker size and positions | Accepted (trial) | 2026-11-28 |
| [0019](0019-editor-undo.md) | The editor undoes additions, removals and moves, without redo | Accepted | 2026-11-28 |
| [0020](0020-english-and-japanese-ui.md) | The web app is available in English and Japanese, from an in-house message catalog | Accepted | 2026-11-28 |

ADR 0008 also added two display fields to the API's `table_placement` table (migration `V9`); the migration itself lives in the API repository.

New records take the next number in the shared sequence. Use the format in the API repository's ADR index.
