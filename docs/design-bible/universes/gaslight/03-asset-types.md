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
| enemy | combat cards (`enemies.yaml`: lodge member, hired bruiser; scenario opponents) | transparent; full body, front view, facing the viewer (engine 03), readable silhouette, feet on the ground, mouth closed, nothing glowing; human enemies are painted as characters full length; the one violet object marks the lodge. Example: [enemy](canon/style/enemy.png) |
| icon (families `attribute`, `skill`, `status`, `clue`) | the character sheet, party cards, condition tags, hotspot glyphs | transparent sheet per family, 3 × 2 (clue 3 × 1), letterpress ornaments per 04, alpha cleanup before cutting. Example: [icon sheet](canon/style/icons.png) |
| scene | the title screen (pool: the department's gate, the river stair, the reading room at night) and the settings screen (the instrument table, the cloakroom); `universe.yaml -> scenes`, files in `content/universes/gaslight/images/scenes/` | the location medium and lamp, 3840 x 1648 (21:9, since 2026-12-07; was 3:2); the subject left of centre in the middle 16:9, the right third fog, black river or dark panelling; people allowed as small figures; the lamp and the older thing beneath or behind the scene named as in every location (2026-12-07, one variant each, not canon) |
| ui_mock | the frame language of 05, once; not shipped | engine zones in reading order, blank bone-white label bars where text would be, paintings inside the frames in the oil medium, chrome flat and matte. Example: [ui mock](canon/ui/ui-mock.png) |

Dropped for this universe: `ui_frame` (the theme is CSS, 05). `map` was dropped in
calibration and **re-added 2026-12-07** when the engine's map screen took a painting behind
the node cards: a district plan of the river bank seen from above in the oil medium, umber
blocks and fog-green river, very low contrast, no letters, no compass, no routes
(`river-stair/new-file/images/map-act-1.webp`); the node map still works without one. `ui_mock` was generated once in calibration to decide the
frame language and stays in `canon/ui/` as the reference for the first themed screenshot,
which will sit next to it.

Shared camera and light: portraits and enemies share eye level (portraits in three-quarter
view, enemies facing the viewer, engine 03), the
lamp from the lower left and the umber ground, so a combat screen reads as one room; items
share the ground and the lamp but take a slight top-down view so they sit on any panel;
locations carry the same lamp inside the scene. The hotspot rings of the UI (02,
`semantic.clue.*`; brass rings in the mock) are drawn over the location image and are the only
chrome allowed on it.

Audio types used: all six, framework defaults, with music tracks at 90–150 s (11). The
narrator's lines live next to their scenario (`audio/<lang>/<key>.mp3`, produced by
`tools/narrator-tts`), campaign location images next to their scenario (`images/<id>.webp`);
universe-wide art (archetype portraits, items, enemies, icons) lives in
`content/universes/gaslight/images/<type>s/` per the engine's production chapter.

### Produced (2026-12-07)

First full round: 3 portraits (the canon investigator and porter, a new alienist with a tall
wing collar), 2 enemies (the canon lodge member with the one violet disc, a hired bruiser),
15 items (revolver, derringer, sword-cane and lock picks refused once or twice and passed in
the antique-object register, see 10; the sword-cane regenerated once to show the steel; the
telegram and timetable carry blank bars only), icon sheets `attribute`, `skill` (two sheets)
and `status` (regenerated once: a plain prompt drifts to shaded relief, the explicit
"completely flat, no shading, no relief, no bevel" sentence fixed it), 24 tiles, all with the
canon mixed sheet as `--ref`; the 2 locations and the act map of `new-file`. Sizes used:
1024 x 1024 for enemies and sheets (the engine's 03), not the 1024 x 1536 / 1536 x 1024 the
style block's per-type lines said; the style block now follows. Known weak reads at 16 px:
the melee sword-cane and the intimidation cane thin to a slanted line.

## Machine block

`tokens.yaml` → `asset_types` lists the used types as `name: {inherit: default, overrides…}`.

### Produced (2026-12-20): the pawnshop

A third place of `river-stair/new-file`, the pawnshop by the Embankment, for the scenario's
merchant: the location painting (`pawnshop.webp`: one oil lamp behind a brass grille, the
pawnbroker small behind the bars, the older thing a floor of worn churchyard slabs), the
close view of the grille (`clue-the-grille.webp`, the location painting as the second
reference) and the pawnbroker's portrait (`pawnbroker.png`: skullcap and a jeweller's loupe
as the silhouette, the same man as in the painting). All three accepted at the first
generation. The district map was repainted from itself with one change: a lit shop window
on the corner between the church and the railway, under the place's node.

### Produced (2026-12-26): backgrounds and perks

