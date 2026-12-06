# 00 Overview

## Decide

- Vision in one sentence: what the player should feel after ten minutes.
- Mood in three adjectives. Each later chapter must be defensible against these three words.
- Genre lineage: which genre conventions the look may borrow (e.g. "Lovecraftian dread",
  "post-apocalyptic salvage"). Conventions yes, specific works no (see Legal).
- References: 3–6 images or works that point in the right direction, each with *what exactly*
  to take from it (palette? line? framing?). Store copies in `canon/references/`.
- Anti-references: 2–4 things the game must not look like, with the reason.
- Audience and platform: web, desktop browser first? Mobile? Minimum viewport.
- Scope of imagery: which asset types exist in v1 (link to 03), roughly how many.

## Legal

- No characters, creatures, places, names, logos or signature designs from protected
  universes. Genre atmosphere is fine; a recognisable entity is not.
- No style defined as "like <living artist>". Describe the style in your own terms.
- Record the licence terms of the image tool used (see 10-production).
- No text in images (localisation); labels live in the UI.

## Prose

### Vision

After ten minutes the player should feel they are reading a 1920s case file aloud in a cold
room: a small New England town in fog, a professor who is not coming home, and an interface
that is as calm and precise as a good narrator, so that when something is *wrong* in a picture
or a sentence, the player notices it before the game tells them. Fear comes from attention,
not from jump scares; the UI never shouts, the images never explain.

### Mood words

**damp** · **hushed** · **wrong**

- *damp*: everything has been rained on or stood too close to the sea; wet slate, swollen
  wood, wool that never dries, brine in a study a hundred miles from the coast. Cold light,
  low contrast, grain like a photograph developed in a bathroom.
- *hushed*: the town speaks quietly and so does the interface; lamp light is the only warmth
  and it is small; silence is a material. Nothing in the UI flashes, nothing in the images
  poses.
- *wrong*: one thing in every picture does not belong, and it is never spelled out: a tide
  mark on a cellar wall, a shadow with the wrong number of joints, a green that the palette
  otherwise forbids. The player's eye finds it; the game does not point.

### Genre lineage

- **1920s New England investigative horror** as a genre: the conventions are borrowed in full
  (a scholar who read too much, a fishing town that keeps its own counsel, a secret order, a
  sea that gives things back, sanity as a resource that erodes). Lovecraft's own texts are in
  the public domain; every creature, place and sign in this game is nonetheless described in
  our own words and drawn from that description, never from any illustration, film, board
  game or video game that interpreted them (see Legal).
- **Case-file and newspaper material culture of the period**: typewritten reports, library
  slips, rubber stamps, cheap halftone photographs, wool and brass. The UI borrows the
  *conventions* of printed matter (stamps as icons, a ledger as the log), not any specific
  publication or product.
- **Pen-and-paper investigation games** as a convention: a party panel with two bars, a clue
  that can be glimpsed before it is found, odds shown as words. The look serves the engine's
  gamebook structure and does not imitate any published game's layout or art.

### References (what to take from each)

Descriptions only; no copies are stored. If a public-domain copy is ever used as `--ref`, add
it to `canon/references/` with the source noted.

1. **Early twentieth-century charcoal and conté drawings of harbours and industrial towns**
   (public-domain museum collections): the *medium*: soft smudged tone, grain of the paper,
   a few hard dark accents, forms dissolving into fog. Not any specific composition.
2. **Glass-plate photographs of New England fishing towns around 1900–1930** (public domain,
   library and historical-society collections): material truth: clapboard, shingle, brick,
   wet cobbles, dories, salt barrels, the cut of coats and hats, lamp posts. Also the value
   range: pale skies, dark water, almost no pure white.
3. **Tinted and toned photographic prints** (cyanotype, sepia, selenium): the *colour model*:
   one near-monochrome tone family over the whole image, with colour as a tint rather than
   as paint. This is where the cold slate-and-sepia palette comes from.
4. **Night photographs of a kerosene or gas lamp in fog**: the *light model*: a small warm
   source with a soft halo, falling off fast into blue-grey; everything far from the lamp is
   a silhouette.
5. **A 1920s university archive**: the UI reference: card catalogues, accession stamps,
   ruled ledgers, typewritten labels, brass fittings. Structure and texture, not any specific
   institution's design.

### Anti-references

1. **Glossy digital horror concept art**: wet-look rendering, lens flares, tentacles filling
   the frame, saturated purple and green glow. Fights *hushed*; it explains the horror instead
   of letting the player find it.
2. **Pulp-magazine cover colour**: bright primaries, screaming figures, dramatic poses. The
   lineage is real but the register is wrong for a calm narrator; it also drifts towards
   recognisable cover designs.
3. **Grimdark brown mush**: uniform desaturation kills the one warm lamp and the one wrong
   green, and the semantic colours (damage, sanity loss, clue states) stop reading. Fights
   *damp*, which is cold, not brown.
4. **Any existing Lovecraft-derived product**: board-game miniatures and cards, video-game
   creature designs, film creatures, the familiar sigils and monster silhouettes. Legal and
   identity reasons: the Hound of the Order is *our* animal, described in `enemies.yaml` as
   "something between a dog and what should not be", and it looks like nothing published.
5. **Pixel art, retro CRT, comic-book halftone dots as a style**: excluded; the game is
   static 2D illustration and the halftone is a texture reference at most, never a filter.

### Audience and platform

Adults who like investigation over combat, Czech first, English second (all text is UI text).
Web, desktop browser first; the engine fixes the minimum viewport and the breakpoints
(`06-ux-layout.md`); this skin follows them. Mouse and keyboard first, touch later. One dark
theme; a light "daylight case file" theme is deferred (see 02).

### Scope of imagery (v1)

Per `03-asset-types.md`: portraits for three archetypes and about ten NPCs across the campaign
(librarian, witness, sergeant, fishermen, the night porter, Professor Wright, Obadiah Crane's
painted portrait as an in-world object); items (eleven in `items.yaml`, growing with the
campaign); locations (about twenty across the three scenarios: house rooms, town places,
harbor, warehouse, university quad, archive rooms); enemies (cultist, armed cultist, hound,
plus scenario opponents such as the ledger keeper and the kerosene crew); icon sheets for six
attributes, twelve skills, five conditions plus overload, and clue markers. Roughly 70–100
images for *The Missing Scholar*.

### Legal decisions

- No entity, sign, creature, place name, logo or signature design from any protected
  Lovecraft-derived work (games, films, board games, comics). Lovecraft's own public-domain
  texts may inspire *conventions*; every creature and sign in this game is described in our
  own words in the content YAML and generated from that description only.
- No prompt names a living or dead artist, photographer or studio. The style is described in
  `style-block.md` in our own terms.
- Image tool: OpenAI Images API (`gpt-image-2.5-sunburst`); output usable in the game under
  OpenAI's usage terms at the time of generation; model and date live in every `.gen.json`.
  Production rules are the engine's (`../../10-production.md`).
- No text, letters, numbers, sigils that read as script, logos or watermarks in images; the
  "symbol on the wall" clue is drawn as abstract chalk geometry, never as letters. Every
  label is UI text (Czech and English).
- The narrator is a human voice described in our own words in chapter 11; no imitation of a
  real actor or of another game's narrator (see the proposal in the README about the
  reference line in `universe.yaml`).

## Machine block

See `tokens.yaml` → `overview` (mood words, platform, min viewport). References are listed in
`canon/README.md`.
