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
what *Silent Orbit* looks and feels like.

### Vision

After ten minutes the player should feel like a trained crew member reading instruments inside
a dead station: every risk is a number with a unit, the only voice is the station system
reporting status, the only sounds are their own suit and the machines that still run, and the
station is not hostile, only cold, dark and indifferent to whether the crew gets its power back
before the air runs out.

### Mood words

**cold** · **exact** · **quiet**

- *cold*: the station has been without heat for three weeks. Frost on bulkheads, condensation,
  breath in the helmet, a palette of blue-black, steel and frost white. Warmth exists only as
  small emergency lights and tool tips, and it is never comforting.
- *exact*: everything is engineered and measured. Clean machined edges, flat painted panels,
  hard shadows, numbers set in tabular figures, odds shown exactly. No brush texture, no fog of
  mystery, no ornament. A hazard stripe is a hazard stripe.
- *quiet*: nothing poses or shouts. Compositions are still and sparse; the drama is a lit
  welding tip in a dark hall, not an explosion. No motion blur, no lens flare, no sparks
  flying, no debris clouds. The threat reads from the readout, not from the picture.

### Genre lineage

- **Hard science-fiction survival.** Physics as the antagonist: vacuum, cold, mass, power and
  air budgets. Conventions borrowed: the vac-suit as armour and burden, the countdown of a
  consumable, the airlock as threshold, the tool as weapon, the black box as clue.
- **Derelict-station fiction.** A crewless habitat that still half-works: emergency lighting,
  frozen coolant, lockers with one hook empty, screens showing only a date, maintenance
  machines that kept their routine after the humans left. Conventions borrowed: emptiness as
  evidence, a trail to follow, automation turned indifferent. No specific ship, suit, creature
  or interface design from any film or game is copied; everything is described in its own
  terms below and in 01.
- **Space-agency and industrial technical illustration.** The *convention* of the cutaway,
  the instrument panel and the equipment manual: plain, informative, lit to show form. This is
  where the rendering technique comes from (01) and why the UI reads like an instrument (05).

### References (what to take from each)

Descriptions only; no copies are stored. Add public-domain copies to `canon/references/` with
the source noted when a reference is used in a prompt.

1. **Photographs of the interiors of real orbital stations and pressurised modules** (public
   space-agency archives): the material truth. White and pale-grey painted panels covered in
   fasteners, straps, cable runs and velcro patches; the clutter is functional and flat against
   the walls; hard light from fixtures; everything slightly worn. Take the materials and the
   density, not any insignia.
2. **Industrial-design renderings of tools and equipment** (product visualisation as a
   discipline, no named studio): the rendering technique. Smooth matte surfaces, hard planar
   edges, one crisp edge highlight per machined corner, controlled gradients, no texture noise.
3. **Night photographs of cold storage, ice caves and frozen industrial plants**: the light
   model. One cool key light, deep blue-black shadow, frost catching the light as fine
   sparkle, a single warm practical light (a lamp, a heater coil) that looks small and far.
4. **Safety placards and ISO-style pictograms**: the icon construction. Monoline or filled
   silhouettes, frontal, two colours, readable at a glance across a hall. Take the grammar,
   not any specific sign.
5. **Mid-twentieth-century space-programme concept paintings** (as a tradition, no named
   painter): the stillness and the scale. Large plain volumes, small human figures, a quiet
   sky, no drama in the brushwork.

### Anti-references

1. **Neon cyberpunk**: magenta and cyan haze, holograms everywhere, rain and reflections.
   Fights *cold* (too warm and wet) and *quiet* (too loud).
2. **Military "space marine" grime and horror gore**: oversized armour, spikes, blood
   splatter, screaming lights. Fights *exact* and *quiet*; there are no monsters here.
3. **Glossy chrome and lens-flare blockbuster rendering**: mirror surfaces, bloom, god rays,
   anamorphic flares. Fights *exact*: the light here is a work lamp, not a camera trick.
4. **Retro-futurist pastel or pixel looks**: wrong register; the game is static 2D
   illustration meant to read as an instrument panel.
5. **Any existing science-fiction film, series or game**: no recognisable ship silhouette, suit
   design, drone, robot, creature or interface layout. Legal and identity reasons.

### Audience, platform, scope

Audience and platform are decided in the engine layer ([engine 00](../../00-overview.md)):
web, desktop browser first, minimum viewport per `docs/design-bible/tokens.yaml`. This skin is
one dark theme only (02); the station is dark and the instruments are lit.

Scope of imagery for *Cold Start / Dead Signal* (asset types per [03](03-asset-types.md)):
three archetype portraits plus two or three per created party, about nine items, four
locations (airlock, docking ring, command deck, reactor section), two enemies, icon sheets for
six attributes, ten skills, four conditions plus overloaded and low air, three resources and
six item categories, map markers. Roughly 40–60 images for the first scenario; a later
scenario adds locations and items only.

### Legal decisions

- No name, ship, suit, drone, creature, logo or interface from any science-fiction film,
  series, book or game. The station *Kessler-4*, its crew and its machines are described only
  by the content YAML and by 01.
- No prompt names a living or dead artist, studio or space agency's branding. The style is
  described in the style block in its own terms.
- Image tool: OpenAI Images API (`gpt-image-2.5-sunburst`), licence and cost notes in the
  engine's [10](../../10-production.md); the record (`.gen.json`) stores model and date.
- No text, letters, numbers, logos or insignia in images: a station full of labels is drawn
  with blank label plates and plain hazard stripes; every readable label is UI text.

## Machine block

See `tokens.yaml` → `overview` (mood words, platform, min viewport). References are listed in
`canon/README.md`.
