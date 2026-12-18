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

Two kinds of icons exist and they differ on purpose:

- **UI icons** (engine): navigation, close, pin, play/stop narrator, save, load, export,
  import, settings, warning, error, check outcome glyphs, the clue glyphs `?` and the check
  mark. One monochrome family, inline SVG, `currentColor`, 24 px design grid, 2 px stroke,
  round caps, no fill except the solid disc behind a hotspot glyph. They never change with the
  universe: the player's hands learn them once.
- **Universe icons** (attribute, skill, status/condition, and since 2026-12-18 `slot`: the ghost of an empty equipment slot, drawn at 35 % opacity): generated as sheets in the universe
  style, cut to 64 px PNG tiles, displayed at 16, 24 and 32 px. Families, construction, colour
  and backgrounds are decided in each universe's 04 within these limits: maximum three colours
  plus transparency, silhouette-first, 6 px padding in the 64 px box, readable at 16 px against
  `surface`.

### Favicon (engine)

The app mark belongs to the engine, not to a universe: the player sees one tab icon whether
Kingsport or Silent Orbit is loaded. It is an open book with a road forking out of the gutter
(decided 2026-12-07 from three candidates: the fork, a closed book with a bookmark, a book with
map nodes), drawn as a monochrome ink line in the manner of the UI icons, generated once without
a universe style block. The engine has no palette, so the raster set (`favicon.ico`,
`favicon-32.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) puts the `#1E1E1E`
line on a flat rounded parchment tile `#EDE6D6` so it survives a dark tab; `favicon.svg` has no
tile and switches the line to the parchment under `prefers-color-scheme: dark`. Files at the
web root `apps/game/public/`, record on `icon-512.png` (03).

### States (both kinds)

| State | Change |
| --- | --- |
| normal | as drawn |
| hover | `accent` tint on the frame or glyph, no scale |
| active / selected | filled disc in `primary` behind the glyph, glyph in `background` |
| disabled | 40 % opacity, no hover |
| locked / glimpsed | dashed ring, 60 % opacity (the clue hotspot convention) |
| cooldown | n/a (no cooldowns in the engine) |

### Source of truth

UI icons: SVG files under `apps/game/src/assets/icons/ui/`, one per icon, named by meaning
(`ui-close.svg`), committed by hand. Universe icons: the sheet PNG and its `.gen.json` under
the universe content folder (10), tiles cut by a script, the sheet is the record.

### Glyph ownership (decided 2026-12-06)

- The hotspot glyphs (unknown clue, resolved clue) belong to the universe as a `clue` family
  of two glyphs drawn in its icon technique, so they match the universe's stamp or pictogram
  look. A universe that has none falls back to the engine UI glyphs `?` and the check mark.
- Map node glyphs (current, visited, unreachable) are the engine UI family; a universe themes
  only their colours through `controls.map_node`.

## Machine block

`tokens.yaml -> icons_ui` here; `tokens.yaml -> icons` in each universe for its families.
