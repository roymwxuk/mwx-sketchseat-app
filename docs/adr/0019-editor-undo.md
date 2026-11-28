# 0019. The editor undoes additions, removals and moves, without redo

- Status: Accepted
- Date: 2026-11-28

## Context

Owners correct AI-mapped plans by hand, and a misclick can remove a door, a table or the whole room outline. Until the draft is saved, the only recovery was **Reload floor plan**, which discards every unsaved change. The owner asked for undo that covers adding, removing and moving items, without redo.

## Decision

- The editor keeps an in-memory list of undo steps, up to 50, newest last. **Undo** in the toolbar's Edit group, or Ctrl+Z (⌘Z on a Mac), reverses the newest step. Its tooltip names the step, for example "Undo remove Entrance".
- Steps are recorded for:
  - **adding:** an item from **Add item**, a door, or **Add selected** AI suggestions (markers, outline and doors together as one step);
  - **removing:** an item or door, **Remove room outline**, or **Remove doors**;
  - **moving:** dragging a marker or door (one step from press to release), or typing a new X or Y.
- Each step reverses only its own action, on the same objects. A removed item returns to its old place in the list. Edits to labels, capacities, kinds, shapes, bar numbers and door type, handing, width or label are not recorded, and undoing a move or removal keeps them.
- There is no redo.
- **Save draft**, **Apply**, **Publish** and **Reload floor plan** replace the draft with the server's copy, which has new versions and table IDs, so they clear the history. A page reload clears it too.
- Ctrl+Z is left to the browser while a text field or menu has focus, so typing keeps its own undo.

## Alternatives considered

- **Snapshot the whole draft before each change.** Simpler, but undoing an addition would also roll back any rename or capacity change made since, which this feature must not touch.
- **Undo across saves.** Would need server-side history of draft versions, and restoring old table IDs could conflict with bookings. Saving is the commit point instead.
- **Undo and redo.** Not requested, and redo would need clearing rules whenever a new action follows an undo.

## Consequences

- Accidental removals and drags can be reversed until the draft is saved.
- After saving, a mistake is fixed by hand, or by reloading the last saved draft before saving.
- Field edits are not undoable through this feature. The browser's own field undo still works while editing a field.
