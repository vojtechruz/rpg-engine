# 03 Asset types

Every image and motion asset in the game belongs to exactly one asset type. Types are predefined in
`framework/defaults/asset-types.yaml`; this chapter lists which ones the game uses and what it
overrides. Audio asset types (`music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`,
`voice_line`) come from the same file; which of them the game uses is decided in 11 and
listed under `asset_types` as well.

## Decide

- Which default types are used, which are dropped, which new ones are needed (a new type is a
  propagation candidate).
- Per type: size and aspect ratio, transparent or opaque background, composition rule
  (cropping, view angle, margin), what must *not* appear (text, borders, multiple subjects),
  how many variants per subject, where the files live and how they are named.
- Which types share a camera or lighting so they can sit side by side (items next to portraits
  in an inventory, enemies next to the party in combat).
- **Motion types** (0.5.0): which of `location_ambience` (shader recipe over the untouched
  still), `location_loop` (image-to-video living painting), `location_settle` (one-shot clip
  ending on the still), `location_layers` (parallax planes) and `depth_map` the game uses, on
  which stills (title, selected locations, every location), and what each kind falls back to
  under reduced motion. A motion asset is a derivative of one committed still and carries its
  hash in the file name; the default policy is shader ambience everywhere and video only where
  the bible names the screen (09 decides the budget, 10 the production).

## Prose

The engine owns the **set** of asset types, their sizes and what the UI does with them, because
the components render them. A universe overrides composition text and background colour in its
own `03-asset-types.md` and `tokens.yaml -> asset_types`; it may not add or drop a type without
a proposal.

### Types in v1