The five backgrounds have an icon and a scene each, the eight perks a player can meet in
character creation a scene (`icon_background`, `background_scene`, `perk_scene` of the
engine's 03). Eight perk icons were drawn too and dropped the same day: perks carry no icon
(engine 03), their cards show a crop of the scene. **Scenes by Nano Banana** (`framework/tools/generate_nb.py`, 1K, the style block,
`light-block-nb.md` and one ability scene as `--mood-ref`), after a pilot of twelve images on
2026-12-25: it refused nothing in the direct wording OpenAI refuses (a service revolver, a
set of lock picks, a lock picked on a house door, a drawn sword-cane against a man with a
cudgel, a rifle fired from a parapet), follows the subject more closely, and with the light
block sits next to the OpenAI ability scenes. All thirteen passed at the first call; two were
redone for period detail (roll film on the reporter's line, green banknotes in the aunt's
envelope). A rank or trade word paints its uniform: "a sergeant's stare" came back twice as a
constable in a helmet, so the perk's subject says "a plain-clothes man ... no uniform, not a
policeman". **Icons by OpenAI** as before (three sheets with the canon sheet and
`icons-skill.png` as references, all first try): Nano Banana's ornaments are thinner line
drawings and its cut-out items sharper and more rendered than painted, so icons and items
stay where they were. Cost: about 5 to 7 cents per Nano Banana scene against roughly 2 to 3
for an OpenAI one at medium.

**Ability scenes moved to Nano Banana (2026-12-26).** The six attribute and twelve skill scenes were
repainted from their recorded subjects; the file names stayed. A first set with the light block
of the day before and a Nano Banana background scene as `--mood-ref` came out grey-green and
lighter than the brown and orange originals and was not kept. What brought the colour back, in
order of effect: three of the original scenes as references (`canon/style/nb-warm-*.webp`, two as
`--ref`, one as `--mood-ref`), `style-block-nb.md` (the style block without its cool fog), and the
light block rewritten to name the colour first. A colour sentence in the subject alone did
nothing. A scene whose own original is among the references comes back as a copy of it, so the
references are always scenes of other subjects (the fourth file of each group stands in).
Nano Banana also frames wider than OpenAI on the same words: bearing, observation and intimidation
carry "Close medium shot, the figure fills about half of the picture" in front. A trade word alone
("a pawnbroker") came back as a youth; age and build are stated. Details the words left out are
lost: the runaway cab came without a horse until the subject named it, the roof jumper's coat
flies only when the subject says so. About 6.5 cents a call; the whole round with its trials
cost 3.36 USD. Five subjects were then rewritten after the author's review, each to say the one thing the
picture has to show: a bare head when the hat is handed over, the table the vase falls from,
flame and curtain blown the same way, the leap itself with the horse an arm's length away, a
crouch for stealth (0.33 USD). Dexterity and nerve then got new motifs, picked by the author from four numbered
proposals each: a cat knocks the vase off the mantelpiece (the cause of the fall is in the
picture), and tea poured under a levelled revolver, the gunman standing face to face across
the table (the seance read as a ghost story and repeated the cool-head perk). A scene needs
its cause inside the frame; a threat the figure cannot see reads as an ambush, not as nerve.

**Item scenes moved to Nano Banana (2026-12-28).** The fourteen `scene-item-*` scenes were
repainted from their recorded subjects with "Close medium shot, the figure and the item fill
most of the picture" in front; the file names stayed. References: the item's cut-out first (it
fixes what the item looks like), one warm canon scene as `--ref` and another as `--mood-ref`
(interior or exterior group by where the scene plays). Eleven passed at the first call. Three
subjects were rewritten: the bandage is wound seen over the shoulder (the knot pulled with the
teeth put the face in full view), the sword cane's blade is drawn a hand's width (a seam of
steel did not show), the revolver is a close shot at hip height (a full figure came back with
the hand on top of the frame). Nano Banana is weak at a hand around a pistol grip; the smaller
the gun in the frame, the worse. After the author's review, in two rounds, four got new pictures:
the lantern lights an opened stone coffin in a crypt (the first take cut the man off at the
waist behind a kerb; a place where the lantern is the only light says why he carries it), the
cartridges are a detail of two hands loading the revolver's cylinder from the open box (the box
tied with twine beside a coat was a way round OpenAI's filter, which Nano Banana does not
need), a veiled lady draws the derringer from her handbag, and the planchette has drawn a
pentagram in a double circle instead of loops (the author's pick of five proposals). A mechanism
has to be spelled out: the revolver loads correctly only when the subject says it is broken open
like a shotgun and the cartridge goes bullet-first into the rear face of the cylinder. Sizes too: "large in the picture" gave a
cylinder twice life size against the hands, sizes given in fingers came back right. A small
fix inside a good picture works as an edit: the picture itself as the only `--ref` and "repaint
exactly as it is, change only ..." (here: primers on the heads in the box, bullets on the loose
cartridges) kept everything else in place. Counted things
have to add up (six missing from the box: four loaded, one in the fingers, one on the table).
Cost 2.46 USD with all retakes and proposals. The `item-cartridges` cut-out was redrawn by OpenAI
the same day with two rows of six: the item is a box of twelve and the old cut-out showed six. The four remains closeups
(`images/enemies/remains-*.webp`) stay with OpenAI for now: clues sit on them by coordinates in
`enemies.yaml` and they show the enemy figures, so they move together with those.

