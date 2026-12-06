# 06 UX layout

The skeleton every screen hangs on. Decide it once; a screen that needs something else is a
propagation candidate or a documented exception.

## Decide

- **Screen skeleton**: the fixed zones and their order (example: status bar top, main window,
  page-specific bar bottom, command buttons in a right rail). For each zone: what belongs
  there, what never does, fixed or scrolling, min/max size.
- **Screen types**: list the screens the game has (main view, inventory, character, map,
  combat, dialogue, settings, menus…) and which skeleton variant each uses.
- **Navigation model**: how the player moves between screens (tabs, stack with back, modal
  overlays, hub and spokes), what "back" and "escape" do on every screen type, where the
  current location is shown.
- **Modality**: what may be modal (blocks the rest) and what is a non-blocking panel.
- **Responsiveness**: breakpoints; for each, what collapses, hides, stacks or moves (rails
  become drawers? side-by-side becomes tabs?). Minimum supported viewport and what happens
  below it.
- **Density**: comfortable vs compact, and whether the player can choose.
- **Persistence**: what layout state survives (open panels, scroll positions, column widths).

## Prose

<!-- Skeleton diagram (ASCII or image in canon/ui/), zone table, screen list, breakpoint table. -->

## Machine block

`tokens.yaml` → `layout` (zones, breakpoints, min viewport).
