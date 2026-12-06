# 00 Overview

## Decide

- Vision in one sentence: what the player should feel after ten minutes.
- Mood in three adjectives. Each later chapter must be defensible against these three words.
- Genre lineage: which genre conventions the look may borrow. Conventions yes, specific works no
  (see Legal).
- References: 3–6 images or works that point in the right direction, each with *what exactly*
  to take from it. Store copies in `canon/references/`.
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

Universe layer: audience, platform and the asset-type set are the engine's
([engine 00](../../00-overview.md), [engine 03](../../03-asset-types.md)); this chapter decides
what *Under the Gaslight* looks and feels like.

### Vision

After ten minutes the player should feel they have been admitted, on probation, to a small
and badly funded department of a Royal university in London around 1888 that investigates
what the rest of the university refuses to name: a city of gas lamps and fog whose cellars,
crypts and river stairs are centuries older than anything in the New World, where the
telegraph, the railway and the camera give the investigators real tools, and where every
case leads downward and backward in time until the tools stop helping. The horror is old,
patient and organised; the department is new, poor and curious.

### Mood words

**old** · **gaslit** · **veiled**

- *old*: Europe measured in centuries, not decades. A "hundred-year-old house" is young here;
  the cellar under it is Roman, the chapel beside it is Norman, the order that meets in it
  predates the Reformation. Materials are worn by generations: soot-black stone, brass rubbed
  to gold by hands, oak gone almost black. Depth of time is the universe's vertical axis:
  every location has something beneath it.
- *gaslit*: the look of the universe is the look of gaslight in fog: a warm yellow flame in a
  glass lantern, a soft halo, wet cobbles throwing it back, and everything beyond its reach
  dropping into umber and black. Light is the one warmth in the picture and it is always
  small and always public (lamp posts, shop windows, cab lamps); interiors are lit by a single
  gas bracket, oil lamp or candle. Electricity does not exist in the street.
- *veiled*: nothing is shown plainly. Fog, net veils, frosted glass, curtains, lodge doors,
  initials on a cab, a seance in a drawing room. Secret societies are a social fact; the
  occult is practised by respectable people behind respectable fronts. One cold violet-grey
  note, the colour of ether and gas mantles, is reserved for what is behind the veil; the
  palette otherwise forbids it.

### Genre lineage

- **Gaslight investigative horror** as a genre: the conventions are borrowed in full (a
  consulting investigator with a notebook, a hansom through fog, a mortuary and a reading
  room, a lodge with a hidden chamber, a medium who is half a fraud, a river that gives
  things back, sanity as a resource that erodes). No character, case, address or sign from
  any published gaslight detective or horror fiction, game or film appears; the department,
  its staff and its enemies are described in the content YAML in our own words.
- **Cosmic horror** as a tradition: what the department finds is not evil but indifferent,
  older than the city and not interested in being understood. The register is the cold
  dread of scale and age, never gore. Lovecraft's public-domain texts may inspire
  conventions; no entity, place name or sign from any protected derivative work is used
  (see Legal). The sister universe *Shadows over Kingsport* already owns the 1920s New
  England version of this lineage; this universe is its older, European, better-equipped
  cousin and must never look like it (see Anti-references).
- **Victorian material culture of the 1880s**: gas lamps and mantles, hansom cabs and
  omnibuses, the steam Underground, the telegraph form, the dry-plate camera and magnesium
  flash, the revolver, the planchette, the police bullseye lantern, chloral and laudanum,
  jet buttons and net veils. The UI borrows the *conventions* of the period's printed and
  engraved matter (letterpress ornaments as icons, a ledger as the log, brass plates as
  panel frames), not any specific publication, institution or product.
- **Academic painting of the period as a medium**: the dark oil painting with glazes is the
  period's own way of seeing itself, which is why it is the rendering technique (01). It is
  a technique described in our own terms, not an imitation of any painter.

### References (what to take from each)

Descriptions only; no copies are stored. If a public-domain copy is ever used as `--ref`, add
it to `canon/references/` with the source noted.

1. **Nineteenth-century nocturne oil paintings of gaslit streets and river fog** (public-domain
   museum collections, no named painter): the *medium and the light model*: deep transparent
   umber shadows, a warm ground glowing through thin glazes, lamp halos painted as soft discs
   of yellow in fog, wet pavement as broken reflections, almost no pure white. Not any
   specific composition.
2. **Photographs of London around 1880–1895** (public domain, library and archive
   collections): material truth: soot-black stock brick and Portland stone, cast-iron lamp
   posts and area railings, polychrome Gothic Revival university buildings, hansom cabs,
   omnibuses, telegraph poles, pillar boxes, the cut of Ulster coats, bowler hats, bustle
   gowns and net veils. Also the value range: pale foggy skies, dark streets, soot on
   everything.
3. **Victorian academic portraiture** (as a convention): bust and three-quarter portraits
   against a plain dark ground lit from one side, the sitter's character in the eyes and the
   collar, nothing posed. This is the portrait composition and the reason portraits look like
   paintings hung in the department's corridor.
4. **Period equipment and still-life photography of scientific instruments** (museum
   collections): the items: brass, mahogany, black japanning, leather, glass; functional,
   worn, specific. Items are painted in the same oil medium (03), never rendered.