**Campaign pictures moved to Nano Banana (2026-12-29).** The three locations, six clue closeups
and the act map of `river-stair/new-file` were repainted from the OpenAI pictures themselves:
the picture as the first `--ref`, two warm canon scenes after it (none for the map),
`style-block-nb.md`, `light-block-nb.md`, and a subject that says "repaint the first attached
image exactly as it is", lists what the picture holds and names the one or two changes. All ten
held their composition at the first call, so the clue positions and map nodes of the YAML stay.
Changes asked for: the fog in the two interior windows is warm brown, the sign on the lowest
step of the location is the ring between an upper and a lower arc of its closeup (it was a
wheel with a cross; "two curved strokes" came back left and right of the ring, an edit pass
with "one arching over the top, one curving under the bottom" turned them). A repaint keeps the colour of its source more than the words: the exterior
location and the map came back brown, the three exterior closeups kept their grey-green fog
and were warmed in Pillow; the grille came back lighter and was darkened to its source. On the
map the river went as brown as the city and was cooled back to a dark grey-green in Pillow. The
pawnbroker's portrait stays with OpenAI (portraits move later, with the cut-out kinds). 2K, 3:2, about 8 cents
a picture, 0.86 USD in all. The pairs of location and
closeup were then checked against the engine's rule "A closeup and its overview agree" and three
pictures corrected (0.21 USD): the token's closeup is now the reading-room table itself, cut out
and repainted close; the index closeup got the room's framed moth and lost a ladder; on the river
stair the watcher wears the hooded cloak of his closeup, the docker stands under the lamp and the
tide is out.

**Items, fallen figures and remains moved to Nano Banana (2026-12-30).** The sixteen item
cut-outs, the two fallen figures and the four remains views were repainted from the OpenAI
pictures themselves; file names, sizes and the clue positions of `enemies.yaml` stayed. Nano
Banana returns no alpha, so a cut-out is painted on a flat green ground and keyed: the shipped
PNG is enlarged to 1024 px and laid on pure `#00FF00`, sent as the only `--ref` with
`style-block-nb.md` (no light block, no canon scenes), and the subject says "repaint the first
attached image: one single object on a flat pure green background, keep the object exactly as
it is ... the background stays one perfectly flat, uniform pure green, no ground, no cast
shadow, no green light on the object", followed by one or two sentences that name the object.
The green is then turned into alpha (green excess over the larger of red and blue, edge pixels
unmixed from the green, green capped at that larger channel), the picture resized and the alpha
threshold applied as before. All eighteen cut-outs held their silhouette at the first call and
none carried green spill; the objects here hold no green of their own. The repaint stays close
to its source, so the 2026-12-25 finding that Nano Banana's cut-outs are "sharper and more
rendered than painted" applies to pictures drawn from words, not to repaints. The remains views
went the way of the campaign pictures (the picture first, two warm canon scenes, style and
light block, 3:2 at 2K). Two were corrected with edit passes: the badge's back lost its two
rows of engraved scratches, which the clue's text names (asked for bolder, they came back
black as ink; the shipped picture is a blend of a faint and a bold pass), and the lodge member
lay on a carpet although his only fight is on the river stair, so the ground under him is now
wet cobbles (engine 03, a closeup and its overview agree). Cost 1.65 USD: 5 to 6 cents a
cut-out, 8 to 9 a remains view. The standing enemy figures and the portraits are still
OpenAI's.

**Remains lie on the river stair's flagstones (2026-12-30).** The two remains views and the hand detail showed small cobbles; both fights are on the river stair, whose pavement is large wet flagstones. An edit pass changed only the ground, with a crop of the location's pavement as the second reference (engine 03, the ground under a closeup is the room's). The crop taken straight from the location came back with its coarse texture copied; the cleaner first result served as the ground reference for the other two. 0.36 USD.

### Produced (2027-01-01): the lodge member's mask

The band of black net over the lodge member's eyes read as a blindfold or a bandage, not as
something worn on purpose. He now wears a **black domino mask**: a stiff matte half-mask from
the brow to the cheekbones with two almond eye holes, his eyes seen through them (closed where
he lies). It is the same mask in all six pictures he is in: the standing figure, the fallen
figure, the remains closeup, the watcher's clue closeup and the two river stair paintings he
stands in. Each was an edit pass on the picture itself (for the two location paintings on the
enlarged crop round his head), and only the face region of the result was blended back through
a feathered mask, so every other pixel is the picture as it was. The texts say "a black
half-mask" where they said "a net over the eyes". The canon style reference
`canon/style/enemy.png` still shows the net: a new lodge member is drawn with the mask named in
the subject. Cost: 0.35 USD.
