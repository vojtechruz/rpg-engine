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

The one look the engine keeps is the **dark neutral palette** (`html[data-neutral]` in the same
file, 2026-12-07) for screens that belong to no universe (the world picker and the settings
opened from it): walnut-brown surfaces tuned to the RPG-table painting behind the picker
(changed 2026-12-07 from cool near-black, which clashed with the painting), parchment text,
lamplight-brass primary, the engine's fonts; it must not resemble any universe skin. Text that
sits on the painting itself (the picker's heading) takes the full text colour, never muted,
over a warm scrim darkest at the top and a soft dark halo under the letters.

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
Broken or missing image: the dashed frame with the file name in a corner, never a
broken-image glyph (`app-asset-image` draws it when no file is declared or the file does not
load). A universe themes these three; it does not remove them.

### Themed controls (contract, decided 2026-12-06)

Both universe skins needed the same control values the contract did not name. The contract
now has an optional `controls` block; every key has an engine default in
`tokens.yaml -> controls_defaults` and a universe overrides only what it changes. The engine
component reads the value; the universe never reimplements the control.

| Key | Engine default | What a universe may change |
| --- | --- | --- |
| `controls.hotspot` | `shape: ring`, `diameter: 44`, `stroke: 2`, `glimpsed: dashed` | shape (`ring`, `pin`, `label`), stroke, how a glimpsed clue looks (`dashed`, `faded`); `hidden` is not a theme value, it follows the universe setting `showGlimpsedClues` |
| `controls.map_node` | card 180 px, 2 px border | border weight, colours of the current, visited and unreachable states |
| `controls.resource_bar` | `style: continuous`, `height: 8` | `segmented` (one segment per point, for small maxima) or `continuous`; height 6 to 10 |
| `controls.clock` | `thresholds_min: { low: 60, critical: 30 }`, `low: warning`, `critical: error` | the two thresholds in game minutes and which semantic roles colour the clock in those states; a scenario may override the thresholds in its YAML (deferred to the content model) |
| `controls.button` | `height: 36`, `big: 48`, `small: 26`, `danger: outline` | heights within 32 to 44, danger look (`outline`, `filled`) |
| `controls.focus_ring` | `width: 2`, `offset: 2`, `color: primary` | colour role only |
| `controls.placeholder` | dashed frame with file name | dashed or solid frame, whether the file name shows |
| `controls.portrait_frame` | `none` | `none`, `line`, `double`, `ornament` |
| `controls.location_frame` | `none` | `none`, `line`, `inset` |

### Tooltip (slot, 2026-12-07)

One floating panel on `surface_raised` with a 1 px `border`, `radius.md`, a soft shadow,
`text.sm`, at most 320 px wide: a 32 px icon (the entity's icon or image) beside the title in
`weight.strong` and the kind in `text_muted` `text.xs`, the description below. A term that
has one shows a dotted underline on hover and the focus ring on focus, nothing at rest, so
sheets do not fill with underlines. Links inside it are underlined (dotted, solid on hover)
in `primary`; a pinned tooltip has a `primary` border and a 28 px close button top right. It
follows the universe's tokens; no per-universe control key yet.

### UI scale (decided 2026-12-07)

The UI scales with the window like a game's resolution scaling, so a big monitor needs no
browser zoom. Every size is in `rem`: the theme tokens are written as rem (token px / 16, the
token files stay in px), and so are the layout sizes in the stylesheets; only hairlines (1-2 px
borders, strokes, focus ring) stay px. The root font size is
`clamp(100%, 0.8333vw, 175%)`: designed at 1920 px wide = 16 px, 1.33x at 2560, capped at
1.75x on 4K, never below the browser's default. JS positioning (tooltips) works in measured
pixels and needs nothing. Settings offer "Interface size": automatic (the clamp above) or a
fixed 100 / 125 / 150 / 175 % of the browser's default, kept with the other settings and set
as an inline root font size that replaces the clamp. Propagated to the framework as a general
rule (2026-12-07).

### Fonts per universe (decided 2026-12-06)

A universe names its faces in `typography.display/body/mono` and lists the packages that ship
them in `typography.sources` (npm `@fontsource` packages, OFL or similar open licence only).
The app bundles every listed package and loads a universe's font CSS when the universe loads;
no remote font CDN (privacy, offline play). Until the loader exists the app shows the system
fallback named after each face.

### Developer console (outside the skin, 2026-12-11)

The developer console (docs/engine.md, "Developer console") is a tool laid over the game, not a
surface of it. It keeps one plain look in every universe: a dark neutral panel over the lower
45 % of the screen, a monospaced face at a fixed 13 px, one teal accent, red for errors. It takes
no tokens from the skin, ignores the UI scale and speaks English only, so it never passes for
part of the game and a broken skin cannot hide it. The **DEV** badge in the corner and on a save
card uses the same look.

## Machine block

Universe `tokens.yaml -> typography, radius, elevation`; engine `tokens.yaml -> spacing`.
