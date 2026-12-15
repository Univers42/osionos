# 0013. With glass controls, the launcher grows out of the header pill's own glass

- Status: accepted. Supersedes 0012 where Refracting glass controls are on; 0012 still holds for
  Painted, reduced motion with no glass, and the phone shell.
- Date: 2026-12-15
- Deciders: the owner ("the search bar should be like the library's Select, not two components");
  devil ruling "glass kit 4" (G4-13..G4-18, re-ruled G4-18a-g)

## Context

Under 0012 the open launcher is a second surface: a clip-path grows a CSS panel over the pill,
and a closing shell shrinks back into it. With the liquid-glass library's controls the pill is a
glass body, and the panel over it read as a separate component placed on top of it.

## Decision

Where the app gives the library's popup glass (Refracting, not small lens), the kit Modal takes
`glassAnchor` (the pill). The pill's glass grows into the dialog (`opening: "grow"`) and goes back
into it on close; 0012's placement (`openInPlace`, pinned over the field) is kept, its clip and
shell step aside.

- The Modal stays mounted while the glass goes back in. From the first frame of the close it is
  hidden, inert and not modal; focus, the trap, Escape and the scroll lock end with `open` (G4-13).
- ⌘K while it closes keeps the same dialog and the first key typed (G4-14).
- A key moves it as a pointer does (vendor patch P10); other popups still snap on a key.
- While the popup is out the pill keeps one glass, the popup's (the body's canvas is hidden).
- A pill with no box (the phone shell) keeps 0012 (G4-16). `launcherMotion.ts` stays for it and
  for Painted (G4-17).

## Consequences

- `glassLauncher.spec.mjs` pins the behaviour; `launcher.spec.mjs` LC10 pins 0012 under Painted.
- `glassLauncher.perf.spec.mjs` (production build, software GL, 5 runs, 2026-12-15): open p95
  css 37 ms, glass 69 ms (worst 77, cap 100); layers glass − css 4, worst 6 (cap 6); 1 context;
  0 draws at rest from 5 s and 10 s, with reduced motion from 2 s, and 3 s after a close. The
  css + 20 ms open cap is measured on the owner's Mac (G4-29).
- Does not: give the phone shell the glass, or make the menus and the Dropdown move on a key.

## Amendment 2026-12-15: the Select's shape, not a grown dialog

The owner saw the grown dialog (`opening: "grow"`) and rejected it: the dialog's own input
appeared over the pill with a second placeholder, and the footer showed before the glass reached
it. Recorded side by side with the library's Select (its docs page, same harness, CDP frames),
the Select keeps its trigger and swells a separate list out of it on a neck, rows fading in after
the body. The launcher now does the same:

- `glassMotion={{ opening: "stretch", keys: "play" }}`: the list swells out under the pill; a key
  plays the motion too (P10 widened to a `keys: 'play'` option).
- In glass the input row is pinned on the pill (`[data-launcher-input]`, the pill's rect, its
  type size), so typing happens in the pill; the pill's own label, icon and shortcut hide while
  the panel is mounted. The panel hangs 10 px under the pill, as wide as the pill or 480 px.
- The section headers and the footer are glass items: they fade in with the rows.
- The input's grey focus wash steps aside in glass (the input already asked for no ring); the
  caret and the open list mark focus, and the pill gets the app's ring back when focus returns.

