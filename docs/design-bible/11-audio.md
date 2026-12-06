# 11 Audio

Music, ambience, sound effects and voice. Sound carries the game's identity as much as the
images do and is heard even when the player is not looking; it is decided with the same care.
Chapter 02 (semantic colours), 07 (feedback) and 09 (accessibility) each have an audio twin
here.

## Decide

- **Audio vision**: what sound is *for* in this game (mood, information, reward, presence);
  three mood words for the soundscape (may differ from the visual ones); when the game is
  silent on purpose.
- **Legal**: no existing compositions, motifs or covers; no "in the style of <composer, band,
  game>"; no imitation of a real person's voice without consent; licence of the generator or
  library allows shipping; attribution requirements recorded.
- **Music identity**: instrumentation (what plays, what never plays), tempo range, tonality
  and harmony language, texture (solo, small ensemble, layered), production (acoustic, electronic,
  lo-fi, orchestral), and a *family resemblance test* for tracks, as in 01 for images.
- **Music state map**: which game states have music (menu, exploration, tension, combat,
  boss, victory, defeat, safe place, cutscene); one cue per state or a set; how states hand
  over (hard cut, crossfade length, end-of-phrase, vertical layering); stingers for events.
- **Loops and repetition**: track length, loop seams, how long a loop may run before it
  fatigues, variation strategy (alternate takes, layers, silence gaps).
- **Ambience**: a bed per location type (same list as 01 environments); how ambience and
  music share the space.
- **Sound effects**: families (UI, environment, combat, items, magic, creatures); the material
  palette (what wood, metal, cloth, stone sound like here); realism vs stylisation; how many
  variants per repeated action to avoid machine-gun repetition.
- **UI sounds**: an audio twin for the feedback hierarchy of 07 (info, success, warning,
  error, destructive confirm) and for semantic meanings of 02 (positive, negative, rarity);
  which interactions make a sound at all (hover never, click, open, close, drag, drop);
  every sound has a visual counterpart, no meaning by sound alone.
- **Voice**: narrator yes/no and when; NPC voice (none, barks, full lines); source (recorded,
  text-to-speech, generated); voice identity per character, faction or species (register,
  pace, accent, timbre described in words, plus the voice ID or settings used); language and
  localisation; subtitles and speaker labels; how generated voices stay consistent across
  sessions (canon voice samples).
- **Mix**: loudness targets per channel, ducking (music under voice, SFX over music),
  channel volumes the player can set (master, music, effects, voice, ambience) and their
  defaults; mute state remembered.
- **Platform**: browsers block audio before the first user gesture: what the first screen
  does, how music starts; formats and fallbacks; size budget per track and in total; preload
  vs stream.
- **Accessibility**: a visual alternative for every informative sound; captions for voice;
  reduced-audio or no-audio play is fully possible (see 09).
- **Production**: tool or library per asset kind, prompt template and the audio style block,
  canon tracks and voice samples, folders and naming, generation records, acceptance checks
  (see 10 and `audio-style-block.md`).

## Prose

<!-- Vision, music identity, state map table (state → cue → transition), SFX family notes,
voice cast table (speaker → identity → source → canon sample), mix rules. -->

## Machine block

`tokens.yaml` → `audio` (mood words, music identity fields, state map, mix levels, channels,
formats) and `asset_types` for the audio types; `audio-style-block.md` for the prompt block;
`canon/audio/` for reference tracks and voice samples.
