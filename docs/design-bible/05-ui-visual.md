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
| hotspot | 44 px disc on the location image with a glyph | available, active, resolved (muted, check mark; greyed for a pictured mark); since 2026-12-16 every thing in sight shows as available until looked at (06 "Searching a place"), so glimpsed is no longer drawn |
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
| `controls.hotspot` | `shape: ring`, `diameter: 44`, `stroke: 2`, `glimpsed: dashed`, `mark: glyph` | shape (`ring`, `pin`, `label`), stroke, how a glimpsed clue looks (`dashed`, `faded`); `mark` (2026-12-12), what marks a clue on the painting: `glyph` a ring with a question mark, `lens` a magnifying glass laid on the painting (the picture shows brighter through the glass, a handle, grows under the pointer and when chosen), `scan` a scanner's reticle (four corner marks, a line that sweeps while the clue is open, still under reduced motion); in every mark a found clue carries the tick and a glimpsed one a broken or shortened outline, so no state is colour alone; Kingsport and London: `lens`, the station: `scan`; a universe with `hotspotMarks` pictures (`universe.yaml`, 03 `hotspot_mark`, 2026-12-16) shows those instead of the drawn mark, 52 px, one picture per kind (Kingsport and London: an engraved brass plaque with an open eye for a thing to look at and a magnifying glass for an area); a mark with nothing more to give, a thing or an area, is greyed (grayscale, darker, 75 %) and its label and tooltip say "examined", so no state is colour alone; `glimpsed` is kept for old universes but no longer drawn, as a glimpse now shows only in the clue's view |
| `controls.map_node` | card 180 px, 2 px border | border weight, colours of the current, visited and unreachable states |
| `controls.resource_bar` | `style: continuous`, `height: 8` | `segmented` (one segment per point, for small maxima) or `continuous`; height 6 to 10 |
| `controls.clock` | `thresholds_min: { low: 60, critical: 30 }`, `low: warning`, `critical: error` | the two thresholds in game minutes and which semantic roles colour the clock in those states; a scenario may override the thresholds in its YAML (deferred to the content model) |
| `controls.clock.face` | `text` | `text`: a readout: day, time and minutes left in one line with the deadline bar under it; `ring` (2026-12-12): the same readout in one line with no bar: a small ring before it fills as the deadline nears and is whole at the deadline, in the primary, then the low and critical colours; `dial` (2026-12-12): a watch and no bar: a dial with twelve ticks, an hour and a minute hand that sweep forward as game time passes (travel, a search) and never run back; the time left is a stretch of the dial's ring from the hour hand to where it will stand at the deadline, in the accent, then the low and critical colours (a dial holds twelve hours: a longer deadline fills the ring); beside it the day and time, and under them the time left in hours and minutes ("6 h 40 min left"), in the body face; with `universe.yaml -> scenes.watch` the dial is that painted face (a round case with a blank dial, the marks and hands drawn over it in the log's ink), without it a drawn rim; the dial is decoration, hidden from assistive technology, the words stay. Kingsport and Gaslight: `dial` (a pocket watch); Silent Orbit: `ring` (a station chronometer is digits; the bar was too loud) |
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

### The table, the glass and the log as an object (decided 2026-12-11)

Play read as a dark web dashboard: flat boxed cards on one colour. Three moves taken from
northward after the live study `mocks/ui-game-screen/` change that, and each is a slot the
universe fills:

- **The table under play.** A universe may give `universe.yaml -> scenes.table`: a painting of a
  desk or a bench seen straight from above, quiet in the middle two thirds, things only along
  the edges and cut by the frame, one light source in a corner (03 `scene`, 3840 x 1648). It
  lies behind every screen of play, vignetted towards `background` by CSS, never in the image.
  The top bar, the party strip and every panel become **panes of glass** on it: the surface at
  76 % over a 6 px blur with a rim of the text colour at 14 %. The stage takes wider padding and
  gaps so the table shows between the panes, the exits are separate cards with no pane around them (06), and
  the location painting casts a shadow. Text never sits on the table itself. Without a table
  play stands on the plain background as before. Kingsport: the investigator's desk; Silent
  Orbit: a maintenance bench; Gaslight: a leather-topped writing desk.
- **Bar icons** (`universe.yaml -> barIcons`, 2026-12-12). The six buttons of the title bar
  (map, party, glossary, narrator, settings, menu) are the universe's to draw: per button a
  picture whose alpha is the drawing; the UI fills it with the button's colour, so muted, hover,
  the active primary with its underline and the disabled state stay the theme's. A button left
  out keeps the engine's line icon, and a universe may keep them all (a station's screen does).
  The narrator has one drawing: switched off it is dimmed and struck through, the line crossing the drawing (top left to bottom right over a horn that points up to the right), never running along it. The party is a hat alone, the one its people wear (a fedora in Kingsport, a top hat in London): two figures lost their faces at bar size. The drawing must
  read at 27 px: one object, a strong silhouette, no hairlines. Kingsport: dip pen and dry
  brush. London: a wood engraving in solid black with white cut lines. Shots:
  `mocks/ui-game-screen/shot-game-bar-icons.png`, `shot-game-bar-icons-gaslight.png`.
