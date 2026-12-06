# 04 Iconography

Icons (skills, stats, statuses, actions, map markers) follow different rules from illustrations:
they must read at 16–32 px, in a row of twenty, and in two states (normal, disabled). AI
generation is weakest here, so the rules are strict.

## Decide

- **Families**: which icon families exist (stat, status/effect, skill/action, item category,
  map marker, UI control) and whether they share one visual language or differ on purpose.
- **Grid and sizes**: design size (e.g. 64 px), display sizes, padding inside the box.
- **Construction**: silhouette-first, stroke width or filled shapes, perspective (flat frontal
  vs 3/4), outline yes/no, maximum number of colours per icon. If icons use a different
  technique from 01, it is declared as an exception in the style block (see 10).
- **Backgrounds**: none, flat disc, framed tile; how rarity or state changes the frame.
- **Colour**: do icons use semantic colours (02) or stay monochrome with colour on the frame?
- **States**: normal, hover, active, disabled, locked, cooldown. What changes.
- **Source of truth**: generated as a sheet and cut, or one per icon? SVG or PNG?

## Prose

The UI icon family (close, settings, menu, narrator) is the engine's ([engine 04](../../04-iconography.md)).
This chapter decides the universe's own families. Icons are the one place where the skin
leaves the matte render of 01: they are **flat monoline pictograms in the manner of a safety
placard**, declared by the `EXCEPTION for icons` sentence in the style block and confirmed by
the status sheet winner of round 1.

- **Families**: `attribute` (body, reflexes, mind, nerve, senses, presence), `skill` (systems,
  hacking, repair, first aid, zero-g, stealth, firearms, brawling, negotiation, composure),
  `status` (dazed, suit breach, scar, overclocked, overloaded, low air, out of charge),
  `resource` (health, suit power, air), `item_category` (weapon, armour, tool, consumable,
  misc, clue), `map_marker` (current, visited, unvisited, locked, exit, combat). All six share
  one language; `map_marker` is the simplest (stroke only, no accent fill).
- **Grid and sizes**: designed at 64 px in a 1024 px sheet (3 × 2 cells of about 341 px, cut and
  downsized with Pillow), 6 px padding, displayed at 16, 24 and 32 px.
- **Construction**: silhouette first; a **uniform stroke of 4 px at 64 px with square ends**,
  frontal view, no perspective, no shading, no gradient, no outline around the stroke; **frost
  white (`text`) stroke with at most one accent fill**: ice cyan (`primary`) for resources,
  buffs and information, signal orange (`accent`) for harm and hazard. Two colours per icon at
  most, three on a sheet.
- **Backgrounds**: none on the sheet. In the UI a status icon sits in a rectangular **tag**
  with its label (1 px border, `radius.sm`), a resource icon before its bar, an attribute or
  skill icon before its name; portraits carry their status icons on a small `surface` tile in
  the lower right corner.
- **Colour**: the glyph never changes colour with state; the semantic colour of 02 lives on the
  tag border and text (a condition tag in `warning`, an overloaded tag in `negative`), so one
  icon serves every state. The built-in accent is part of the glyph's meaning (the orange needle
  past the end, the cyan bar still lit), not a state.
- **States**: normal; hover brightens the tag border to `text_muted`; active or selected takes
  the 2 px `primary` ring; disabled drops to 40 % opacity and keeps its label; locked adds a
  small padlock glyph at the corner; cooldown n/a (the universe has none).
- **Source of truth**: generated as a sheet per family batch, cut into PNG tiles named
  `icon-<family>-<subject>.png`; the engine's UI icons are SVG in code.

### Glyph plan per family

Exact, literal objects, no metaphors (the narrator's rule applies to icons too):

- `attribute`: body = a bent arm with the sleeve seam; reflexes = a hand catching a falling
  bolt; mind = a head profile with a circuit trace; nerve = a flat steady pulse line in a frame;
  senses = an eye with two sweep arcs; presence = a figure with a speech bubble.
- `skill`: systems = a console with three switches; hacking = a keycard with a bypass wire;
  repair = the wrench; first aid = a case with a cross cut-out; zero-g = a figure holding a
  rail; stealth = a crouched figure behind a panel edge; firearms = the pulse pistol
  silhouette; brawling = a fist; negotiation = two speech bubbles; composure = a spirit level
  with the bubble centred.
- `status`: the round-1 sheet (dazed = helmet with three stars, suit breach = torso with a
  crack and two air wisps in cyan, scar = body outline with an orange crack, overclocked =
  gauge with the needle past the orange end, overloaded = backpack frame under a block, low
  air = tank with one of four bars lit) plus out of charge = a cell with an empty outline.
  *Overloaded* is the weakest glyph of the winner and is redrawn as a backpack with two down
  arrows when the family is produced.
- `resource`: health = a heart-rate line in a frame; suit power = a cell with a lit bar; air = a
  tank with a gauge.
- `item_category`: weapon = the pistol silhouette; armour = the neck ring; tool = the wrench;
  consumable = a medkit cross; misc = a keycard; clue = a black box with a lit light.
- `map_marker`: current = a filled square; visited = a hollow square; unvisited = a dashed
  square; locked = a square with a padlock; exit = a square with an arrow; combat = a square
  with the drone outline.

Example: the status sheet winner in [`canon/style/icons-status.png`](canon/style/icons-status.png).

## Machine block

`tokens.yaml` → `icons` (families, grid, sizes, stroke, max colours).
