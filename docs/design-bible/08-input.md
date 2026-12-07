# 08 Input

## Decide

- **Primary input**: mouse and keyboard first? Touch supported? Gamepad?
- **Keyboard**: global shortcuts table (open map, inventory, end turn, escape…), per-screen
  shortcuts, how shortcuts are shown (underlined letter, hint badge), rebinding yes/no, focus
  order and visible focus ring, what Tab, arrows, Enter, Space and Escape do in lists, grids
  and dialogs.
- **Mouse**: left / right / middle click meanings, double click, hover behaviour, scroll and
  zoom, context menus yes/no.
- **Drag and drop**: where it exists (inventory, party order, map tokens), what the drag
  preview looks like, valid and invalid drop targets, and the mandatory keyboard alternative.
- **Touch**: minimum target size, gestures, long press as right click.
- **Text input**: where the player types (names, notes, free-text actions), autocomplete,
  submit key.
- **Conflicts**: how game shortcuts avoid browser shortcuts.

## Prose

### Primary input

Mouse and keyboard; every game action is a real `<button>` or link, so keyboard play is
complete through Tab, Enter and Space with no extra code. Touch is tolerated (44 px targets),
gestures are deferred; no gamepad.

### Keyboard

| Key | Everywhere in play |
| --- | --- |
| Tab / Shift+Tab | moves through the topbar, then `main_col`, then `side_col` in reading order |
| Enter, Space | activates the focused button |
| Escape | clears the selected clue or target; closes a dialog |
| Alt+1 / Alt+2 / Alt+3 | Location / Map / Party (deferred until shortcuts are shown in the UI) |

Shortcuts are shown as a muted hint on the control once they exist; no rebinding. Focus ring:
2 px `primary` outline with 2 px offset, never removed. Arrow keys inside the stepper controls
of character creation move the value one step (deferred).

### Mouse

Left click only. No right click, no double click, no context menus; hover shows the control's
hover state and, after 300 ms, the engine's tooltip (07); keyboard focus shows the same tooltip. Scroll scrolls the page; no zoom on images.

### Drag and drop

None. Giving and dropping items are buttons on the item row; party order is not editable.
If a later feature wants drag and drop it is decided here first with its keyboard alternative.

### Touch

Minimum target 44 x 44 px (hotspots already are); long press is not used; no gestures.

### Text input

Only the character name in creation (plain text, submitted on Begin) and the settings
controls. Free-text actions for the AI layer are out of scope for v1; when they arrive, the
field lives under the description panel and submits on Enter with Shift+Enter for a newline.

### Conflicts

No single-letter shortcuts, so typing in the name field never triggers one; Alt+digit avoids
browser tab shortcuts (Ctrl+digit) on all three browsers.

## Machine block

`tokens.yaml -> input`.
