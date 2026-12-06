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

The type set, sizes, folders and naming are the engine's ([engine 03](../../03-asset-types.md),
defaults in `framework/defaults/asset-types.yaml`). This chapter decides only how *Silent Orbit*
composes and backgrounds each type; the overrides are listed in `tokens.yaml` → `asset_types`.

| Type | Used for | Drift overrides |
| --- | --- | --- |
| portrait | party cards, character creation, turn order | background flat `color.base.surface`; **helmet off**, grey neck ring and chest plate in frame; three-quarter view, eye level; cool key from upper left, amber rim from the right |
| item | inventory, loot, the equipment of an archetype | transparent; slight three-quarter top-down view; **no ground shadow**; cases and kits shown open so the contents read; weapons diagonal lower-left to upper-right; prompts describe weapons as compact station sidearms and tools (a plain "pistol" prompt was refused once by the safety system, see the item record) |
| location | the location image with clue hotspots | 3:2; eye level down the room's axis; the scenario's clue objects placed roughly at their YAML positions so hotspots sit on real things; no characters; one working lamp and one amber or red practical light per room |
| enemy | combat cards | transparent; full body, facing left; machines with the threatening tool extended and lit; humans with the visor down |
| icon (families of 04) | attribute, skill, status, resource, item category, map marker | generated as a 3 × 2 sheet under the icon exception of the style block and cut; see 04 |
| scene | the title screen (pool: the station from the shuttle window, the docking spine, the observation deck) and the settings screen (the maintenance console, the suit rack); `universe.yaml -> scenes`, files in `content/universes/drift/images/scenes/` | the location light (one cool work lamp, one amber practical), 3:2; the subject in the left two thirds, the right third void, a dark bulkhead or dark lockers; no characters (2026-12-07, one variant each, not canon) |
| ui_mock | calibration and `canon/ui` only, never shipped | default |

Dropped for this universe: `map` as an image (the node map is drawn by the UI on a flat
`background` panel; if the engine ever adds a map background type, drift would use a monoline
deck plan under the icon exception), `ui_frame` (all chrome is CSS, see 05).

Shared camera and light: portraits and enemies use the same eye-level view and the same
upper-left cool key with the amber rim, so a combat screen with two drones and three crew
cards reads as one room. Items use a slight top-down view on transparency so they sit on any
panel; their light is the same key, which is why the pistol's slide and the neck ring of a
portrait match.

Audio types used (`music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`, `voice_line`) are
decided in [11](11-audio.md) and listed under `asset_types` as well.

## Machine block

`tokens.yaml` → `asset_types` lists the used types as `name: {inherit: default, overrides…}`.
