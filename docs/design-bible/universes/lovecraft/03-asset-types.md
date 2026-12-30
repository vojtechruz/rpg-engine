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
| portrait | the three archetypes, the party cards, character creation, NPC portraits in dialogues (`portrait:` in dialogue YAML) | background flat `color.base.surface`; bust, three-quarter, eye level; the hat or collar is the silhouette; no hands, no props covering the face. Example: [portrait](canon/style/portrait.png) |
| item | the inventory (`items.yaml`: revolver, knife, wool coat, lantern, lockpick set, bandage, whisky, letters, keys, medallion) | transparent; a charcoal study cut out, slight three-quarter top-down, no ground shadow; emitters (the lantern) light only themselves. Example: [item](canon/style/item.png) |
| location | the location image with clue hotspots (`image:` of every location) | opaque scene, 3:2; horizon at one third, fog as the depth cue, one wrong detail named in the prompt, no characters unless the scene says so (the cellar ritual and the office with the professor are the exceptions and say so); applied 2026-12-07: a person an unconditional clue or the description names (the witness in the cell, the librarian, the guard) is painted small, a person behind a conditional clue is not (the image has no per-state variants); interiors the party has entered are seen from inside, never through their grille. Example: [location](canon/style/location.png) |
| enemy | combat cards (`enemies.yaml`: cultist, armed cultist, hound; scenario opponents) | transparent; full body, front view, facing the viewer (engine 03), mostly silhouette with lost edges, feet on the ground, mouth closed; human enemies are drawn as characters full length. Example: [enemy](canon/style/enemy.png) |
| icon (families `attribute`, `skill`, `status`, `clue`) | the character sheet, party cards, condition tags, hotspot glyphs | transparent sheet per family, 3 × 2 (clue 3 × 1), stamp marks per 04. Example: [status sheet](canon/style/icons-status.png) |
| scene | the title screen (pool: the harbour at dusk, the street in fog, the shore in the morning) and the settings screen (the investigator's desk, the university archive); `universe.yaml -> scenes`, files in `content/universes/lovecraft/images/scenes/` | the location medium and lamp, 3840 x 1648 (21:9, since 2026-12-07; was 3:2); the subject left of centre in the middle 16:9, the right third fog over water, blank sky or a dark panelled wall; people allowed as small figures, never a portrait; one wrong detail as in every location (2026-12-07, one variant each, not canon) |

`map` (added 2026-12-12, was dropped): one chart per scenario, used by all its acts, `images/map.webp`
in the scenario: a hand-drawn surveyor's plan in smudged charcoal and thin ink on brine-stained
paper, the sheet edge to edge seen from above, quiet and low in contrast, no writing of any kind;
what stands at each place is drawn under its `mapPosition`; the one wrong thing is a tide-green
ring stain in a corner; reference `canon/style/location.png`, 1536 x 1024, quality medium.

Dropped for this universe: `ui_frame`
(the theme is CSS, 05), `ui_mock` (not generated in calibration; deferred until the first
themed screenshot of the location screen replaces it in `canon/ui/`).

Shared camera and light: portraits and enemies share eye level (portraits in three-quarter
view, enemies facing the viewer, engine 03), the
lamp from the lower left and the cold tint, so a combat screen reads as one room; items share
the tint and the lamp but take a slight top-down view so they sit on any panel; locations
carry the same lamp inside the scene. The hotspot rings of the UI (02, `semantic.clue.*`)
are drawn over the location image and are the only chrome allowed on it.

Audio types used: all six, framework defaults, with music tracks at 90–150 s (11). The
narrator's lines already live next to their scenario (`audio/<lang>/<key>.mp3`, produced by
`tools/narrator-tts`), and campaign location images already live next to their scenario
(`images/<id>.webp`); universe-wide art (archetype portraits, items, enemies, icons) lives in
`content/universes/lovecraft/images/<type>s/` per the engine's production chapter.

### Produced (2026-12-07)

First full round: 3 portraits (Harriet Cole as the investigator per canon, a fighter, a
mystic), 3 enemies (the canon hound redrawn, cultist, armed cultist regenerated once to face
left), 11 items (the canon lantern subject reused; the revolver passed only as "a small old
six-shot pistol of the kind a town constable carried", the lockpick set as "a locksmith's tool
roll", see 10), icon sheets `attribute`, `skill` (two sheets) and `status` (the canon sheet
copied and cut), 24 tiles; the 19 location paintings and 3 NPC portraits of the campaign next
to their scenarios. Accepted with notes: the revolver has a swing-out cylinder rather than a
top-break; the armed cultist's tide-green sheen covers the whole sou'wester. The icon prompt
of the canon status sheet transferred to the other families without change.

