# 03 Asset types

Every image in the game belongs to exactly one asset type. Types are predefined in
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
| `map` | map | the map screen behind the node overlay (`map` of an act) | 1536 x 1024, 3:2; shipped as WebP q85 | scene | low contrast overall so node cards read on top; no labels, no compass letters; a universe may drop it (lovecraft does): the nodes then sit on the plain surface, not on a placeholder |
| `enemy` | enemy | combat cards (`enemies.yaml -> image`), 120 px on `surface_raised`, contained | 1024 x 1024, 1:1; shipped at 512 px | transparent | full body or bust per universe; facing left towards the party column; alpha threshold after generation |
| `icon_attribute`, `icon_skill`, `icon_status` | icon | attribute and skill rows, condition tags (`icon` on the attribute, skill or condition) | sheet 1024 x 1024 cut to 64 px tiles by `tools/cut-icon-sheet` | transparent | per universe (04); UI icons are not generated |
| `favicon` | icon | browser tab, bookmark bar, home screen | 1024 x 1024 master cut to 16, 32, 48, 180, 192, 512 | transparent; raster set on a flat rounded parchment tile | **engine-owned** (added 2026-12-07): one mark for the app whatever universe is loaded, an open book with a forking road in a monochrome ink line like the UI icon family (04); files at the web root `apps/game/public/`, one record on `icon-512.png`; `favicon.svg` drawn by hand. Propagation candidate: northward and drd-game added the same type |
| `scene` | location | full-bleed behind the title panel and the settings panel (06) | 1536 x 1024, 3:2; shipped as WebP q85; displayed full-bleed, cropped to the viewport | scene | same camera family as `location`, people allowed; the **right third kept quiet** (sky, fog, water, a dark wall) so the one panel can cover it; a pool per screen in `universe.yaml -> scenes`, one drawn per opening |

Dropped: none of the framework defaults. Added: `scene` (2026-12-07; icon families are the
default `icon` type with three names). northward added the same type for its title, settings
and prologue screens, so it is a propagation candidate for the framework defaults. The two
sizes used are the generator's 1024 x 1024 and 1536 x 1024. **Shipped sizes** (decided
2026-12-07, when every type got its first images): the paintings (`scene`, `location`, `map`)
ship as WebP quality 85 (about 150 to 300 KB each; twenty of them travel with one campaign),
portraits and enemies as 512 px PNG, items as 256 px PNG, icons as 64 px tiles; the
generator's master is not committed, the `.gen.json` next to the shipped file is enough to
regenerate it. The app resolves every path against the folder that declares it
(`apps/game/src/app/content/assets.ts`) and shows the dashed placeholder frame when a file is
missing (05); the content test checks that every declared image file exists.

### Shared camera and light

Portrait, item and enemy share the key-light side the universe picks (`visual_style.key_light`)
so they sit together in a party card next to an inventory and in a combat row facing enemies.
Location and map share the universe's default time of day. Icons share the palette, never the
rendering (they may be an EXCEPTION in the style block, 10).

### Where the UI needs calm areas

- `location`: hotspots are placed after generation (fractions of width and height in the
  scenario YAML); the subject prompt names two or three calm regions so hotspots do not cover
  the focal point. When the YAML comes first (the scenario generator writes positions before
  any image exists), the subject prompt places each clue object where its position says, so
  the hotspot sits on a real thing.
- `map`: nodes are 180 px cards; the image is a texture, not an illustration with a subject.
- `scene`: the panel sits over the right third at every viewport (`object-position: 30%`
  keeps the subject on the left when the picture is cropped), so the subject prompt names
  what the right third holds and it is never the subject.

### Decisions from the universe skins (2026-12-06)

- A drawn period chart or a station schematic behind the node overlay is the `map` type, not a
  new type: it keeps the map rules (low contrast, no labels, nodes on their own cards). No
  propagation needed.

## Machine block

`tokens.yaml -> asset_types` in this folder (sizes, display sizes, folder per owner); universe
`tokens.yaml -> asset_types` holds composition and background overrides only.