| Type | Inherits | Shown in | Size and aspect | Background | Notes |
| --- | --- | --- | --- | --- | --- |
| `portrait` | portrait | party cards (`archetypes.yaml -> portrait`), character creation, the dialogue panel (`npc.portrait` in a scenario), combat actor | 1024 x 1024, 1:1; shipped at 512 px; displayed 48, 96 and 120 px | flat colour from the universe (`surface_raised`) | one per archetype and named NPC; party members reuse the archetype portrait until named portraits exist |
| `item` | item | inventory rows, kit cards (`items.yaml -> image`) | 1024 x 1024, 1:1; shipped at 256 px; displayed 20 and 32 px | transparent | silhouette must read at 32 px; alpha threshold after generation (10) |
| `location` | location | the hub image with hotspots (`image` of every location) | 1536 x 1024, 3:2; shipped as WebP q85; displayed at the full main column | scene | **no characters** (the party is never drawn); the clue objects painted at their YAML positions so hotspots sit on real things; horizon at one third |
| `map` | map | the map screen behind the node overlay (`map` of an act) | 1536 x 1024, 3:2; shipped as WebP q85 | scene | low contrast overall so the pins and their tags read on top; no labels, no compass letters; the thing under each place sits at that place's `mapPosition`; a universe may drop it: the pins then sit on the plain surface, not on a placeholder (lovecraft dropped it until 2026-12-12, now a hand-drawn chart per scenario) |
| `enemy` | enemy | the figure standing on the painting in the combat scene (06), up to two thirds of the stage's height, and, cut to the head by `enemies.yaml -> face`, the face of its token in the order row (`enemies.yaml -> image`; a redrawn figure needs its `face` checked again); 120 px on `surface_raised`, contained, in tooltips and the after-fight screen | 1024 x 1024, 1:1; shipped at 512 px | transparent | full body or bust per universe; **facing the viewer**: the combat scene is seen from the party's side, so the figure stands square to us (an animal or machine comes towards us, its head or lens turned on us) and looks at us; a weapon is held low, never aimed at the viewer; alpha threshold after generation. All seven kinds were redrawn to this rule on 2026-12-19 except the hired bruiser, who already stood so; before that the rule was 'facing left', from the earlier column layout |
| `enemy_fallen` | enemy | what a fallen enemy leaves, lying on the location painting as the mark itself (06 "Remains"; `enemies.yaml -> remains.image`), about a quarter of the painting's width | 1024 x 1024, quality medium, transparent; shipped as PNG from the 512 px resize, cropped to the figure; `images/enemies/enemy-<id>-fallen.png` | transparent | an edit of the standing figure (the `enemy` image is the reference), so dress and face agree; lying on its side, the whole figure across the frame, seen from a few steps away; calm, no blood, no wounds, no weapon in the hand; the same alpha cleanup as `enemy` |
| `remains_closeup` | location | the remains seen close, the view their clues are marked on (06 "Remains"; `remains.closeup`) | 1536 x 1024, 3:2 like a location; shipped as WebP q86; `images/enemies/remains-<id>.webp` | scene | one per enemy kind, shared by every remains of the kind; from above, as someone kneeling over it sees it; the places clues sit on (a wrist, a pocket, a collar) in clear view and apart from each other; the standing figure is the reference |
| `remains_detail` | location | one clue on the remains seen closer still (the clue's `image`, usually with `imageWhen: found`) | 1536 x 1024, 3:2; WebP q86; `images/enemies/remains-<id>-<clue>.webp` | scene | only for a clue worth a picture of its own; a mark on it is invented abstract geometry, never letters or a known symbol |
| `icon_attribute`, `icon_skill`, `icon_status`, `icon_slot` | icon | attribute and skill rows, condition tags (`icon` on the attribute, skill or condition); `icon_slot` (2026-12-18, after drd-game's `slot` family): the ghost of an empty equipment slot at 35 % opacity in the Kit step and on the sheet, an empty hand, an empty holster and a coat or suit with nobody in it, one 3 x 1 sheet per universe in its icon technique (`slotIcons` in `universe.yaml`) | sheet 1024 x 1024 cut to 64 px tiles by `tools/cut-icon-sheet` | transparent | per universe (04); UI icons are not generated |
| `favicon` | icon | browser tab, bookmark bar, home screen | 1024 x 1024 master cut to 16, 32, 48, 180, 192, 512 | transparent; raster set on a flat rounded parchment tile | **engine-owned** (added 2026-12-07): one mark for the app whatever universe is loaded, an open book with a forking road in a monochrome ink line like the UI icon family (04); files at the web root `apps/game/public/`, one record on `icon-512.png`; `favicon.svg` drawn by hand. Propagation candidate: northward and drd-game added the same type |
| `scene` | location | full-bleed behind the title panel and the settings panel (06) | 3840 x 1648 (about 21:9, the model's widest edge) since 2026-12-07, earlier 1536 x 1024, 3:2; quality high; shipped as WebP q85 at 3840 px; displayed full-bleed, cropped to the viewport | scene | same camera family as `location`, people allowed; the subject left of centre inside the middle 16:9 of the frame, the outer left and right edges only background so narrower screens crop nothing that matters; the **right third kept quiet** (sky, fog, water, a dark wall) so the one panel can cover it; a pool per screen in `universe.yaml -> scenes`, one drawn per opening |
| `bar_icon` | none (the style block is left out: the drawing is pure ink) | the buttons of the title bar (05 "Bar icons"; `universe.yaml -> barIcons`) | one object per picture, 1024 x 1024, quality medium, pure black on pure white in the universe's drawing hand, wide margin, no shading or wash; darkness becomes alpha, trimmed, squared, shipped 128 x 128 lossless WebP in `images/ui/` |
| `hotspot_mark` | object | the marks on a location painting (06; `universe.yaml -> hotspotMarks`: `clue`, `area`; one picture per kind, the UI greys a mark that has nothing more to give) | 1024 x 1024, quality medium, transparent background; trimmed, centred on a square, shipped 192 x 192 WebP q90 with alpha in `images/ui/mark-<kind>.webp`; shown at 52 px | a small object in the universe's medium, not a flat icon; one picture per kind of mark, never per state (06 "Searching a place": a mark does not tell whether something is there, and the UI greys it once it has nothing more to give). Generate the first mark, then every other kind as an edit of it (`--ref` the first plaque, "identical rim, size, patina and framing, only the engraving changes"), so the set matches. Added 2026-12-16 after the author found the drawn lens unclear (an area's square lens with its handle running into the glass told neither "examine" nor "step closer"): Kingsport has an engraved brass plaque, an open eye for a thing to look at and a magnifying glass for an area (a half-closed and a closed eye for the states were made and dropped the same day, when greying replaced state pictures); Gaslight shares the set, the station keeps its drawn reticle. Tried and set aside: a wax seal (lost on dark paintings), a pointing hand for areas (less readable at 48 px), line icons in a brass disc (read as modern), only the brass motif on a dark UI disc with a light rim, greying only the motif (built and taken back the same day: the author preferred the whole plaque) |
| `watch` | item | the face of the watch in the title bar (05 `controls.clock.face: dial`; `universe.yaml -> scenes.watch`) | 1024 x 1024, quality medium; a round case seen exactly from the front with a completely blank dial (no hands, numerals, marks or lettering: the engine draws them), on flat near-black; cut to the case with a circular alpha mask, shipped 256 x 256 WebP q90 in `images/ui/` |
| `scene` (new member) | portrait | the New character card of party creation while no one is chosen (`universe.yaml -> scenes.newMember`) | 1024 x 1024, quality medium, WebP q85; someone not yet known in the universe's portrait hand: the face unseen (turned away, or under a hat brim; never a flat black patch where the face would be: the figure stays fully painted) or no one there at all (an empty suit); neither clearly a man nor a woman; without it the card shows a plus |
| `portrait` (archetype look) | portrait | a second face of an archetype, picked in the Who step of creation (`archetypes.yaml -> looks`) | as `portrait`; the same role told by the same clothes and props as the archetype's own portrait (coat, cap, collar, suit, pouch), a different person, to begin with the other gender; file `portrait-<archetype>-2.png`; listed in `settings.creation.names.portraits` so drawn names fit the face |
| `portrait` (custom blank) | portrait | the Custom character tile of party creation and its portrait until one is picked (`universe.yaml -> custom.image`) | 1024 x 1024, quality medium, shipped 512 px; a portrait only begun, shown as an object in a scene (a sketch pinned to a board, a canvas on an easel, a wireframe bust on a console), bare head slightly turned, an egg shape with a draughtsman's construction lines that follow its roundness (a curved centre line, cross lines for brow, eyes, nose and mouth, a mark for the ear) and no features; not a straight cross in an oval, which reads as a crosshair; the sheet, canvas or screen seen square from the front and filling most of the picture, because the tile is small and a cropped angled view reads as cut off; never a finished bust with a blank patch for a face; distinct from the new member picture, which shows a person |
| `scene` (table) | location | behind every screen of play, under the glass panes (05 "The table"; `universe.yaml -> scenes.table`) | 3840 x 1648; quality high; shipped as WebP q85; cover-fitted, vignetted by CSS | scene | added 2026-12-11: a desk or a bench seen **straight from above**, no horizon and no wall; the middle two thirds bare and low in contrast, things only along the edges and cut by the frame; one light source in a corner; the universe's one accent (Kingsport's tide green, Gaslight's ether violet) once, small, near a corner; no text, dials with tick marks only; one per universe, `images/scenes/scene-table-<name>.webp` |
| `ability_scene` | location | character creation's stage (06): the attribute or skill at work, shown in the showcase while its row is in focus (`scene` of an attribute or a skill; later the same picture can illustrate a check in play) | 1024 x 1024, 1:1 like the portrait it replaces; quality medium; shipped as WebP q85; `images/attributes/scene-attribute-<id>.webp`, `images/skills/scene-skill-<id>.webp` | scene | an anonymous figure seen from behind or the side, the face hidden, so the set has no sex or archetype axis and stays one picture per ability; the situation is the subject, in the middle third; the universe's own light rule (Kingsport: the lamp at the lower left); the lower left corner stays quiet, the portrait medallion sits there. Added 2026-12-09 after drd-game's `attribute_scene`; Kingsport's six attributes were the trial set; the rest followed the same day: every attribute and skill of the three universes has one (52 of 52). The image provider's safety system refused the first prompts of Kingsport's Lockpicking and Firearms and of Gaslight's Locks; what passed afterwards: a lock is "studied" or "worked with thin steel tools" from a tool roll, never "picked" and not on a house door at night; in Kingsport's style a revolver was refused in every motif and a hunting rifle sighted at tin cans passed. Each universe states the figure once in a shared prompt tail: a plain dark coat (Kingsport), dark street clothes of 1888 (Gaslight), a vac-suit with a dark visor (Silent Orbit). Symbols in a scene are invented ones: the first Gaslight Occult lore drew a real society's emblem and was redone. Two more were redone after the author's review: Gaslight's Dexterity (a metaphor nobody read; the motif must show the ability in one glance, a body doing the thing) and Silent Orbit's Systems (two right arms; a figure working with both hands is framed squarely from behind with one arm named per side) |
| `icon_background`, `background_scene`, `perk_scene` | icon, location | (2026-12-25; Gaslight's produced 2026-12-26, the scenes on Nano Banana, see the universe's 03) a background's `icon` on its card in character creation, and a background's and a perk's `scene` on creation's stage while the card is in focus. A perk has no icon (2026-12-26, the author's decision after Gaslight's eight were drawn): there are many perks and a habit rarely fits one ornament (a cat for Hard to kill, a half-open door for Cool head could not be read without the label); its card carries a small square crop of the middle of its scene instead (3.5 rem, cut by the page, no extra file), so the scene's subject must still read at that size | icons as `icon_skill` (one sheet per universe, 64 px tiles, `images/icons/icon-background-<id>.png`); scenes as `ability_scene` (1024 x 1024, WebP q85, `images/backgrounds/scene-background-<id>.webp`, `images/perks/scene-perk-<id>.webp`) | icons transparent, scenes as scene | per universe (04); a scene shows where the character comes from (a background) or the habit at work (a perk) with the same anonymous figure and quiet lower left corner as `ability_scene`; a candidate for the framework (`process/propagation.md`) |
| `item_scene` | location | the character sheet's stage (06): the item in use, shown in the portrait's place while its inventory tile is picked (`scene` of an item) | 1024 x 1024, 1:1 like the portrait it replaces; quality medium; shipped as WebP q86; `images/items/scene-item-<id>.webp` | scene | order: the item's icon first, then the scene, generated with the icon as the first reference (it fixes what the item looks like) and one of the universe's `ability_scene` pictures as the second (only style and light); the item is the sharpest thing in the picture; the same anonymous figure and prompt tail as `ability_scene` (face hidden, action in the middle third, the lower left corner empty for the portrait medallion); clues (`kind: clue`) have their own pictures in the scenario and get none. Added 2026-12-16 after drd-game's `item_scene`; three trial scenes (Kingsport's lantern, Gaslight's plate camera, Silent Orbit's power cell), then the rest the same day: every non-clue item of the three universes has one (30 of 30). The provider's safety system refused the first prompts of Kingsport's revolver (loaded at a table), its lockpick set (a tool eased into a cellar keyhole), Gaslight's sword-cane (a blade drawn from the stick) and its lock picks; rephrased with the author's consent, what passed: the revolver cleaned with an oily cloth on a desk, the sword-cane as hands resting on the handle with the blade hidden, and both lock-tool sets only when the prompt named no lock at all (a padlock "studied" on a desk was still refused): a roll of fine steel tools, one held up to the lamp. A change from one state to another (a reader's light turning from red to green) came back as two panels: the prompt names one moment |

Dropped: none of the framework defaults. Added: `ability_scene` (2026-12-09), `item_scene` (2026-12-16), `hotspot_mark` (2026-12-16), `enemy_fallen`, `remains_closeup` and `remains_detail` (2026-12-19, first for the Kingsport cultist), `scene` (2026-12-07; icon families are the
default `icon` type with three names). northward added the same type for its title, settings
and prologue screens, so it is a propagation candidate for the framework defaults. The two
sizes used are the generator's 1024 x 1024 and 1536 x 1024, plus 3840 x 1648 for `scene`.
**Shipped sizes** (decided 2026-12-07, when every type got its first images): the paintings
(`scene`, `location`, `map`) ship as WebP quality 85 at their generation width. The full-screen
`scene` (title and settings pools, and the world picker's table) is generated at 3840 x 1648 at
quality high and ships at 3840 px (about 0.4 to 1 MB each); `location` and `map` stay at
1536 px (about 150 to 300 KB each; twenty of them travel with one campaign). 3840 is the
model's ceiling (edges up to 3840, multiples of 16, aspect up to 3:1); on a 5120 px screen
that is a 1.33x upscale instead of 3.3x from 1536. AI upscalers (Topaz and SeedVR2 on fal,
Real-ESRGAN locally) were tested in northward on 2026-12-07 and not adopted: the gain over the
plain browser upscale was too small to add the step. Wider screens can get a larger file later
through `image-set()`/`srcset` without changing the paintings. Portraits and enemies as 512 px PNG, items as 256 px PNG, icons as 64 px tiles; the
generator's master is not committed, the `.gen.json` next to the shipped file is enough to
regenerate it. The app resolves every path against the folder that declares it
(`apps/game/src/app/content/assets.ts`) and shows the dashed placeholder frame when a file is
missing (05); the content test checks that every declared image file exists.

### Shared camera and light

Portrait, item and enemy share the key-light side the universe picks (`visual_style.key_light`)
so they sit together in a party card next to an inventory and in the combat scene.
Location and map share the universe's default time of day. Icons share the palette, never the
rendering (they may be an EXCEPTION in the style block, 10).

### Enemies face the viewer (2026-12-19)

Everything the party fights is drawn facing the viewer. The combat scene (06) is seen from the
party's side, so an opponent who looks out of the picture reads as a plate from a bestiary and
not as somebody coming at us.

- **People** stand square to us, chest and both shoulders to the front, and look at the viewer
  (from under a hat brim, through a veil, through a lowered visor).
- **Animals and creatures** come towards us: chest and forelegs to the front, the body angled
  only as far as the silhouette needs, the head pointed at the viewer.
- **Machines** turn their lens, sensor or front face on the viewer.
- A weapon or tool is held low or out to the side. Nothing is aimed at the viewer.
- No profile and no three-quarter view turned away. This holds for every universe, for every
  new enemy kind, and for each universe's canon `style-enemy` reference, which is what the next
  enemy is generated from.
- `enemy_fallen` and the remains views are not bound by it: a body lies as it fell.

The rule replaced "facing left towards the party column", which came from the layout where the
party stood in a column on the left. All seven kinds of v1 follow the new rule.

### Where the UI needs calm areas

- `location`: hotspots are placed after generation (fractions of width and height in the
  scenario YAML); the subject prompt names two or three calm regions so hotspots do not cover
  the focal point. When the YAML comes first (the scenario generator writes positions before
  any image exists), the subject prompt places each clue object where its position says, so
  the hotspot sits on a real thing.
- `map`: nodes are 180 px cards; the image is a texture, not an illustration with a subject.
- `scene`: the panel sits over the right third at every viewport (`object-position: 30%`
  keeps the subject on the left when the picture is cropped), so the subject prompt names
  what the right third holds and it is never the subject. Since the 21:9 size the prompt opens
  the composition with "Very wide 21:9 panoramic shot", puts the subject and every lit element
  left of centre inside the middle 16:9 area (never in the right third) and says the outer left
  and right edges hold only background, so a 16:9 or narrower screen and the 3:2 world-picker
  card crop nothing that matters.

### A closeup and its overview agree (2026-12-29)

A clue's closeup and the location painting it is marked on show the same thing, so they have to
agree: the shape of the object, how it lies or is folded, where it is, and what stands around
it (a ribbon in one loop on the page of a file is not a ribbon in two tails on bare baize; a man
in a hooded cloak is not a man in a top hat). The same holds for any two pictures of one thing:
remains and their details, an enemy figure and the scene it stands in, an item's cut-out and its
scene.

- The second picture of a pair is always generated with the first as a reference; whichever
  exists first is the prop for the other. The surest way to a closeup is the location itself:
  cut the painting around the clue's mark, enlarge the crop and repaint it as a close view,
  adding only the detail the small source cannot show.
- A closeup adds detail, never furniture: nothing stands in it that the overview does not show
  at that spot, and whatever it shows of the surroundings is in the overview too. A person or
  thing with a mark on the location is painted in the location under the mark.
- Repainting a pair with another generator keeps a mismatch that was already there; check
  every pair after generation, side by side, before the pictures ship.
- Positions stay: when an overview is corrected to match its closeup, the clue objects remain
  under their YAML positions.
- A person painted in a location who can be put down has a variant of the painting without
  them (`imageVariants` of the location, an edit of the painting: "repaint exactly as it is,
  the man is gone"), one per combination that can occur; the fallen lie as remains on the
  variant. A fight fled or never begun keeps the painting with the person in it.

The author's rule, after the token of `river-stair/new-file` lay differently in its closeup
than on the reading-room table.

#### The ground under a closeup is the room's (2026-12-30)

A close view that is not cut from a location painting still shows a place: the floor a body
lies on, the table under an object, the light and the weather. That place is the room the
picture is shown in, not a floor of its own (a man who fell on the river stair's wide wet
flagstones lay, seen close, on small cobbles and, before that, on a carpet).

- Before a remains view, a clue on remains or any other closeup with ground in it is drawn,
  find where the game shows it: for remains, every fight with that enemy and the room it is
  fought in.
- Generate it with that room's painting as a reference for the background: a crop of the floor
  at the spot, sent after the subject's own reference with a sentence that it shows only what
  the ground is made of. Name the ground in the prompt too (material, size of slabs or boards,
  wet or dry, what lies on it, the colour and direction of the light).
- After generation lay the closeup next to the room and compare the background: material and
  scale of the floor, what lies on it, light, weather. A mismatch is corrected with an edit pass
  that changes only the ground; figure and clue positions stay.
- A picture shown in several different rooms gets a version for each room; where that is not
  worth it, a ground that claims nothing: deep shadow with no readable floor.
- A repaint of an existing picture keeps the old ground, right or wrong; the check is done
  again after every repaint.

### Decisions from the universe skins (2026-12-06)

- A drawn period chart or a station schematic behind the node overlay is the `map` type, not a
  new type: it keeps the map rules (low contrast, no labels, nodes on their own cards). No
  propagation needed.

### Motion types (0.5.0, decided 2026-12-07)

A motion asset is a derivative of one committed `scene` or `location` still: the **shipped
WebP** is the source (the generator's master is not committed, so the hash in the file name is
the WebP's sha256), the record carries the `motion` block (10), and a regenerated still orphans
its motion assets, which are regenerated or deleted in the same change. The engine owns the
set of kinds and the runtime; what moves on which screen is decided in 09; a universe may name
its own video locations but may not add a kind.

- **location_ambience** (used, the default): every `scene` and `location` still may carry a
  PixiJS 8 recipe over the untouched WebP (fog drift, water shimmer, candle and lamp glow,
  dust, drifting stars, heat haze), all oscillations on one master period so the loop is exact.
  No pixels are generated; the recipe JSON and any masks sit in a `motion/` folder next to the
  still (`images/scenes/motion/` in a universe, `images/motion/` in a scenario). Reduced
  motion shows the still.
- **location_loop** (used, hero screens only): a 5 s image-to-video loop of a `scene` or
  `location` still, the same still as first and last frame, Kling 2.6 Pro via fal (bake-off
  2026-12-07); VP9 + H.264, muted, under 1 MB, poster from the encoded clip. Where: the title
  scene pool of a universe (`universe.yaml -> scenes.title`; the settings pool stays shader
  ambience) and a short list of locations each universe names in its README when they are
  painted (`tokens.yaml -> motion.living_stills.video_locations` of the skin; empty until
  then). Reduced motion shows the poster.
- **location_settle** (deferred): a one-shot clip ending on the still; no screen entry or
  event in the engine needs one. Decided when a scenario wants an entrance (a door opening, a
  lamp lit) and names the event.
- **location_layers** and **depth_map** (deferred): parallax planes and fake-3D depth; no
  screen needs them while the layout is panel-over-painting (06). If one does, the layers are
  generated separately (plate plus elements), never cut from a finished painting.
- **Portraits, items, enemies, icons and the map** stay still: a blinking portrait next to
  the odds and the log would pull the eye from the numbers, the map is a texture under node
  cards. If a universe ever earns a living portrait, 10 names the model for it.

Universe skins: all three (lovecraft, drift, gaslight) have scene pools and painted locations,
so none is `n/a`; lovecraft drops `map`, which is not a motion source anyway.

## Machine block

`tokens.yaml -> asset_types` in this folder (sizes, display sizes, folder per owner; the
motion kinds used are listed there too, the deferred ones as comments); universe
`tokens.yaml -> asset_types` holds composition and background overrides only.
