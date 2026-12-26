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
leaves the matte render of 01: they are **flat filled pictograms in the manner of a safety
placard**, declared by the `EXCEPTION for icons` sentence in the style block. The round-1
monoline sheet was rejected by the author (smeared, overdrawn: glow around the strokes,
secondary elements, too many inner lines); round 1b (2026-12-06, icon sheet only, three
variants) settled the rules below and the filled winner in canon.

- **Families**: `attribute` (body, reflexes, mind, nerve, senses, presence), `skill` (systems,
  hacking, repair, first aid, zero-g, stealth, firearms, brawling, negotiation, composure),
  `status` (dazed, suit breach, scar, overclocked, overloaded, low air, out of charge),
  `resource` (health, suit power, air), `item_category` (weapon, armour, tool, consumable,
  misc, clue), `map_marker` (current, visited, unvisited, locked, exit, combat). All six share
  one language; `map_marker` is the simplest (stroke only, no accent fill).
- **Grid and sizes**: designed at 64 px in a 1024 px sheet (3 × 2 cells of about 341 px, cut and
  downsized with Pillow), 6 px padding, displayed at 16, 24 and 32 px.
- **Construction**: **one motif per icon, nothing secondary** (no stars, vapour, straps or
  extra tanks); **solid filled silhouette in frost white (`text`) with at most one cut-out**,
  and at most three inner lines in total; where a filled shape cannot carry the meaning a
  uniform 4 px stroke with square ends is allowed, never mixed on one icon; frontal view, no
  perspective, no shading, no gradient, no outline around the shape; **at most one accent per
  icon**: ice cyan (`primary`) for resources, buffs and information, signal orange (`accent`)
  for harm and hazard. **Every edge hard and crisp: no glow, no bloom, no blur, no halo**, so
  the icon stays sharp on a dark surface at 16 px. Gauges show at most four ticks.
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
  `icon-<family>-<subject>.png`; at cut time the faint alpha fringe the model leaves outside
  the shapes is removed with an alpha threshold (proposed to the engine's production chapter);
  the engine's UI icons are SVG in code.

### Glyph plan per family

Exact, literal objects, no metaphors (the narrator's rule applies to icons too):

- `attribute`: body = a bent arm with the sleeve seam; reflexes = a hand catching a falling
  hexagonal-head screw bolt (say "screw bolt": "bolt" alone is drawn as lightning); mind = a
  head profile with a circuit trace; nerve = a flat steady pulse line in a frame (the model
  fills the frame faintly; invisible at 16 px, accepted);
  senses = an eye with two sweep arcs; presence = a figure with a speech bubble.
- `skill`: systems = a console with three switches; hacking = a keycard with a bypass wire;
  repair = the wrench; first aid = a case with a cross cut-out; zero-g = a figure holding a
  rail; stealth = a crouched figure behind a panel edge; firearms = the pulse pistol
  silhouette; brawling = a fist; negotiation = two speech bubbles; composure = a spirit level
  with the bubble centred.
- `status`: the round-1b sheet (dazed = a tilted helmet, suit breach = a suit torso with one
  crack cut out, scar = a body with one orange diagonal line, overclocked = a gauge disc with
  the needle past the orange end, overloaded = a pack with one orange down arrow above it, low
  air = a tank with one cyan bar at the bottom) plus out of charge = a cell with an empty
  outline. *Overloaded* is the weakest glyph of the winner (the pack still carries straps) and
  is redrawn as a plain pack silhouette when the family is produced.
- `resource`: health = a heart-rate line in a frame; suit power = a cell with a lit bar; air = a
  tank with a gauge.
- `item_category`: weapon = the pistol silhouette; armour = the neck ring; tool = the wrench;
  consumable = a medkit cross; misc = a keycard; clue = a black box with a lit light.
- **Backgrounds** (`background`, six, `backgrounds.yaml`; added 2026-12-26), one pictogram
  each: shipyard = a crane hook; boarding-infantry = a combat helmet in profile;
  station-infirmary = an injector syringe; ring-born = a station wheel with four spokes;
  data-courier = a data chip; company-agent = an identity card on a lanyard. Sheets
  `icons-background.png` and `icons-background-2.png` (the wheel and the card; the first
  sheet's ring read as a ball and its badge as a bottle). There is no `perk` family
  (engine 03).
- `map_marker`: current = a filled square; visited = a hollow square; unvisited = a dashed
  square; locked = a square with a padlock; exit = a square with an arrow; combat = a square
  with the drone outline.

Example: the status sheet winner of round 1b in [`canon/style/icons-status.png`](canon/style/icons-status.png).

## Machine block

`tokens.yaml` → `icons` (families, grid, sizes, stroke, max colours).
