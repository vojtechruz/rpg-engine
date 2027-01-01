# 01 Visual style

Written **after** calibration (`framework/process/calibration.md`): describe the samples you
picked, do not invent a style on paper.

## Decide

- **Stylization level** on a 1–10 scale (1 photoreal, 10 abstract/graphic), with one sentence
  on what that means here (proportions, detail density, simplification of forms).
- **Rendering technique**: medium feel (painterly, ink and wash, flat vector, cel shaded…),
  line (none / thin / variable weight, colour of line), shading model (flat, two-tone, soft,
  textured), edge treatment (hard, soft, lost edges), surface texture (none, canvas, grain).
- **Light**: default key light direction, typical time of day, contrast range, use of fog and
  atmosphere, how magic or special effects glow.
- **Materials library**: how each recurring material reads (metal, wood, cloth, leather,
  stone, water, ice, fire, flesh, bone, glass, magic). One sentence and, once calibrated, one
  canon crop each.
- **Characters**: head-to-body ratio, face treatment (realistic / simplified / hidden), eyes,
  silhouette rules, how equipment shows on the body, age and body diversity.
- **Creatures and enemies**: how much they share with characters, readability at icon size,
  threat signalling (silhouette, colour, size).
- **Environments**: camera default (eye level, slightly elevated, isometric…), depth cues,
  how much clutter, how a location reads as a *type* (dungeon, deck, town) at a glance.
- **Family resemblance test**: given two images from this game next to one from another game,
  what makes these two obviously the same game? Write the answer down; it becomes the
  acceptance check.

## Prose

Written from the winners in `canon/style/` and `canon/ui/`. The medium was fixed before the
period: the period exploration (15 images, 2026-12-06, scratchpad only) painted five candidate
periods in one neutral oil block, the author chose 1888 from the pictures, and the street and
the investigator's portrait of that period became the first two winners. Calibration round 1
(six images, 2026-12-06: a second portrait, an item, an enemy, an icon sheet, an interior and
a UI mock) confirmed the medium on every type; round 2 (two images, 2026-12-07) changed one
variable each for the item (a "painted, not rendered" sentence) and the icon sheet (plainer
construction). The author picked the round-2 lantern and the **round-1** icon sheet, the
engraved one, so the icon rule was relaxed rather than tightened. Twenty-three images in
total; the style block below the chapters is the calibrated text.

### Stylization level

**4 of 10.** Proportions are realistic, faces are specific and painted (a particular set of
the mouth, the weather in the skin), detail density is medium-high: a porter's frock coat
shows its brass buttons and the wear on the collar, a reading room shows every shelf but not
every spine, a lantern shows its hinge and vent holes. Forms are simplified only as far as
oil glazes simplify them: soft edges on the shadow side, a few decisive highlights on the lit
side. Nothing is abstracted into shapes except the icons (04).
Example: [portrait](canon/style/portrait.png).

### Rendering technique

