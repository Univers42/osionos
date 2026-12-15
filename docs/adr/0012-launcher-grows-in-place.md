# 0012. The launcher grows out of the top-bar field instead of opening centred

- Status: accepted; superseded for Refracting glass controls by 0013. Amends 0010, but only its L1 placement and motion.
- Date: 2026-12-06
- Deciders: product direction from the user; the builder of feat/launcher-inplace

## Context

- Under 0010, ⌘K or a click on the top-bar field opened a centred overlay, 680 px wide
  and 18 vh down. The field the user clicked stayed where it was, and a second input
  appeared somewhere else. The motion had no spatial cause: a scale and fade from the
  screen centre.
- The kit Modal owns the portal, `aria-modal`, the focus trap and restore, Escape, and
  the overlay click-to-close. It unmounts its dialog the moment `open` turns false. The
  LC2 key buffer and the LC6 Escape order are built on that Modal.

## Decision

On desktop and tablet, the open dialog is pinned over the field (`position: fixed`) and
the field grows sideways from its centre:
- At most 680 px wide, never narrower than the field.
- It is clamped to stay right of the menubar + 8 px and left of the viewport edge − 8 px
  (`src/widgets/top-bar/model/launcherAnchor.ts`).
- The menubar stays visible.

The results, action panel, pushed views and Quick AI drop down beneath the field, inside
the same panel.

- **Open.** A WAAPI `clip-path: inset()` animates from the field's rect to the full panel
  (`src/widgets/top-bar/ui/launcherMotion.ts`). The easing is `--osio-spring-smooth` and
  the duration is `--osio-dur-base`.
- **Close.** This runs inside `close()`, while the dialog is still mounted. An inert,
  `aria-hidden` shell takes the panel's place and its clip shrinks back into the field
  while it fades.
- **Interruption.** Each motion starts from the live computed clip of the element it
  replaces, so a reopen during a close carries on from where the close was, with no jump.
- **Reduced motion.** The field snaps to its open size, the list crossfades in over
  120 ms, and the shell fades out over 120 ms.
- **Phone (LC8).** Unchanged.

## Alternatives considered

- **Animate `width`/`left`.** This runs layout every frame on a panel that holds a list
  of up to 60 vh. Clip-path is paint-only and gives the same outline.
- **`transform: scaleX` from the field.** This stretches the text and the input during
  the motion, and counter-scaling the children costs a wrapper on every row.
- **Keep the dialog mounted through the close.** This changes the kit Modal or its
  unmount contract, which LC2, LC4 and LC6 rest on. The decorative shell leaves the Modal
  untouched.
- **View Transitions API.** Starting a new transition skips the running one to its end
  state, so a reopen during a close would jump.

## Consequences

- LC1–LC24 hold as before. Focus, Escape, the chord and the key buffer are still the
  kit Modal's.
- e2e checks:
  - `panelLayout` asserts the dropdown hangs from the field (it contains the field's
    edges and is centred on it unless clamped) and stays inside the viewport at 1440
    and 1024.
  - `launcher.spec` LC10 asserts the clip motion, the inert shell, interruption and the
    reduced-motion crossfade.
- The overlay is now transparent, with no scrim. Clicking outside still closes the
  launcher, the menubar included.
- Revert is the single feat commit. Without it, 0010's centred overlay comes back
  unchanged.
