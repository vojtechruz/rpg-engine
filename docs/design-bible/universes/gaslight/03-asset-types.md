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

The type set, sizes, folders and naming are the engine's (`../../03-asset-types.md`,
`../../10-production.md`); this chapter gives only the universe's **composition and
background overrides** (`tokens.yaml` → `asset_types`), with the canon example per type.

| Type | Used for here | Override |
| --- | --- | --- |
| portrait | the archetypes, the party cards, character creation, NPC portraits in dialogues (`portrait:` in dialogue YAML) | background flat `color.base.surface` (soot brown); bust, three-quarter, eye level, lamp from the lower left; the hat, veil or collar is the silhouette; no hands, no props covering the face. Example: [portrait](canon/style/portrait.png), [portrait-porter](canon/style/portrait-porter.png) |
| item | the inventory (`items.yaml`: revolver, derringer, sword-cane, bullseye lantern, plate camera, magnesium flash, planchette, telegram, notebook, chloral, lock picks, railway timetable) | transparent; an oil study cut out, slight three-quarter top-down, no ground shadow; **painted, not rendered**: the prompt names the brushstrokes (visible loose strokes, matte surface, glass as a few broad strokes with one thick highlight, no reflections of a room); emitters (the lantern) light only the inside of their own glass. Example: [item](canon/style/item.png) |
| location | the location image with clue hotspots (`image:` of every location) | opaque scene, 3:2; horizon at one third, one or two lamps inside the scene named in the prompt, fog or umber dark as the depth cue, **something older beneath or behind the scene** named in the prompt, no characters unless the scene says so. Examples: [street](canon/style/location.png), [reading room](canon/style/location-interior.png) |
| enemy | combat cards (`enemies.yaml`: lodge member, hired bruiser; scenario opponents) | transparent; full body, three-quarter, facing left, readable silhouette, feet on the ground, mouth closed, nothing glowing; human enemies are painted as characters full length; the one violet object marks the lodge. Example: [enemy](canon/style/enemy.png) |
| icon (families `attribute`, `skill`, `status`, `clue`) | the character sheet, party cards, condition tags, hotspot glyphs | transparent sheet per family, 3 × 2 (clue 3 × 1), letterpress ornaments per 04, alpha cleanup before cutting. Example: [icon sheet](canon/style/icons.png) |
| scene | the title screen (pool: the department's gate, the river stair, the reading room at night) and the settings screen (the instrument table, the cloakroom); `universe.yaml -> scenes`, files in `content/universes/gaslight/images/scenes/` | the location medium and lamp, 3:2; the subject in the left two thirds, the right third fog, black river or dark panelling; people allowed as small figures; the lamp and the older thing beneath or behind the scene named as in every location (2026-12-07, one variant each, not canon) |
| ui_mock | the frame language of 05, once; not shipped | engine zones in reading order, blank bone-white label bars where text would be, paintings inside the frames in the oil medium, chrome flat and matte. Example: [ui mock](canon/ui/ui-mock.png) |

Dropped for this universe: `map` (the engine draws the node map from `mapPosition`; a drawn
chart of London could come later as a background and would be a propagation candidate),
`ui_frame` (the theme is CSS, 05). `ui_mock` was generated once in calibration to decide the
frame language and stays in `canon/ui/` as the reference for the first themed screenshot,
which will sit next to it.

Shared camera and light: portraits and enemies share eye level, the three-quarter view, the
lamp from the lower left and the umber ground, so a combat screen reads as one room; items
share the ground and the lamp but take a slight top-down view so they sit on any panel;
locations carry the same lamp inside the scene. The hotspot rings of the UI (02,
`semantic.clue.*`; brass rings in the mock) are drawn over the location image and are the only
chrome allowed on it.

Audio types used: all six, framework defaults, with music tracks at 90–150 s (11). The
narrator's lines live next to their scenario (`audio/<lang>/<key>.mp3`, produced by
`tools/narrator-tts`), campaign location images next to their scenario (`images/<id>.png`);
universe-wide art (archetype portraits, items, enemies, icons) goes where the engine's
production chapter decides.

## Machine block

`tokens.yaml` → `asset_types` lists the used types as `name: {inherit: default, overrides…}`.
