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

Decided on paper on 2026-12-06 (A01–A09, A13). The framework has no audio generator and no
audio tool has been chosen for music and effects yet, so the **audio calibration round (A14)
is deferred**; every value below is a hypothesis to be tested on a listening sheet, exactly as
the style block was tested on a contact sheet. Mix, platform and audio accessibility (A10–A12)
are the engine's (`../../11-audio.md`); this chapter only gives the universe's values for the
`audio.mix` and `audio.platform` tokens the engine reads.

### Audio vision

Sound in Kingsport is **presence first, information second, reward almost never**. It tells
the player where they are (a damp cellar sounds different from a reading room) and that time
is passing (a clock, a tide, a fog bell), and it carries the narrator. It does not announce
success: a found clue is a sentence, not a fanfare. Mood words for the soundscape:

**muffled** · **patient** · **off-key**

- *muffled*: everything is heard through fog, wool or a closed door; no bright transients,
  no wide stereo, no reverb tails that shine. Close, damp, small rooms.
- *patient*: slow tempi, long held tones, pauses that are allowed to be empty. Music waits;
  it never pushes the player.
- *off-key*: one element in every cue is slightly wrong: a piano string a quarter-tone flat,
  a bowed tone that beats against itself, a bell that does not decay as it should. The audio
  twin of the visual *wrong*.

Silence by design: daytime exploration in town has **no music**, only ambience and the
narrator; music enters with tension, combat, the menu and the endings. A combat ends into
ambience, not into a victory theme. The sanity-loss moment is a two-second pressure cue and
then silence.

### Legal

No existing composition, motif, cover or quotation; no prompt names a composer, band, game or
film as a style; no imitation of a real actor's or narrator's voice. The reference line in
`content/universes/lovecraft/universe.yaml` (`narrator.voice`) names another game's narrator
as a comparison; this bible describes the voice in its own words below and proposes that the
content line be rewritten (see the universe README, proposals). The generator or library for
music and effects is chosen at the audio round; its licence must allow shipping in a free web
game and any attribution is recorded here and in the records. Voice: ElevenLabs on a paid
plan (commercial licence) per `docs/tts-research.md`; Piper (MIT voices, CC0 dataset) is the
keyless fallback already shipped.

### Music identity

- **Plays**: upright piano with the felt engaged, slightly out of tune; cello and double bass
  in long bowed tones; clarinet in its low register; a harmonium or pump organ; a bowed
  vibraphone or glass harmonica for the *off-key* colour; tape hiss and room tone as texture.
- **Never plays**: drum kit or any steady percussion, electric guitar, synthesiser leads or
  pads, brass fanfares, choir or any sung voice, orchestral tutti, sound effects baked into
  the music. The ritual *chant* is an ambience and SFX element, never part of a music cue.
- **Tempo**: 50–72 bpm, felt rather than counted; combat keeps the same range and gains
  pulse from repeated low piano notes, not from speed.
- **Tonality**: minor modal (Aeolian and Phrygian colours), slow suspended harmony that
  rarely resolves, one detuned or microtonal element per cue.
- **Texture**: chamber, two to four voices; no layering beyond that.
- **Production**: acoustic, close-miked, dry small-room reverb, a little tape hiss and
  wow; mono-leaning stereo image.
- **Family resemblance test**: *a felt piano or low clarinet, one long bowed bass tone, a
  tempo under 72, one thing slightly out of tune, and a dry close room: that is a Kingsport
  cue.* It goes into the audio acceptance check next to the canon cue.

### Music state map

| State | Cue | Enters | Leaves |
| --- | --- | --- | --- |
| menu | `music-menu`: felt piano and bass, 100–120 s loop | fade in 1500 ms after the first gesture | crossfade 2500 ms into the scenario ambience |
| exploration (day, town, house) | *none*: ambience and narrator only | | |
| exploration (night, cellar, archive at night) | `music-exploration-night`: harmonium drone and sparse piano, long silence gaps, 120–150 s | crossfade 2500 ms | crossfade 2500 ms |
| tension (deadline within two hours; flags `ritual-begun`, `order-knows-party`, `fire-is-lit`) | `music-tension`: bowed bass and clarinet, no piano, 90–120 s | crossfade 2500 ms over whatever plays | crossfade 2500 ms |
| combat | `music-combat`: repeated low piano notes at 66 bpm over bowed bass, 90 s | cut with a 300 ms fade in on the combat intro | 2500 ms fade to ambience on victory or flee |
| victory | `stinger-victory`: 4 s, piano resolves to a minor chord, no triumph | after the last blow, over the fading combat cue | |
| defeat | `stinger-defeat`: 5 s, descending bass and a tape slow-down into silence | on defeat | then silence until the ending screen |
| sanity loss (any `changeResource sanity` below zero, the `howl` attack) | `stinger-sanity`: 2–3 s, detuned bowed swell with a sub pressure | ducks ambience −6 dB | silence 1 s, ambience returns |
| clue resolved | `stinger-clue`: 1.5 s, two felt-piano notes a fourth apart | on `resolved` | |
| ending (success / partial / failure) | `music-ending`: one cue, the menu material slowed | with the ending screen | fade on leaving |

