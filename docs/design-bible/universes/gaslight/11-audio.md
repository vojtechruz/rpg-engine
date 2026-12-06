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

Decided on paper on 2026-12-07 (A01–A09, A13). The framework has no audio generator and no
audio tool has been chosen for music and effects, so the **audio calibration round (A14) is
deferred**; every value below is a hypothesis to be tested on a listening sheet, exactly as
the style block was tested on a contact sheet. Mix, platform and audio accessibility (A10–A12)
are the engine's (`../../11-audio.md`); this chapter only gives the universe's values for the
`audio.mix` and `audio.platform` tokens the engine reads.

### Audio vision

Sound under the gaslight is **presence first, time second, reward almost never**. It tells
the player where they are (a reading room with one clock sounds different from a river stair
under an embankment) and that the city is awake around them (hooves on wet stone, a far fog
horn on the river, a church clock) and it carries the narrator. It does not announce success:
a found clue is a sentence in the ledger, not a chord. Mood words for the soundscape:

**hushed** · **ticking** · **deep**

- *hushed*: everything is heard through fog, a closed door or a wall; the near instrument is
  dry and close, the rest of the world is one room away. No bright transients, narrow stereo.
- *ticking*: time is always audible: a clock, hooves, a dripping stair, a slow repeating
  bass. The music is built on a repeating ground rather than a melody.
- *deep*: the city has a floor below the floor; every cue has one element that is lower or
  farther than it should be: an organ pedal from a church that is not there, a barrel organ
  three streets away, water moving under stone. The audio twin of *old*.

Silence by design: daytime exploration (the department, a street, a drawing room by day) has
**no music**, only ambience and the narrator; music enters at night, with tension, in combat,
on the menu and at the endings. A combat ends into ambience, not into a victory theme. The
composure-loss moment is a two-second pressure cue and then silence.

### Legal

No existing composition, motif, cover or quotation; no prompt names a composer, band, game or
film as a style; no imitation of a real actor's or narrator's voice. The generator or library
for music and effects is chosen at the audio round; its licence must allow shipping in a free
web game and any attribution is recorded here and in the records. Voice: ElevenLabs on a paid
plan (commercial licence) per `docs/tts-research.md`; Piper (MIT voices, CC0 dataset) is the
keyless fallback already shipped.

### Music identity

- **Plays**: solo cello and viola in long bowed tones; a harmonium or reed organ; a parlour
  upright piano, dry and close, playing few notes; bass clarinet; a musical box heard through
  a wall; a tubular bell or a distant church clock; a barrel organ far down the street as
  texture only.
- **Never plays**: drum kit or any steady percussion, electric guitar, synthesiser leads or
  pads, brass fanfares, choir or any sung voice, orchestral tutti, sound effects baked into
  the music. Lodge chanting is an ambience and SFX element, never part of a music cue.
- **Tempo**: 54–76 bpm, carried by the repeating ground, not by a beat; combat keeps the
  range and gains urgency from a shorter ground and the clock, not from speed.
- **Tonality**: minor, the chromatic parlour harmony of the period (suspensions, a falling
  bass, a Neapolitan colour), over a slow repeating bass of four to eight notes; one element
  in every cue is heard from too far away.
- **Texture**: chamber, two to four voices; no layering beyond that.
- **Production**: acoustic; the near instrument close-miked and dry, the far ones behind a
  wall (low-passed, a little room); narrow stereo image.
- **Family resemblance test**: *a repeating low ground on cello or harmonium, a few dry piano
  notes above it, a tempo under 76, something heard from the next street or the floor below,
  and a church clock somewhere in it: that is an Under the Gaslight cue.* It goes into the
  audio acceptance check next to the canon cue.

### Music state map

