# Destructive commands in root search are out of scope

- Decided: 2026-12-05 · by devil (launcher ruling, LC15)
- Holds while: the destructive commands act immediately, with no undo

## The concept

The launcher puts commands next to pages in plain, unprefixed search. Every command can
be found by typing its name and pressing Enter. That includes Edit › Delete and anything
else that removes content.

## Why not

- `edit.delete` deletes the live block selection immediately (`src/widgets/top-bar/model/menus/editMenu.ts:35`).
  With fuzzy matching, "del", "de" or a typo can rank it first, and Enter runs it while
  the user believes they are opening a page.
- Today it is reachable only after typing `>`. That prefix makes it a deliberate choice.
- What would have to change: every destructive command gets a soft delete with a
  visible Undo, or a confirmation step. Either way an accidental Enter costs one click
  to reverse.

## Prior requests

- 2026-12-05 (launcher spec L2): commands appear in root search, ranked alongside pages.

## Reopen when

Each command flagged `destructive` has an Undo path, proven by an e2e test that runs the
command from the launcher and undoes it.