## Machine block

`tokens.yaml` → `asset_types` lists the used types as `name: {inherit: default, overrides…}`.

### Produced (2026-12-26): backgrounds and perks

The six backgrounds have an icon and a scene, the nine perks a card can show have a scene
(`icon_background`, `background_scene`, `perk_scene` of the engine's 03; a perk has no icon).
**Scenes by Nano Banana** (`framework/tools/generate_nb.py`, 1K, the style block,
`light-block-nb.md` and one ability scene as `--mood-ref`), after a pilot of thirteen images
the same day: nothing was refused in the direct wording OpenAI refuses here (a revolver aimed
at bottles, refused four times for `scene-skill-firearms`; a lock picked on a house door; a
rifle fired from a trench; a guard with a shotgun; a body under a sheet in a dissecting room;
a knife against a cultist's club). Without the block the pictures are light ink and
watercolour; with it they come down to the dark and grain of the OpenAI scenes, with a
cleaner contour line left. All fifteen were accepted at the first call. **Icons by OpenAI**
as before (one sheet, the canon status sheet and `icons-skill.png` as references, first
try); cut-out items stay with OpenAI too (Nano Banana's revolver is more exact but sharper,
less of a charcoal study).

### Produced (2026-12-26): ability scenes moved to Nano Banana

The six attribute and twelve skill scenes were repainted from their recorded subjects with
`generate_nb.py`; the file names stayed. References are four of the original OpenAI scenes kept
as `canon/style/nb-ref-*.webp`, never the scene's own original. The first set used
`location.png` plus one original and the light block as it was: the eight indoor scenes matched,
the ten outdoor ones came out steel blue, because the block itself said "deep blue-grey" and
"cold slate grey". The block now says warm charcoal grey and rules blue out; with it and
originals only as references the ten were redone and sit in the neutral grey-brown key.
Subjects carry "Close medium shot, the main figure fills about half of the picture height" in
front (Nano Banana frames wider), except the two where scale is the point (will, agility).
Dodge was rewritten to a leap in mid-air: a figure thrown against a wall reads as leaning on it.
30 calls, 1.87 USD. After the author's review agility became a leap between roofs and the dodged cargo net
swings on a slanted rope with a barrel tumbling out: motion has to be drawn, a hanging net and a
walk along a ridge read as standing still.

### Produced (2026-12-28): item scenes moved to Nano Banana

The ten `scene-item-*` scenes were repainted from their recorded subjects with "Close medium
shot, the figure and the item fill most of the picture" in front; file names stayed. References:
the item's cut-out first, then two of the `canon/style/nb-ref-*` scenes (`--ref` and
`--mood-ref`). Three motifs that were ways round OpenAI's filter were replaced by the plain
use: the revolver is aimed down a hallway (was: wiped with a cloth), the cartridges are loaded
into the swung-out cylinder (was: counted into a row), the lock picks open a door (was: "fine
steel tools" held up at a desk). Two more were redone for size and framing (cellar key,
knife). What the Gaslight round taught holds here: sizes are given in hands and fingers,
counted things add up (five places empty in the box: four in the cylinder, one in the
fingers), and a small fix is an edit pass with the picture itself as the only reference. The
six remains closeups stay with OpenAI until the enemy figures move: clues sit on them by
coordinates. After the author's review six were
redone: the cartridges from the same angle as Gaslight's (from behind over the grip), the
bandage already wound with the roll on the blanket (it hung in the air), a full-size cellar
door (the close shot read as a hatch), the lantern over a stair going down into the dark, the
study door full size with the figure right at it, the coat down to the calf. A door needs its
size stated against the figure (knob at hip height, top above the head). Cost for this
universe and Drift together: 3.34 USD. A second review round: a swung-out cylinder leaves an empty
window in the frame (say so, or the gun comes back closed with a second cylinder beside it);
a door has its lock on the edge opposite the hinges; a cellar door is reached by steps going
down. In the end the loading scene was drawn from scratch with a top-break revolver, as in
Gaslight: Nano Banana draws a broken-open gun right and a swung-out cylinder wrong. The box in that scene and the `item-cartridges` cut-out (redrawn by OpenAI the
same day) now show twelve, the pack the game sells; both had ten.

### Produced (2026-12-29): campaign locations, clues and maps moved to Nano Banana

The sixty pictures of the three Missing Scholar scenarios (20 locations and areas, 37 clue
closeups, 3 maps) were repainted from the OpenAI pictures themselves: the original as the
first `--ref`, then `nb-ref-1` and `nb-ref-2`, the style block and `light-block-nb.md`, with
"Repaint the first attached image, keeping its composition and everything in it exactly where
it is" and the recorded subject as an inventory. The prompt names the cold grey-blue key of
the first image and says only lamps, flames and lit windows are warm; with that the repaints
keep brightness and warmth within a point or two of the originals and need no grade. Clue
positions in the YAML are unchanged. Three things did not come by themselves:

- **Maps** came back a third darker and blue instead of paper-coloured. The drawing was
  right, so each was matched to its original in Pillow (per-channel mean and spread).
- **Closeups that disagreed with their location** (engine bible, "A closeup and its overview
  agree"). A repaint keeps an old disagreement. Twelve closeups were drawn again from an
  enlarged cut of the repainted location: the cellar door (had a padlock the hallway door
  lacks), the chalk symbol, the ritual, the shop counter (now with the shopkeeper, without a
  cash register), the librarian (no lamp on her desk), the witness, the warehouse guard (flat
  cap, not a sou'wester), the professor (lantern on the crate, salt ring), the ledger
  (gooseneck lamp, not a lantern), the bench with the letters (wooden slats, not stone) and
  the wet floor (grilles, not shelving). Where a figure's face mattered, the first repaint
  went in as a second reference. Four of these came back browner than the set and were cooled
  in Pillow outside the lamp-lit areas.
- **Left as they are on purpose:** closeups that show the place after the party has acted
  (the restricted section's gate unlocked, the ledgers open, the first-aid box open) and
  closeups of enemies who are not painted into the location at all (the hounds, the kerosene
  crew, the ledger keeper), which is the better pattern.

People painted into a location who leave it (2026-12-29, `imageVariants`): the cellar after
the ritual is broken (`ritual-interrupted`: the three men and the hound gone, the professor
still in the salt ring), the warehouse floor once the guard has lost the fight (`guard-down`,
set only by the fight: talked down, slipped past or shown the medallion he is still there)
and the library after closing time (`library-closed`: no librarian). Each is an edit pass on
the location's master. The marks of the ritual and of the guard go with them. The professor
in the warehouse office has no variant: freeing him ends the scenario, so the room is never
seen without him. The reading
room got an edit pass so that it shows the twelve kerosene tins of the clue text (it had
three churns), and the cans closeup was redrawn from it. Portraits (`*.png`) stay with
stage 5. Cost: 6.42 USD.

### Produced (2026-12-30): items, fallen figures and remains moved to Nano Banana

The twelve item cut-outs, the three fallen figures and the six remains views were repainted
from the OpenAI pictures themselves, the way Gaslight's were the same day; file names, sizes
and the clue positions of `enemies.yaml` stayed. Two things differ here. The flat ground a
cut-out is painted on is **magenta** (`#FF00FF`), not green: this world's accents are tide
green and verdigris, which a green key eats. And the fallen figures were **darkened** after
keying (alpha eroded by 2 px, gamma 1.25, gain 0.72): drawn onto the cellar, the vault and the
warehouse the old ones were lighter than the floor around them, with a pale rim, and read as
pasted on.

**A closeup lies on the floor of its room.** The same kind falls in rooms with different
floors, so a kind's remains carry one version of the close view and of its clue paintings per
floor (`remains.grounds.<key>`), and the fight says which floor it is fought on
(`enemies[].remains.ground`). The cultist: bare boards (the reading room) and stone flags
(the cellar, the vault). The armed cultist: stone flags and the salted boards of the
warehouse. The hound: stone flags, the breakwater's wet granite with weed, the wet concrete of
the stacks. Each version is an edit pass on the kind's repainted closeup with a crop of the
room's floor as the second reference ("the second image shows only what the ground is made of:
take nothing else from it"); the body, its pose and the clue positions do not move. A new
fight in a new room means a new key and a new set of pictures, not a reuse of the nearest one.
The room decides the props too: the armed cultist's views had a kerosene lantern standing on
the floor beside him, which neither the cellar, the vault nor the warehouse has there, so an
edit pass took it out of all six and left the warm light from that side.

**Bound, he looks bound.** The guard of the salt warehouse can be knocked out, bound and
questioned; as a captive he showed the dead man's picture, arms flung wide. A kind may now
carry a figure and a close view of its own for a bound captive (`remains.bound`, and
`grounds.<key>.boundCloseup` for a floor): the armed cultist lies with a rope round his arms
and chest and his hands behind his back, eyes closed, breathing. The clue marks sit where they
sat. The plain cultist has no bound picture yet and shows the body's.

Cost: 2.79 USD.
