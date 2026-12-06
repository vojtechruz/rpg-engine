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

This chapter is the engine half of the overview. Vision, mood words, genre lineage, references
and anti-references belong to each universe: [lovecraft](universes/lovecraft/00-overview.md),
[drift](universes/drift/00-overview.md).

### What the engine promises every universe

After ten minutes in any universe the player should feel they are reading a gamebook run by a
fair game master: every possible action is a button with its cost and its odds written on it,
every check is explained in the log, nothing is hidden behind a hidden roll, and the world
changes with the universe while the hands never have to relearn the controls. The engine look
is therefore **quiet**: structure, type and semantic colour are stable, and the universe owns
everything that carries atmosphere (images, palette, type faces, frames, sound).

### Audience and platform

- Web, desktop browser first (Chromium, Firefox, Safari current versions). Deployed as a static
  site; everything runs in the browser, saves live in `localStorage` with export and import.
- Minimum viewport 1024 x 640; the reference frame is 1280 x 800 (the wireframes in
  `docs/wireframes/` are drawn at that size). Below 1024 px the page scrolls horizontally;
  tablet and phone layouts are deferred (06).
- Mouse and keyboard first; touch targets already respect 44 px so a tablet works without a
  dedicated layout; touch gestures deferred (08).
- Two interface languages (Czech, English) and localizable content; images therefore carry no
  text, and every label is UI text.

### Scope of imagery

Asset types in v1 (03): portraits (party members, archetypes, NPCs in dialogue), items,
locations (the hub image with clue hotspots), maps (node overlay background), enemies, and icon
sheets for attributes, skills and conditions. Rough counts for the two shipped universes:
lovecraft about 8 portraits, 12 items, 18 locations, 3 maps, 4 enemies; drift about 4
portraits, 10 items, 6 locations, 1 map, 2 enemies. UI chrome is CSS, not imagery.

### Legal (engine-wide)

- No characters, creatures, places, names, logos or signature designs from protected
  universes, in any universe bible. Genre conventions are allowed; a recognisable entity is not.
  Public-domain source texts do not license later designs of their creatures made by others.
- No style defined as "like <artist>". Each universe describes its style in its own terms.
- Image tool and licence: OpenAI Images API through `framework/tools/generate.py`; the
  account's usage terms apply to generated output, recorded per image in `.gen.json` (10).
- No text, letters, numbers or runes in images; labels live in the UI.
- Voice: narrator voices are synthetic (ElevenLabs, Google, Azure or Piper per the universe
  `narrator.tts` block); no cloning of a real person without written consent.
