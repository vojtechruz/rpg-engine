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

Music identity, state map, ambience, SFX families, UI sounds, voice cast and calibration are
each universe's chapter 11. The engine decides the **mix, platform and accessibility** rules
every universe inherits, because the app implements them once.

### Channels and mix

Channels: master, music, ambience, effects, voice. Loudness targets (integrated LUFS):
music -16, ambience -20, effects -14, voice -12. Music ducks -8 dB under narrator voice and
returns over 500 ms. Default volumes: master 0.8, music 0.6, ambience 0.6, effects 0.8,
voice 1.0. Mute and volumes live in settings, outside the save, and survive reloads.

### Platform

Audio starts only after the first user gesture (the narrator already behaves so). Formats:
mp3 for narrator lines (already produced by `tools/narrator-tts`), ogg with m4a fallback for
music and effects. Budget: 3 MB per music track, 40 MB per universe. Cues of the current
scenario are preloaded on scenario start; music streams.

### Accessibility

Every informative cue has a visual twin (07): a narrator line is text in the narrator bar, a
UI sound accompanies a visible state, music states mirror visible screens. The game is fully
playable muted. Captions are the narrator bar; universes add no information by sound alone.

### Narrator

The narrator exists in the engine (`NarratorService`: settings for audio on and off, voice per
language, rate; lines pre-generated per content language). A universe decides the voice
identity in its `narrator` block and its 11; the engine shows the text, the Stop button and
the toggle in the topbar.

### Sounds of a fight (decided 2026-12-20)

The first sound effects the engine plays. A fight is told in three places at once: the line of
the last strike, the motion of the one struck (09) and a sound. None stands alone, so play
without sound loses nothing.

- **Families, not weapons.** An attack belongs to one of seven families: `blade`, `blunt`,
  `unarmed`, `firearm`, `energy`, `creature`, `voice` (a howl or a scream that harms by being
  heard; added 2026-12-20, when the hound's howl played the bite's sound). A weapon (`items.yaml -> weapon.sound`) or an
  enemy's attack (`enemies.yaml -> attacks[].sound`) names its family; left out, a weapon that
  shoots is a `firearm` and any other a `blade`, and the attack without a weapon is `unarmed`.
  A new weapon joins a family and needs no sound of its own; a new family (burst fire) is added
  when the first weapon needs it.
- **A hit and a miss per family.** `<family>-hit` plays when the attack did damage,
  `<family>-miss` when it did none: the miss is its own sound (the swing in the air, the shot
  into the wall), because an attack that did nothing must still be heard to have happened.
  Two takes of each; the same take never plays twice in a row.
- **Sounds outside the families.** `fall` when anybody goes down, `reload` when anybody
  reloads. An enemy that is a machine (`enemies.yaml -> fall: machine`) goes down with
  `fall-machine` instead: a motor dying and a clatter, not a body.
- **One shared set.** The files are the engine's (`apps/game/public/sfx/`), not a universe's: a
  fist sounds the same in every world. A universe replaces a key with its own files in
  `universe.yaml -> sounds` only where its world sounds different (drift's `reload` is an
  energy cell, not cartridges).
- **Mix.** The effects channel: its own volume in Settings (default 0.8, zero is off), files at
  -14 LUFS. Sounds of one action play 300 ms apart in the order things happened; the next
  action drops what had not started.
- **Production.** `python tools/sfx/generate_sfx.py` (ElevenLabs sound effects), from the list
  `tools/sfx/sounds.json`: a prompt, a length and the number of takes per key. Each file has a
  generation record beside it. Short MP3; nobody but a listener can accept a sound, so a new
  one is listened to before it ships.

The first set (27 files, generated 2026-12-20) was listened to and accepted by the author the
same day. The two gaps it left (the hound's howl played the bite's sound; a machine fell like a
body) were closed the same day with the `voice` family and `fall-machine`: five more files,
listened to and accepted too.

### Sounds outside a fight (decided 2026-12-21)

Four quiet sounds for the rest of the game, which was silent until then. Each tells something
the screen shows anyway.

| Key | Plays when | Shared sound | Seen as |
| --- | --- | --- | --- |
| `steps` | the party moves to another place | a few steps on floorboards | the new place |
| `coins` | a deal with a merchant is struck | coins counted onto a counter | the purses, the log line |
| `note` | a clue is resolved (once per action) | a pencil's short line | the clue's record |
| `page` | the casebook is opened | a notebook page turned | the casebook |

- **What stays silent.** Clues only glimpsed or noticed on the way into a room, opening and
  closing a clue, buttons, hover. A sound marks that something changed, not that something was
  pressed.
- **Quieter than a fight.** The files are levelled lower than the -14 LUFS of the fight's
  sounds (`steps` -22, `coins` -20, `note` and `page` -24; `lufs` in `tools/sfx/sounds.json`), so a
  turned page never competes with the narrator or a shot. They share the effects volume.
- **Order.** Sounds of the world come before the fight's sounds of the same action, 300 ms apart
  like them.
- **A universe's own.** The shared set is paper, wood and coin, which fits lovecraft and
  gaslight. Drift replaces `steps` (boots on a deck plate), `note` and `page` (a suit display's
  blip and click) in its `universe.yaml -> sounds`; it has no merchant yet, so `coins` waits
  for one.

Twelve files, generated 2026-12-21; they play in the right places, but the author has not
listened to them yet.

### Universe chapters

- [lovecraft 11](universes/lovecraft/11-audio.md)
- [drift 11](universes/drift/11-audio.md)

### Audio states the engine fires (decided 2026-12-06)

The template's six states were not enough for either universe. The engine recognises these
state keys; a universe maps each to a cue id or `null` (silence) in `audio.states` and may add
layers in `audio.layers`:

| Key | Fired when | Kind |
| --- | --- | --- |
| `menu`, `exploration`, `combat`, `ending` | screen or engine state | base cue, crossfade |
| `tension` | a pending event or dialogue with a check, or an enemy present | layer over the base cue |
| `deadline_low`, `deadline_critical` | the clock crosses `controls.clock.thresholds_min` | layer over the base cue |
| `exploration_night` | universe time of day is night at the location | alternative base cue |
| `safe_place` | the location kind is a safe place or a rest happens | base cue |
| `victory`, `defeat` | scenario ending outcome | stinger |
| `sanity_loss` | the mental resource drops | stinger (universes with a mental resource) |
| `clue_resolved` | a clue resolves | UI sound or short stinger |

Layers: the player holds one base cue and up to two layers, each faded in and out over
`audio.music.crossfade_ms`; a layer is a stem recorded to the same tempo and key as the base
cue. A `music_layer` asset type is proposed to the framework (`defaults/asset-types.yaml`).

Ambience: `audio.ambience` in the universe tokens maps location kinds to beds. A location may
override with an optional `ambience:` field in the scenario YAML; that field is a content model
change, deferred to the schema (listed in the README gaps).

## Machine block

`tokens.yaml -> audio_platform` here (channels, loudness, ducking, formats, budget); the
universe `tokens.yaml -> audio` holds identity, states, UI sounds, voice.