No boss state (the ritual, the hound and the ledger keeper use `music-combat`). Safe place
(the rest before a scenario) is silence with a soft room tone. Transitions are crossfades
except the combat entry; no vertical layering in v1.

### Loops and repetition

Tracks 90–150 s, loop seam on a sustained chord (the cue ends on the chord it starts with).
A loop may run five minutes before variation: two alternate takes per music state, rotated;
exploration-night and tension cues contain 10–20 s silence gaps so the ambience surfaces.
Stingers never repeat within ten seconds (a second sanity loss in that window is visual only).

### Ambience

One bed per location type of the campaign, 60–120 s, no melody, no rhythm, under the music
when music plays (−6 dB):

| Location type | Bed | Where |
| --- | --- | --- |
| house interior | `ambience-house`: a slow clock, floorboards settling, wind at closed shutters | hallway, study |
| cellar / below | `ambience-cellar`: water drips with long intervals, a very low hum that is almost not there, the faint wordless chant from act 2 when `ritual-begun` | cellar, order vault |
| town street in fog | `ambience-street`: a far fog horn, gulls, a cart on wet cobbles, muffled footsteps | town map, general store exterior, quad by day |
| library / archive / reading room | `ambience-library`: paper, a radiator ticking, a chair somewhere, the silence only paper makes | library, reading room, archive stacks |
| office / police station | `ambience-office`: a distant typewriter, a steam pipe, a door down the corridor | police station, faculty office, porter's lodge, warehouse office |
| harbour | `ambience-harbor`: water lapping at pilings, rigging knocking, a fog bell, gulls | fish market, breakwater |
| warehouse | `ambience-warehouse`: drips on salt, timber creaking, wind through planks | salt warehouse floor |
| university quad at night | `ambience-quad-night`: wind in bare trees, gravel, a distant clock striking | quad, archive exterior |

### Sound effects

Families: **UI** (below), **environment** (doors, locks and picks, footsteps on slate, gravel,
salt and floorboards, a window forced), **combat** (a revolver of the period: short dry
crack, not a movie gunshot; a knife; a bite; the hound's howl, which is a sanity sound and
gets the stinger), **items** (lantern lit and shuttered, a bandage torn, a bottle uncorked, a
key turning), **creature** (the hound's breath and claws on stone), **wrong** (the chant, the
tide where no tide should be, a salt crust breaking). Material palette: wet wood is dull and
dead, brass is a small dry click, paper is dry and close, slate is hard with a wet slap, wool
absorbs everything. Naturalistic, period-correct, dry; no cinematic sweeteners, no bass drops.
Three variants per repeated action, rotated at runtime.

### UI sounds

The audio twin of the engine's feedback hierarchy (07) and semantic colours (02). One family:
small dry sounds from the materials of a 1920s desk (paper, brass, wood), never tones from a
synthesiser.