A **dark oil painting with layered glazes on canvas, in the manner of a nineteenth-century
nocturne.** Deep transparent umber and lamp-black shadows built from thin luminous glazes over
a warm brown ground, so that even the darkest passages glow faintly brown rather than black;
soft blended edges; a few small impasto highlights where light catches wet stone, glass and
brass; the depth of old varnish; a fine canvas weave visible in the dark passages. No drawn
line anywhere, no charcoal, no paper grain, no ink, no airbrush, no digital gloss, no lens
effects. Objects and creatures on transparent backgrounds are painted in exactly this medium
as studies cut out of the canvas; the round-1 lantern showed that glass and polished metal
drift towards a render unless the prompt names the brushstrokes ("painted, not rendered:
visible loose strokes, matte surface, the lens as a few broad strokes with one thick
highlight"), which is now the item sentence of the style block. Icons are the one declared
exception (letterpress ornaments, 04).
Example: [item](canon/style/item.png) for japanned tin, worn brass and painted glass.

### Light and atmosphere

Low-key. **One or two warm gas or oil lamps inside the picture** are the only light: a street
lamp, a cab lamp, a gas bracket with a frosted globe, a candle. Each throws a soft round halo
in the fog and a pool of yellow on whatever is wet or polished beneath it; everything beyond
its reach falls fast into umber and lamp black. **Cool green-grey fog** is the fill and the
only large cold area in any image. Default time is dusk or night in fog; daylight exists (a
pale foggy sky over soot-black brick) but is grey and without shadows. Contrast is high in
the sense of chiaroscuro (a lit face against near-black) but there is almost no pure white
and no pure black. Portraits take the lamp from the lower left. Nothing glows except the
flames themselves; the occult has no light of its own, only its one colour, **ether violet**,
which appears as a small matte object (an enamel disc, a ribbon, a gas mantle's cold edge),
never as a glow.
Example: [location](canon/style/location.png).

### Materials library

- **Brass**: dark and dull where nobody touches it, rubbed to gold where hands go (a lamp
  handle, a door plate, buttons); one small dry highlight per plane. Example: the lantern's
  bail and the porter's buttons.
- **Japanned tin and cast iron**: matte black with the brown ground showing through at the
  worn edges; railings and lamp posts are black silhouettes with one wet highlight. Example:
  the lantern body; the gate railings in the street.
- **Stone and brick**: soot-black stock brick, Portland stone gone grey, Norman rubble in
  the undercroft; wet cobbles are the brightest surface in a street, a broken mirror of the
  lamps. Example: the street; the arch in the reading room.
- **Wood**: dark oak almost black, grain as tone, polished only on table edges and chair
  arms; green baize on the reading table is the one cool interior colour. Example: the
  reading room.
- **Wool and cloth**: heavy black wool, a frock coat, a cassock-like robe; weave as tone,
  edges lost into the background; white only at the collar and the gloves. Example: the
  lodge member's robe and kid gloves.
- **Jet, lace and net**: matte black on black, told by texture and one highlight; a net veil
  is painted as a darkening of the face behind it. Example: the investigator's hat and
  buttons. The lodge member wore such a veil until 2027-01-01; across the eyes it read as a
  blindfold, so he now wears a black domino mask with eye holes (below).
- **Glass**: old, slightly green, with one soft reflection and the flame behind it dimmer
  than its glow; a frosted gas globe is a soft yellow disc. Example: the lantern's lens; the
  gas bracket in the reading room.
- **Fog and water**: green-grey, a tone lighter than the buildings, swallowing the far plane;
  the river (not yet painted) will be the fog's colour with the lamps broken in it.
- **Flesh**: warm where the lamp reaches, umber in the shadow, never pink; weathered and
  specific. Example: both portraits.
- **The occult**: ether violet `#8C7FB0`, matte, small, one object per image; no sheen, no
  glow. Example: the lodge member's enamel disc.
- **Fire, bone, blood, the thing under the city**: not calibrated. Fire is the lamp flame
  only (small, warm, contained in glass); bone is bone white and matte; blood is oxblood and
  dry, never wet red; the non-human has no canon image yet (see Creatures). Add a crop to
  `canon/materials/` when first needed.

### Characters

Realistic head-to-body ratio (about 1:7.5). Faces readable at 96 px: painted, specific,
calm; age and weather show. Eyes dark and small, without shine; the gaze is level or slightly
past the viewer, never a stare, lips closed. Silhouette rule: one dominant period shape per
character (a small felt hat with a veil, a bowler, a tall collar with a stock, a frock coat's
brass buttons, a doctor's bag, a camera case) so the party cards read at 48 px. Equipment is
period and worn, not displayed: the revolver is a weight in a coat pocket, the lantern hangs
from a hand out of frame, the notebook shows at the pocket's edge. Diversity: the party is
whoever the player creates, so ages, builds, genders and skin tones vary; the umber ground,
the lamp from the lower left and the flat soot-brown background keep them in one corridor.
NPCs follow the same rules; the porter, the medium, the inspector and the lodge secretary are
told apart by hat, collar and the state of their coat.
Example: [portrait](canon/style/portrait.png), [second portrait](canon/style/portrait-porter.png).

### Creatures and enemies

Human enemies (lodge members, a hired bruiser, a lodge's porter, a footman who knows too
much) are painted exactly like characters, full body, and are told from the party by posture
and by what they wear and hold: a robe over evening dress, a hood, a half-mask, a cane held as a
weapon would not be. Threat is signalled by stillness and by the one violet object; nothing
glows, no mouth is open, no weapon is raised. The non-human (what is under the city, a
revenant, whatever a case brings back from abroad) is not yet calibrated; when it is, it
shares the medium, the lamp and the umber, and differs by **age and scale**: something built
or buried that should not move, anatomy that is almost right, never gore or teeth. Readability
at card size (128 px): a black wool silhouette on the soot-brown panel with the face, gloves
and the violet disc as the only light values; nothing important is thinner than a cane.
Example: [enemy](canon/style/enemy.png).

### Environments

Camera at eye level or slightly elevated, horizon at about one third. Depth by lamps and fog:
a wet foreground (cobbles, flagstones, a baize table), a mid-ground with the one building,
room or object that names the place, and a far plane dissolving into fog or into the umber
dark of a ceiling. Every location prompt says **where the lamp is** and **what is old beneath
or behind the scene**: the Norman arch behind the reading-room shelves, the Roman course in a
cellar wall, the medieval river stair under a Victorian embankment. Period detail (telegraph
wires, a pillar box, an omnibus, a Gothic Revival gate, a gas bracket, a plate camera) is
placed on purpose and reads at 480 px; detail density is allowed to be high indoors (a
department is a crowded place) but each object is period and specific, never clutter for
texture. Location types of the first campaign and their one dominant element: street (a lamp
post in fog), reading room (one gas bracket over green baize), undercroft or cellar (a candle
and the old arch), drawing room (a shaded oil lamp and heavy curtains), lodge (a lit door in a
dark hall), river stair (a lamp on the embankment above, steps into fog), mortuary (a gas
flare over a slab), Underground platform (gas lamps in steam), churchyard (a lantern among
black stones), docks (cab lamps and rigging), railway (a carriage lamp and smoke), country
house (one lit window). 3:2 panels; no characters unless the scene says so.
Example: [location](canon/style/location.png), [interior](canon/style/location-interior.png).

### Family resemblance test

**Two Under the Gaslight images next to one from another game are recognised by: a dark oil
painting with transparent umber shadows glowing over a brown ground and no drawn line, one
warm umber family with the green-grey fog as the only cold area, one or two small gas flames
as the only light with their halos and their reflections in wet stone, 1880s London material
culture painted quietly (brass rubbed by hands, soot-black brick, black wool, net veils), and
at most one small matte ether-violet object where the occult is present.** Icons pass the same
test as flat bone-white letterpress ornaments with at most a flame of gaslight yellow on the
same soot brown. This sentence is the acceptance check for every image of this universe. A
picture that could be mistaken for the sister universe's tinted charcoal fails it.

## Machine block

`style-block.md` carries the prompt text derived from this chapter. `tokens.yaml` →
`visual_style` holds the scalar values (stylization level, line, shading, texture, tint, light,
the one-accent rule).