5. **Victorian letterpress ornaments, printer's fleurons and engraved brass door plates**: the
   icon construction and the UI frame language: one closed silhouette, engraved inner cuts,
   hard edges, bone white on dark. The grammar, not any specific type foundry's catalogue.

### Anti-references

1. **Steampunk**: goggles, gears, brass pipes for their own sake, airships, clockwork limbs,
   sepia-and-copper everything. Fights *veiled* (it explains itself) and *old* (it is a
   fantasy of the future, not a weight of the past). Period technology appears only where it
   historically existed and only as the investigators' tools.
2. **Ripper gore and penny-dreadful sensation**: blood on the cobbles, knives, screaming
   figures, red skies. Fights *veiled*; the dread is in what is behind the door, not on the
   pavement.
3. **The sister universe's charcoal**: *Shadows over Kingsport* is a tinted charcoal drawing
   on grainy paper, cold grey-blue, lamp from the lower left, one tide-green accent. This
   universe is a dark oil painting, warm umber, gas halos, one violet-grey accent. If an
   image of this universe could be mistaken for the other, it fails the family resemblance
   test (01).
4. **Any existing gaslight, occult or cosmic-horror product**: no detective silhouette,
   deerstalker, lodge sigil, creature design, interface or logo from any film, series, game
   or book (this includes the computer games the author named as a *period feeling*
   pointer: they are a pointer to an era, never to a design). Legal and identity reasons.
5. **Glossy digital rendering and photorealism**: wet-look gloss, lens flare, bloom haze,
   ray-traced metal. The round-1 kit still life drifted there (03 and the style block push
   the oil medium harder for objects).

### Audience, platform, scope

Audience and platform are decided in the engine layer ([engine 00](../../00-overview.md)):
web, desktop browser first, minimum viewport per `docs/design-bible/tokens.yaml`. This skin is
one dark theme only (02); the city is lit by gas and the department by one lamp per room.

Scope of imagery for the first campaign (asset types per [03](03-asset-types.md)): portraits
for three to four archetypes and about ten NPCs (the head of department, a porter, a medium,
a Scotland Yard inspector, a lodge secretary, a cabman, a mortuary attendant); items (about
twelve: revolver, bullseye lantern, plate camera, magnesium flash, planchette, telegram,
notebook, chloral, sword-cane, lodge token, lock picks, railway timetable); locations (about
twenty across the first scenarios: the department's reading room and cellar, a Mayfair
drawing room, a lodge, a river stair, a mortuary, an Underground platform, a churchyard,
docks, a country house); enemies (lodge members, a hired bruiser, a thing from under the
city, a revenant); icon sheets for attributes, skills, conditions, resources and clue
markers. Roughly 60–90 images for the first campaign.

### Legal decisions

- No entity, sign, creature, place, character, lodge name, logo or signature design from any
  protected gaslight, occult, detective or cosmic-horror work (games, films, series, board
  games, comics). Lovecraft's own public-domain texts may inspire *conventions*; every
  creature and sign in this universe is described in its own words in the content YAML and
  generated from that description only.
- The university, its department, its staff and every lodge and society are fictional; no
  real institution's name, arms, motto or building is used or implied. Real London
  topography (the river, fog, the Underground, districts) is a setting, not a licence to
  depict a specific protected building or brand.
- No prompt names a living or dead artist, photographer or studio. The style is described
  in `style-block.md` in our own terms.
- Image tool: OpenAI Images API (`gpt-image-2.5-sunburst`); output usable in the game under
  OpenAI's usage terms at the time of generation; model and date live in every `.gen.json`.
  Production rules are the engine's (`../../10-production.md`).
- No text, letters, numbers, legible clock faces, legible photographs of faces inside images
  (a daguerrotype or photograph that appears as a prop is indistinct), sigils that read as
  script, logos or watermarks. Lodge signs are drawn as abstract engraved geometry. Every
  label is UI text (Czech and English).
- The narrator is a human voice described in our own words in chapter 11; no imitation of a
  real actor or of another game's narrator.

### Period decision (2026-12-06)

The period was chosen from pictures: five candidate periods (Regency c. 1815, early
Victorian c. 1848, high Victorian c. 1888, turn of the century c. 1897, Edwardian c. 1908)
were generated as the same street outside the department's gate, the same investigator's
portrait and her kit on a table, in one neutral oil medium so only the period differed
(15 images at medium quality, scratchpad only). The author chose **high Victorian gaslight,
about 1885–1895**: the richest investigative kit (dry-plate camera, flash, telegraph,
revolver, Underground, steamers for travel abroad) with gas as the only street light and no
electricity to pull the universe towards the 1920s of the sister universe. Consequences:

- light: gas in the street and in public rooms, oil and candles in private ones; electric
  light does not appear (an arc lamp on an embankment at most, as a distant novelty);
- tools: revolver and derringer, sword-cane, bullseye lantern, plate camera with dry plates
  and magnesium flash, telegram, railway and steamer timetables, planchette, chloral and
  laudanum, police whistle, notebook;
- travel: hansom and growler, omnibus, steam Underground, railway, steamer; a case may leave
  London by train and boat;
- the department: a reading room, a case index, a seance room, a cellar store, a porter;
  the professions of the party are listed with the archetypes (content stub).

## Machine block

See `tokens.yaml` → `overview` (mood words, platform, min viewport). References are listed in
`canon/README.md`.