| Level or meaning | Sound | Visual twin |
| --- | --- | --- |
| info | silent | log line |
| success | `ui-success`: two soft felt-piano notes rising a fourth, under 0.4 s | `semantic.success` mark in the log |
| warning | `ui-warning`: a single low clarinet-like tone falling a semitone, 0.4 s | `semantic.warning` triangle |
| error | `ui-error`: a dull wooden knock, falling, 0.3 s | `semantic.error` cross, dialog |
| destructive confirm | `ui-warning` then a 200 ms pause before the dialog | dialog with the danger button |
| positive change (healing) | `ui-success` plus the bandage SFX | `+` and `semantic.positive` |
| negative change (damage) | the hit SFX only | `−` and `semantic.negative` |
| sanity loss | `stinger-sanity` (above) | `mental` bar step and the condition tag |
| check result in the log: critical | `ui-success` with a small brass bell on top | `check.critical` line |
| check result: fumble | `ui-error` with a paper tear | `check.fumble` line |
| click | `ui-click`: a paper tick, 0.05 s | button pressed state |
| open / close panel | `ui-open` / `ui-close`: a drawer slide in and out, 0.3 s | panel transition |
| hover, drag, drop | silent (drag and drop is the engine's; none makes a sound in this skin) | |

Rarity: n/a in this universe (02). Every sound above has a visual counterpart; nothing is
conveyed by sound alone (09).

### Voice

- **Narrator**: yes, already decided in `universe.yaml` and produced by `tools/narrator-tts`
  (one file per narration line, Czech and English). Identity in our own words: **a human
  voice, male, low register, dry and unhurried, literary without being theatrical; short
  sentences with a slight weariness, never a growl, never a whisper, never a trailer voice;
  pace about 0.9 of normal; no vibrato; minimal room.** Source: TTS, ElevenLabs `eleven_v3`
  (settings in `universe.yaml → narrator.tts.elevenlabs`), voice id still to be chosen by
  the author from the Voice Library (default voices expire 2026-12-31 per
  `docs/tts-research.md`). What to listen for when choosing: a natural Czech rendering of
  `ř`, `ě` and final devoicing on the multilingual model; low pitch without added gravel;
  even pace at `speed 0.9` with real pauses at full stops; no smile in the voice; it must
  survive "Dům dýchá pomalu. Jako něco, co spí." without sounding like an advertisement.
  Fallbacks already configured: Google Chirp 3 HD, Azure `cs-CZ-AntoninNeural`, Piper
  `cs_CZ-jirka-medium`.
- **NPCs**: none in v1 (text with the speaker label from the dialogue YAML). Barks are
  deferred until a second speaker is needed; when they come, each NPC gets an identity line
  in the cast table and a canon sample.
- **Language**: Czech first, English second; a line plays only in the content language,
  never a fallback language (engine runtime rule).
- **Captions**: always on; the narration text is shown in the log and the narration panel
  with the speaker label.
- **Consistency**: one canon sample per speaker in `canon/audio/voice/` once the voice id is
  chosen; every later line is checked against it (identity words, pitch, pace).

Cast table:

| Speaker | Identity | Source | Canon sample |
| --- | --- | --- | --- |
| narrator | as above | tts, ElevenLabs `eleven_v3`, voice id tbd; Piper `cs_CZ-jirka-medium` shipped fallback | deferred until the voice id is chosen |

### Mix, platform, accessibility

The rules are the engine's. This universe's values (`tokens.yaml → audio.mix`,
`audio.platform`): music −18 LUFS, ambience −24, SFX −16, voice −14 (two to four dB quieter
than the framework defaults, because *muffled*); music ducks −10 dB under voice; default
volumes master 0.8, music 0.5, ambience 0.7, effects 0.7, voice 1.0; formats ogg and m4a,
start on first interaction, 3 MB per track, 40 MB in total. Every informative cue has the
visual twin listed above; the game is fully playable muted.

### Production and the audio round

Asset types used: `music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`, `voice_line`,
all with the framework defaults; folders per the engine's production chapter. The narrator's
lines already follow `tools/narrator-tts` (`audio/<lang>/<key>.mp3` next to the scenario,
`manifest.json` as the record); when the framework's generation-record schema is adopted for
voice, the manifest entries map onto it (`speaker: narrator`, `text`, `params` from
`universe.yaml`).

**A14 deferred.** Trigger: an audio tool for music and effects is chosen (candidates are in
`docs/tts-research.md` for voice; music and SFX need their own analysis) *or* the framework
gains an audio generator. The round then follows `framework/process/calibration.md`, audio
round: `music-exploration-night` and `music-combat` (one game?), `stinger-victory`,
`ambience-house`, the revolver SFX family (three variants) and the UI set (success, warning,
error), plus two candidate narrator voices on the test sentence above; winners to
`canon/audio/` with records, then this chapter is rewritten from the winners and
`audio-style-block.md` is dated.

## Machine block

`tokens.yaml` → `audio` (mood words, music identity fields, state map, mix levels, channels,
formats) and `asset_types` for the audio types; `audio-style-block.md` for the prompt block;
`canon/audio/` for reference tracks and voice samples.
