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
| enemy | combat cards | transparent; full body, facing the viewer (engine 03); machines with the threatening tool extended and lit; humans with the visor down |
| icon (families of 04) | attribute, skill, status, resource, item category, map marker | generated as a 3 × 2 sheet under the icon exception of the style block and cut; see 04 |
| scene | the title screen (pool: the station from the shuttle window, the docking spine, the observation deck) and the settings screen (the maintenance console, the suit rack); `universe.yaml -> scenes`, files in `content/universes/drift/images/scenes/` | the location light (one cool work lamp, one amber practical), 3840 x 1648 (21:9, since 2026-12-07; was 3:2); the subject left of centre in the middle 16:9, the right third void, a dark bulkhead or dark lockers; no characters (2026-12-07, one variant each, not canon) |
| ui_mock | calibration and `canon/ui` only, never shipped | default |

Dropped for this universe: `ui_frame` (all chrome is CSS, see 05). `map` was dropped in
calibration and **re-added 2026-12-07** when the engine's map screen took a painting behind
the node cards: not the monoline plan once considered but the station seen from outside in
the location medium, starlight only, no highlight brighter than steel, so the cards read on
top (`cold-start/dead-signal/images/map-act-1.webp`); the node map still works without one.

Shared camera and light: portraits and enemies use the same eye-level view and the same
upper-left cool key with the amber rim, so a combat screen with two drones and three crew
cards reads as one room. Items use a slight top-down view on transparency so they sit on any
panel; their light is the same key, which is why the pistol's slide and the neck ring of a
portrait match.

Audio types used (`music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`, `voice_line`) are
decided in [11](11-audio.md) and listed under `asset_types` as well.

### Produced (2026-12-07)

First full round: 3 portraits (Ines Kowal per canon, a marine, a medic), 2 enemies (the canon
drone redrawn: second appearance, a candidate for `canon/objects`; the scavenger with the
visor down), 9 items (the stun baton was refused five times with stun, contact, discharge and
electrode wordings and passed as "a short insulated crew-control rod with a cap", see 10),
icon sheets `attribute` (regenerated twice: "a hand catching a falling bolt" draws a lightning
bolt until it says "screw bolt", and a framed line always gets a faint fill), `skill` (a 3 x 2
and a 2 x 2 sheet) and `status` (the canon sheet copied and cut, the pack still with straps),
22 tiles; the 4 locations and the act map of `dead-signal`. The medic's East Asian features
came out softer than written; accepted.

## Machine block

`tokens.yaml` → `asset_types` lists the used types as `name: {inherit: default, overrides…}`.

### Produced (2026-12-26): backgrounds and perks

