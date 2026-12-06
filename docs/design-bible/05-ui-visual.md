# 05 UI visual

How the interface looks (behaviour is in 06–08).

## Decide

- **Typography**: display face, body face, monospace if any; type scale (sizes and line
  heights), weights used, minimum body size, how numbers are set (tabular figures?).
- **Surfaces and frames**: panel background, border style (none / line / ornamental frame),
  corner radius, shadow or none, how panels stack (elevation levels).
- **Controls**: button shapes and states (default, hover, active, disabled, danger, primary),
  toggles, sliders, inputs, lists, tabs. One canonical look per control.
- **Illustration meets UI**: how an image sits in a panel (hard crop, vignette, frame,
  feathered edge), whether UI chrome may overlap images, portrait frames.
- **Spacing**: base unit and the spacing scale; gutter and panel padding.
- **Decoration budget**: how much ornament is allowed and where (headers only? frames?).
- **Empty, loading and error visuals**: what an empty list, a loading panel and a broken image
  look like.

## Prose

The engine decides the **structure** of every control and which states it has; the universe
decides how they look (type faces, surfaces, frames, radius, shadows, ornament) through the
theme tokens. The grey wireframe in `apps/game/src/styles.scss` is the structural reference:
every class there is a slot a universe themes, not a look to keep.

### Typography structure

Three slots: `display` (screen titles, the ending title), `body` (everything else), `mono`
(numbers in the log and odds when the universe wants tabular figures). Scale keys `xs` to `xxl`
with `md` as body; `min_body` 14 px; line height 1.4 to 1.5. Costs and odds on buttons are set
in `text_muted` at `sm`. Numbers that change (health, minutes, load) use tabular figures.

### Surfaces and frames

Three levels: page `background`, `surface` (panels, cards, buttons), `surface_raised` (the
focused panel for a pending dialogue or event, the selected card). A universe may add a frame
style (line, double line, ornamental corners) and a shadow; the engine requires only that
`surface_raised` is distinguishable from `surface` without colour (border weight or shadow).

### Controls and their states

| Control | Structure | States |
| --- | --- | --- |
| button | label left, cost/odds right in `text_muted`; optional second muted line (hint, locked reason) | default, hover, active (pressed or current route), primary (one per screen), subtle (secondary chrome), disabled, danger (delete save, drop item: text names the thing) |
| big button (menu, creation) | title line plus muted line | as button |
| tag | inline label; variants plain, perk, enemy, acting, down | static |
| bar | 8 px track with fill; health/mental colours by threshold; the deadline bar in `accent` | static |
| card | portrait slot, name, two muted lines, bar; `selectable` cards behave as buttons | default, selected (2 px `primary` outline), down (60 % opacity), disabled |
| hotspot | 44 px disc on the location image with a glyph | available, active, glimpsed (dashed), resolved (muted, check mark) |
| map node | 180 px card on the map image | default, current (`accent`), visited, unreachable (disabled) |
| field | label 200 px, control up to 420 px (select, range, checkbox) | default, disabled |
| log line | left rule in the `check` colour for results; plain for events | static |

### Illustration meets UI

Location and map images fill the frame edge to edge with a hard crop; UI never overlaps an
image except hotspots and map nodes, which sit on their own `surface` discs and cards.
Portraits are hard-cropped squares in a card; a universe may frame them. Item images sit on
`surface` at 32 px in rows. No vignettes or feathered edges unless a universe decides them.

### Spacing and decoration budget

Base unit 4 px, scale 4 / 8 / 12 / 16 / 24 / 32 / 48; panel padding 12, screen padding 16,
column gap 16. Decoration is allowed on panel frames, the top bar and screen titles; never on
buttons' interiors, bars or log lines, so semantic colour stays the loudest thing on a panel.

### Empty, loading and error visuals

Empty list: one muted line that says what would appear ("No items", "No saved games").
Loading: the primary button swaps its label for "Loading..." and disables; no spinners in v1.
Broken or missing image: the dashed `image-frame` with the file name in a corner (the current
placeholder), never a broken-image glyph. A universe themes these three; it does not remove
them.

## Machine block

Universe `tokens.yaml -> typography, radius, elevation`; engine `tokens.yaml -> spacing`.