| State | Cue | Enters | Leaves |
| --- | --- | --- | --- |
| menu | `music-menu`: harmonium ground and a musical box through a wall, 100–120 s loop | fade in 1500 ms after the first gesture | crossfade 2500 ms into the scenario ambience |
| exploration (day: department, street, drawing room) | *none*: ambience and narrator only | | |
| exploration (night, undercroft, river stair, lodge after dark) | `music-exploration-night`: cello ground with long silence gaps, a far clock, 120–150 s | crossfade 2500 ms | crossfade 2500 ms |
| tension (deadline within two hours; the scenario's tension flags) | `music-tension`: a shorter ground on bass clarinet and harmonium, no piano, 90–120 s | crossfade 2500 ms over whatever plays | crossfade 2500 ms |
| combat | `music-combat`: a four-note ground on cello at 72 bpm with dry piano strikes, 90 s | cut with a 300 ms fade in on the combat intro | 2500 ms fade to ambience on victory or flee |
| victory | `stinger-victory`: 4 s, the ground stops on a held minor chord, no triumph | after the last blow, over the fading combat cue | |
| defeat | `stinger-defeat`: 5 s, the ground descends into the organ pedal and a clock strikes once | on defeat | then silence until the ending screen |
| composure loss (any change of composure below zero) | `stinger-composure`: 2–3 s, a bowed swell that beats against itself with a sub pressure | ducks ambience −6 dB | silence 1 s, ambience returns |
| clue resolved | `stinger-clue`: 1.5 s, two dry piano notes a fourth apart | on `resolved` | |
| ending (success / partial / failure) | `music-ending`: one cue, the menu ground slowed | with the ending screen | fade on leaving |

No boss state (lodges, bruisers and whatever is under the city use `music-combat`). Safe place
(the rest before a scenario) is silence with the reading-room clock. Transitions are
crossfades except the combat entry; no vertical layering in v1.

### Loops and repetition

Tracks 90–150 s, loop seam on a sustained chord of the ground (the cue ends on the bass note
it starts with). A loop may run five minutes before variation: two alternate takes per music
state, rotated; exploration-night and tension cues contain 10–20 s silence gaps so the
ambience surfaces. Stingers never repeat within ten seconds (a second composure loss in that
window is visual only).

### Ambience

One bed per location type of 01, 60–120 s, no melody, no rhythm, under the music when music
plays (−6 dB):

| Location type | Bed |
| --- | --- |
| street | `ambience-street`: hooves and iron tyres on wet stone, a far fog horn on the river, muffled voices, a newsboy too far away to understand, gas hiss near a lamp |
| reading room | `ambience-reading-room`: one slow clock, paper, the gas bracket's hiss, a chair somewhere, the street as a murmur through glass |
| undercroft / cellar | `ambience-undercroft`: water moving under stone, drips at long intervals, a very low hum, the house settling above; the lodge chant, wordless, when the scenario says so |
| drawing room | `ambience-drawing-room`: a mantel clock, coals settling, silk, a carriage passing outside, the oil lamp's small sounds |
| lodge | `ambience-lodge`: a long hall, a door far off, a single low note that might be a pipe, breathing that is not the player's |
| river stair | `ambience-river-stair`: the river at the steps, a chain, a steamer's whistle in fog, drips from the embankment above |
| mortuary | `ambience-mortuary`: a gas flare, water in a channel, tiles, a cart in the yard |
| Underground platform | `ambience-underground`: steam and the drip of condensation, a distant engine, iron, a bell |
| churchyard | `ambience-churchyard`: wind in bare trees, gravel, a clock striking far off, a rook |
| docks | `ambience-docks`: rigging, water at pilings, a crane's chain, a far shout, a steamer |
| railway | `ambience-railway`: a carriage's rhythm on rail joints, a whistle, the window rattling |
| country house | `ambience-country-house`: a long-case clock, wind at a sash, an owl, silence with a floor under it |

### Sound effects

Families: **UI** (below), **environment** (doors, locks and picks, footsteps on flagstone,
cobbles, oak boards and gravel, a sash window forced, a gas tap), **combat** (a revolver of
the period: a short dry crack with a long roll in fog, never a movie gunshot; a derringer; a
sword-cane drawn and used; a cane's crack; a fist), **items** (the bullseye lantern's shutter,
a plate camera's shutter and the magnesium flash's hiss and pop, a telegram torn open, a
bottle uncorked, the planchette on a table, a key), **creature** (not yet; what is under the
city gets its family at the audio round), **occult** (the chant, a bell with no decay, water
where no water should be). Material palette: wet stone is hard with a long wet roll, brass is
a small dry click, oak is deep and dead, paper is dry and close, wool and fog absorb
everything, gas hisses. Naturalistic, period-correct, dry; no cinematic sweeteners, no bass
drops. Three variants per repeated action, rotated at runtime.

### UI sounds

The audio twin of the engine's feedback hierarchy (07) and semantic colours (02). One family:
small dry sounds from the materials of an 1888 department desk (brass, oak, paper, glass),
never tones from a synthesiser.

| Level or meaning | Sound | Visual twin |
| --- | --- | --- |
| info | silent | log line |
| success | `ui-success`: two dry piano notes rising a fourth, under 0.4 s | `semantic.success` mark in the log |
| warning | `ui-warning`: a single low clarinet-like tone falling a semitone, 0.4 s | `semantic.warning` triangle |
| error | `ui-error`: a dull oak knock, falling, 0.3 s | `semantic.error` cross, dialog |
| destructive confirm | `ui-warning` then a 200 ms pause before the dialog | dialog with the danger button |
| positive change (healing) | `ui-success` plus the bandage or bottle SFX | `+` and `semantic.positive` |
| negative change (damage) | the hit SFX only | `−` and `semantic.negative` |
| composure loss | `stinger-composure` (above) | `mental` bar step and the condition tag |
| check result in the log: critical | `ui-success` with a small brass bell on top | `check.critical` line |
| check result: fumble | `ui-error` with a ledger page tearing | `check.fumble` line |
| click | `ui-click`: a brass tick, 0.05 s | button pressed state |
| open / close panel | `ui-open` / `ui-close`: an oak drawer slide in and out, 0.3 s | panel transition |
| hover, drag, drop | silent (drag and drop is the engine's; none makes a sound in this skin) | |

Rarity: n/a in this universe (02). Every sound above has a visual counterpart; nothing is
conveyed by sound alone (09).

### Voice

- **Narrator**: yes: the department's reader of cases, the voice that reads a file aloud to
  the party before they go out. Identity in our own words: **a human voice, low-mid register,
  dry, precise and faintly amused; clipped sentences with exact pauses at full stops; never
  theatrical, never a whisper, never a trailer voice; pace about 0.95 of normal; no vibrato; a
  small quiet room.** The gender is the author's choice at the audio round (the identity holds
  for either). Source: TTS, ElevenLabs `eleven_v3` (settings in `universe.yaml →
  narrator.tts`), voice id to be chosen by the author from the Voice Library. What to listen
  for when choosing: a natural Czech rendering of `ř`, `ě` and final devoicing on the
  multilingual model; precision without coldness; the faint amusement must be in the timing,
  not in a smile; it must survive "Dům je starší, než tvrdí jeho fasáda. O sklep nemluvě."
  without sounding like a tour guide. Fallbacks already configured in the sister universe and
  reused here: Google Chirp 3 HD, Azure `cs-CZ-AntoninNeural`, Piper `cs_CZ-jirka-medium`.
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
`audio.platform`): music −18 LUFS, ambience −23, SFX −16, voice −14 (ambience one dB louder
than the sister universe, because the city is always audible); music ducks −10 dB under
voice; default volumes master 0.8, music 0.5, ambience 0.7, effects 0.7, voice 1.0; formats
ogg and m4a, start on first interaction, 3 MB per track, 40 MB in total. Every informative
cue has the visual twin listed above; the game is fully playable muted.

### Production and the audio round

Asset types used: `music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`, `voice_line`,
all with the framework defaults; folders per the engine's production chapter. The narrator's
lines follow `tools/narrator-tts` (`audio/<lang>/<key>.mp3` next to the scenario,
`manifest.json` as the record).

**A14 deferred.** Trigger: an audio tool for music and effects is chosen *or* the framework
gains an audio generator. The round then follows `framework/process/calibration.md`, audio
round: `music-exploration-night` and `music-combat`, `stinger-victory`,
`ambience-reading-room` and `ambience-street`, the revolver SFX family (three variants) and
the UI set (success, warning, error), plus two candidate narrator voices on the test sentence
above; winners to `canon/audio/` with records, then this chapter is rewritten from the winners
and `audio-style-block.md` is dated.

## Machine block

`tokens.yaml` → `audio` (mood words, music identity fields, state map, mix levels, channels,
formats) and `asset_types` for the audio types; `audio-style-block.md` for the prompt block;
`canon/audio/` for reference tracks and voice samples.