The six backgrounds have an icon and a scene, the eight perks a card can show have a scene
(`icon_background`, `background_scene`, `perk_scene` of the engine's 03; a perk has no icon).
**Scenes by Nano Banana** (`framework/tools/generate_nb.py`, 1K, the style block,
`light-block-nb.md` and one ability scene as `--mood-ref`), after a pilot of fifteen images
the same day: nothing was refused in direct wording (boarding troopers firing a pulse rifle,
a wrench swung into an armed intruder's helmet, a tourniquet on a wounded crewmate, a lock
bypass into a sealed section, an agent with a drawn sidearm; also the stun baton with its
electrodes that OpenAI refused five times). With the block the pictures are close to
indistinguishable from the OpenAI scenes. The mood reference must be a scene of an
**unrelated subject**, or Nano Banana copies it (the pilot's tourniquet came back as
`scene-skill-medic`'s twin). Twelve of fourteen were accepted at the first call; the boarding
came back once as a drawn illustration and passed with another mood reference, the ring-born
figure had to be told to stand with the boot soles on the wall. **Icons by OpenAI** as before
(the canon status sheet and `icons-skill.png` as references); cut-out items stay with OpenAI
too.

### Produced (2026-12-26): ability scenes moved to Nano Banana

The six attribute and ten skill scenes were repainted from their recorded subjects with
`generate_nb.py`; the file names stayed. References: `location.png` and one original scene as
`--ref`, another original as `--mood-ref`, always scenes of other subjects (four originals are
kept as `canon/style/nb-ref-*.webp`). All sixteen were accepted at the first call; with
references of other subjects nothing was copied. The pictures are a little greyer and lower in
contrast than the OpenAI ones and show the crew member from the front more often (visor dark).
16 calls, 1.01 USD. After the author's review three were rewritten: reflexes (the body stretched in mid-air, the
case spilling tools), composure (sparks and two crew in panic around the calm one, so the
picture shows what the calm is against) and marksmanship (four cans far apart on a near crate:
small targets in a tight row read as one block). A second review changed two again: composure shows the crew member working the fault at
the console among red warnings (calm with nothing to do reads as idleness), and the range has a
gap where the shot-off can stood (what lies on the deck must be missing from the row). A third pass gave the control room a lit red beacon and a fall of sparks from the ceiling. The
range took two more: a camera beside the cans with the shooter far away was turned round by the
author (the figure near, the target far, as in the other scenes); what works is the shooter large
in front and, ten metres off, cans the size of a paint tin under their own work light.

### Produced (2026-12-28): item scenes moved to Nano Banana

The nine `scene-item-*` scenes were repainted from their recorded subjects with "Close medium
shot, the figure and the item fill most of the picture" in front; file names stayed. References:
the item's cut-out first, then two of the `canon/style/nb-ref-*` scenes (`--ref` and
`--mood-ref`). Nano Banana blows small hand-held things up when asked to make them "the
sharpest thing in the picture": the power cell came back as big as the chest, the charge pack
as long as the forearm, the pistol twice life size. Sizes stated against the glove ("the size
of a bar of soap", "the grip just fills the glove") brought them back. The wrench was redone
with its jaws on the bolt. The four remains closeups stay with OpenAI until the enemy figures
move: clues sit on them by coordinates. After the author's review five were redone: a pale keycard on a dark reader with
a green ring (grey on grey was lost), medkit and toolkit with lids that match their bodies,
the power cell slid sideways into the side of the chest unit (it went in towards the chest),
the wrench in a close shot with the bolt head between its jaws. A thing that plugs into
something needs its direction stated. A second review round asked what the
things are for and whether they fit: the wrench tightens a nut on a leaking pipe flange, the
injector plugs into a port on the suit instead of piercing it, the power cell goes into a hip
pack deep enough to hold it. Cost: see Lovecraft's 03 (3.34 USD for both). The power cell finally goes into a slot in the side of the backpack,
seen from behind; a pack invented for the hip floated beside the leg.

### Produced (2026-12-29): campaign locations, clues and map moved to Nano Banana

The eleven pictures of Dead Signal (4 locations, 6 clue closeups, the map) were repainted
from the OpenAI pictures themselves: the original as the first `--ref`, then `nb-ref-1` and
`nb-ref-2`, the style block and `light-block-nb.md`, with "Repaint the first attached image,
keeping its composition and everything in it exactly where it is" and the recorded subject as
an inventory. All eleven were accepted at the first call; brightness and the blue key stay
within a few points of the originals and nothing was graded. Clue positions are unchanged.

- **Closeup and location** (engine bible, "A closeup and its overview agree"): five of six
  pairs agreed. The locker closeup had the helmet on a shelf that the airlock does not have
  and was drawn again from an enlarged cut of the repainted airlock.
- **Who is still there:** the two drones hang in the reactor room painting, so the room has
  a variant without them once they are down (`imageVariants`, flag `drones-down`), and their
  mark goes with them. The scavenger on the command deck is not painted into the location,
  only into his closeup, and needs nothing. The room's description no longer says that
  something moves along the ceiling: a description has no variants, so it must hold in
  both states; the drones' mark and the station's warning say it.

Cost: 1.21 USD.

### Produced (2026-12-30): items, fallen figures and remains moved to Nano Banana

The ten item cut-outs, the two fallen figures and the four remains views were repainted from
the OpenAI pictures themselves, as in the other two worlds the same day; file names, sizes and
the clue positions of `enemies.yaml` stayed. A cut-out is painted on a flat **magenta** ground
(`#FF00FF`) and keyed: the teal and cyan of this world's lights would not survive a green key.
The pulse charges show eight cells, a full pack, and eight indicator lights (the repaint kept the original's six; an edit pass asked for "one more light" at a time and the result was counted). The fallen figures were darkened after keying
(alpha eroded by 2 px, gamma 1.2, gain 0.68): the reactor section and the command deck are
darker than the figures were drawn.

**A closeup lies on the floor of its room.** All four remains views lay on an open grating of
bars, which neither room has: the scavenger falls on the command deck and the drones in the
reactor section, both floors of closed deck plates with inset panels of fine mesh and frost in
the seams (the reactor's with a worn yellow line). Each view got an edit pass with a crop of
its room's floor as the second reference; the figures and the clue positions did not move, and
the descriptions now say "on the deck". Each kind falls in one room only, so one version of
each view is enough; a fight in another room needs its own (`remains.grounds`).

Cost: 1.62 USD.