- **The picture of a clue** (`controls.clue`, 2026-12-12). How the world keeps what was found is
  the universe's call, frame and fastening both: `frame` (`plain`: a hairline; `print`: a
  photograph with a paper edge, wider at the foot; `card`: a mounted card with a line inside
  the mount; `screen`: a capture with corner marks and scan lines, no shadow), `fastener` on
  the found ones (`none`, `pin`, `tape`, `clip`), `edge` and `fastener_color` (a hex or a
  colour role) and `tilt_deg`. The fastener is an object, never a signal: it carries no state
  and must not read as a notification dot. Kingsport: print, brass pin. London: card, brass
  clip. The station: screen, nothing holds it. Shot: `mocks/ui-game-screen/shot-game-clue-frames.png`.
- **The log as an object** (`controls.log`). `surface: panel` is the plain list. `paper` lays the
  story log of the location screen on its own sheet with its own ink: `paper`, `ink`,
  `ink_muted`, `mark` (a hex or a colour role), `face` (mono, body, display), `slant`, `lines`
  (`ruled`: a rule under every line and a margin rule; `scan`: a screen with scan lines) and
  `tilt_deg`. The time stands in its own column, and a check's degree is a **mark** of its own
  (a stamp on paper, a tag on a screen) with the degree left out of the sentence. Kingsport: a
  ruled notebook page in an italic hand, half a degree askew; Gaslight: a cream ledger page in
  the upright book face; Silent Orbit: a dark terminal in instrument green. The combat log
  stays a plain pane: it is a tally, not a record.
- **Party medallions** (06): the portrait in a ring per resource, see the party strip.

The initial bundle's error budget went from 1 MB to 1.2 MB with this change: the bundle stood
at 999.5 kB before it and these styles added 8 kB. The main chunk (958 kB) is the thing to
look at, not the budget.

### Browser manners (decided 2026-12-12)

The game should not behave like a web page where the browser shows through:

- **Pointer.** The game draws its own, three and no more: an arrow in a bone tone, a pointing
  hand in the warm accent over anything that can be pressed, and a magnifying glass over a clue
  mark that can be examined. Silent Orbit has the three in its instrument green. Text fields
  keep the text cursor. Each falls back to the system pointer; the neutral theme and the
  developer console use the system's.
  - **The hand (2026-12-14)** is a generated picture per universe, 28 px, flat like the arrow:
    one fill, a dark outline, a few inner lines. Kingsport has a bare hand with a shirt cuff,
    London a stitched glove, the station a suit gauntlet. It leans like the arrow, finger up
    and to the left, and the hot spot is the fingertip, so the pointer changes shape without
    jumping and hides little of what it points at. A painted hand was tried and dropped: it
    turns to a smudge at pointer size and loses the accent colour.
  - **One size.** The three pointers are the same height, about 26 to 28 px of drawing: the
    arrow and the glass are shown at 30 px, the hand at 28. At 32 px next to a 24 px arrow the
    hand read half as large again and the pointer jumped over every button; at 24 px the
    cuff, stitches and segments run together.
  - **Colour and contrast.** The fill is the universe's pointer accent, the outline its darkest
    tone. Measured on 2026-12-14: fill against background, surface and raised surface is 7:1 or
    more in all three universes; over a button filled with the primary colour the fill has no
    contrast, so the outline carries the shape there (9.5:1 or more). The colours are baked
    into the pictures (`apps/game/public/cursors`, each with its generation record), so a
    change of the accent means recolouring from the master.
  - **What the pointer says.** The hand shows everywhere a press does something and nowhere
    else; a closed choice keeps the arrow and gives its reason in words (06). No "forbidden"
    pointer and no pointer per kind of action: at this size nobody tells them apart.
- **Selection and dragging.** A drag picks up no text and drags no picture out of the window.
  The story log and every text field can still be selected and copied.
- **Scrolling.** The page never bounces or scrolls as a whole; scrollbars inside panes are thin
  and in the skin's muted colour, not hidden (a pane that scrolls must show that it does).
- **The bar's icons** are marks on the bar, not round buttons: no ring and no fill, muted until
  the pointer is on them, the open view in the primary colour with a rule under it.

### Developer console (outside the skin, 2026-12-11)

The developer console (docs/engine.md, "Developer console") is a tool laid over the game, not a
surface of it. It keeps one plain look in every universe: a dark neutral panel over the lower
45 % of the screen, a monospaced face at a fixed 13 px, one teal accent, red for errors. It takes
no tokens from the skin, ignores the UI scale and speaks English only, so it never passes for
part of the game and a broken skin cannot hide it. The **DEV** badge in the corner and on a save
card uses the same look.

## Machine block

Universe `tokens.yaml -> typography, radius, elevation`; engine `tokens.yaml -> spacing`.
