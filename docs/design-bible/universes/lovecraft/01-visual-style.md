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

Written from the five winners of calibration rounds 1 and 2 (2026-12-06), all in
`canon/style/`. Round 1 (ten images, two per subject) confirmed the hypothesis for the
portrait, the location and the icon sheet and rejected the lantern and the hound, which came
out as glossy 3D renders. One variable was changed, a sentence making transparent-background
subjects "charcoal studies on paper, cut out", and round 2 (four images) produced the item and
enemy winners. Fourteen images in total; the style block below the chapters is the calibrated
text.

### Stylization level

**5 of 10.** Proportions are realistic, faces are simplified but specific (a tired set of the
mouth, a particular hat, no pores and no photoreal skin), detail density is medium: a wool
coat shows its weave as tone, a clapboard wall shows its boards, a lantern shows its wire
guard, but nothing is counted. Forms are simplified towards what charcoal can state in a
smudge and one ink accent; nothing is abstracted into shapes except the icons (04).
Example: [portrait](canon/style/portrait.png).

### Rendering technique

A **tinted charcoal and ink drawing on grainy paper with a thin cold grey-blue wash**, like a
toned photographic print. Soft smudged charcoal tone builds the forms; a few crisp dark ink
accents sit on the edges the lamp touches (a hat brim, the rim of a lantern, the skull of the
hound); the shadow side has lost edges and dissolves into the paper. Visible paper grain
everywhere, matte, no clean vector line, no airbrush, no digital gloss, no photoreal
rendering. The whole image lives in one tone family (cold grey with a sepia undertone); colour
is a tint, not paint. Objects and creatures on transparent backgrounds are drawn in exactly
this medium as studies cut out of the paper; round 1 showed that without saying so the model
renders them as glossy objects. Icons are the one declared exception (stamp marks, 04).
Example: [item](canon/style/item.png) for dull brass and sooted glass in charcoal.

### Light and atmosphere

Low-key. One **small warm kerosene-lamp key light from the lower left**, soft halo, fast
fall-off; a **cold fog fill from above**; the rest is blue-grey silhouette. Default time is
night or fog dusk; daylight exists (the house, the harbour at dawn) but is grey, shuttered and
without shadows. Contrast is low, almost no pure white, no pure black. Fog is the main depth
cue in locations and is allowed to swallow the far plane completely. Nothing glows: the lamp
flame is the only emitter, it lights the inside of its own glass and little else. The *wrong*
colour, tide green, never glows either; it is a wet sheen or a stain, one per image.
Example: [location](canon/style/location.png).

### Materials library

- **Brass and iron**: dull, tarnished, one small dry highlight per plane, salt crust where it
  meets the ground; never polished, never specular. Example: the lantern fount and guard.
- **Wood**: swollen, grey-weathered clapboard and dark wet planks; grain as tone, not as
  line. Example: the house.
- **Wool and cloth**: heavy, damp at the shoulders, weave shown as grain; charcoal, grey,
  undyed; colour only in a small knitted scarf. Example: the coat in the portrait.
- **Paper**: brine-stained, soft-edged, the lightest value in any image. Example: the
  notebook in the breast pocket; the icons are "paper" by definition.
- **Slate, stone and cobbles**: wet, reflecting the sky as a pale smear, dark in the joints.
  Example: the gravel path and the fence posts.
- **Glass**: sooted, with one soft reflection; what is behind it is dimmer than the glass.
  Example: the lantern globe.
- **Water and fog**: the same grey as the sky, a tone lighter than the land. Example: the
  harbour below the house.
- **Flesh**: pale, cool in the shadows, warmer only where the lamp reaches; weathered.
  Example: the face in the portrait.
- **Skin of the wrong**: dark, slick as wet rubber but drawn matte, with the tide-green sheen
  along one line. Example: the hound's spine.
- **Fire, bone, blood, magic**: not calibrated. Fire is the lamp flame only (small, warm,
  contained); bone is paper-coloured; blood is `dried blood` and dry, never wet red; there is
  no magic, only the chant and the tide, which have no visual effect except what they leave
  behind (salt, damp, a chalk sign). Add a crop to `canon/materials/` when first needed.

### Characters

Realistic head-to-body ratio (about 1:7.5). Faces readable at 96 px: calm, tired, specific;
age and weather show. Eyes small, dark, without shine; the gaze is level or slightly past the
viewer, never a stare. Silhouette rule: one dominant period shape per character (a cloche or
a homburg, a turned-up collar, a scarf, a doctor's bag) so the party cards read at 48 px.
Equipment is period and worn, not displayed: a revolver is a weight in a coat pocket, a
lantern hangs from a hand out of frame, a notebook shows at the pocket's edge. Diversity: the
party is whoever the player creates, so ages, builds, genders and skin tones vary; the cold
tint and the lamp keep them in the same room. NPCs follow the same rules; the sergeant, the
librarian and the fishermen are told apart by hat, collar and the state of their coat.
Example: [portrait](canon/style/portrait.png).

### Creatures and enemies

Human enemies (cultists, the guard, the kerosene crew, the ledger keeper) are drawn exactly
like characters, full body, and are told from the party only by posture and by what they
hold; a hood is a coat collar pulled up, not a robe. The non-human (the hound, and whatever
the sea gives back later) shares the medium, the light and the cold tint, so it sits in the
same combat scene, and differs by **anatomy that is almost right**: one joint too many, a
skull too long, no eyes, a stance a dog would not hold. Threat is signalled by silhouette and
stillness, not by teeth, drool, glow or size; mouths are closed by default. The tide-green
sheen is the only colour and marks what belongs to the Order. Readability at card size
(128 px): the body is a mid-grey silhouette on the slate panel with the skull and forelegs as
the darkest accents; nothing important is thinner than a leg.
Example: [enemy](canon/style/enemy.png).

### Environments

Camera at eye level or slightly elevated, horizon at about one third. Depth by fog: a dark
wet foreground (fence, cobbles, puddles), a mid-ground with the one building or object that
names the place, and a far plane dissolving into the sky's grey. Little clutter; period
detail (shutters, an iron fence, a lamp post, rigging) is placed on purpose and reads at
480 px. Every location carries **one wrong detail** that the prompt names and the image
does not explain: the tide line on the house, a lit window where nobody lives, salt on dry
stones. Location types of the campaign and their one dominant element: house room (a lamp
and a door), cellar (candles and a salt circle), town street (a lamp post in fog), library and
archive (shelves vanishing into dark), office (a desk lamp), harbour (pilings and masts in
fog), warehouse (sacks to the roof), university quad at night (two of four lamps lit). 3:2
panels; no characters unless the scene says so.
Example: [location](canon/style/location.png).

### Family resemblance test

**Two Kingsport images next to one from another game are recognised by: grainy tinted
charcoal with lost edges and no clean line, one cold grey-sepia tone family with at most one
small warm lamp and one small tide-green accent, low contrast fog light from a lamp at the
lower left, and 1920s New England material culture drawn quietly, with one thing in the
picture that is wrong.** Icons pass the same test as flat old-paper stamps with a lamp-brass
detail on the same slate. This sentence is the acceptance check for every image of this
universe.

## Machine block

`style-block.md` carries the prompt text derived from this chapter. `tokens.yaml` →
`visual_style` holds the scalar values (stylization level, line, shading, texture, tint, light
direction, the one-accent rule).
