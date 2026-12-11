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
| Tab / Shift+Tab | moves through the topbar, then `play_main`, then `play_side`, then the party strip in reading order |
| Enter, Space | activates the focused button |
| 1 – 9 | takes the option with that number (2026-12-09): the options of the focus panel or the selected clue, the actions in combat; the number is drawn on the option, a disabled option keeps its number and does nothing |
| Escape | one step back: closes a tooltip, else leaves the selected clue, else returns from the map or the sheets to the location, else opens the menu (the game stays running, "Back to the game" returns) |
| M / D | the map / the character sheets; the same key returns to the location; they wait during a fight or an ending |
| G / N | the glossary / the narrator on and off |
| Left, Right | in combat: move the target between the enemies still standing; on the character sheet: the previous and the next party member |
| 1 – 9 on the map | travel to the place with that number |
| 1 – 5 (1 – 6 for a custom character), Left, Right in character creation | the step with that number; the previous and the next slot of the party, the free one included |
| Up, Down, + (or =), − on the Attributes and Skills steps of character creation | the previous and the next row (the first press enters at the near end, the ends stop); raise and lower the row in focus. The row takes real focus, so the stage (06) follows it. The mapping is the pure `creationKey` (`screens/creation-keys.ts`) with its own spec |
| Backquote (the key left of 1) | the developer console, only where it is on (development build or `?dev=1`): opens and closes it. While it has the focus no game shortcut fires |

Shortcuts are shown on the control: the digit on an option, the key in an icon's tooltip, the
digits and Escape as a hint in the party strip; they never fire while a text field has the
focus or with Ctrl, Alt or Meta; no rebinding. Focus ring:
2 px `primary` outline with 2 px offset, never removed. The stepper controls of character creation are plain − and + buttons named after their
attribute or skill.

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
