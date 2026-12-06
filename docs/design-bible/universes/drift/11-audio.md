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

Universe layer: mix targets, platform rules and audio accessibility are the engine's
([engine 11](../../11-audio.md), A10–A12); this chapter decides what *Silent Orbit* sounds
like. Everything here is **decided on paper** (2026-12-06); no cue has been produced, because
the framework has no audio generator and the music and SFX tool is not chosen. The audio
calibration round (A14) is deferred, see the end of the chapter.

### Audio vision

Sound is **information first, presence second, mood third**. The player is inside a helmet:
what they hear is their own suit, what the suit's microphones pick up through contact, and the
station system's voice. Music exists, but it is thin and withheld; the soundtrack of the game
is the ventilation that does *not* run.

Mood words: **sparse** · **metallic** · **steady**

- *sparse*: few sounds at a time, long gaps, silence is normal. If three things sound at once,
  one of them is wrong.
- *metallic*: the material palette is alloy, pipe, cable and frost; even the music is made
  of struck and bowed metal and electrical tones. No wood, no skin, no strings.
- *steady*: nothing swells. Tempos are slow and even, the narrator never hurries, alarms are
  periodic tones, not sirens. Urgency is carried by the clock, not by the mix.

Silence policy: **vacuum is silent.** Anything outside a pressurised volume or outside the
suit is heard only as conduction through the suit (a low muffled thud, no high frequencies)
or not at all. Exploration has ambience and a very low music layer with built-in gaps; the
menu and endings are the only places where music is in front.

### Legal

- No existing composition, motif, cover or quotation; no prompt names a composer, band, film or
  game. The music identity below is described in its own terms.
- The narrator is a synthetic voice with no real-person likeness; a Voice Library voice is
  used only under a plan whose licence allows shipping (the TTS research note of 2026-12-04
  records: ElevenLabs paid plan = commercial licence; the free plan is non-commercial with
  attribution). Voice id and plan are recorded in `tokens.yaml → audio.voice` and in the
  engine's production chapter when chosen.
- The music and SFX generator or library is recorded with its licence in
  `tokens.yaml → production.audio_tool` when chosen (A14); until then nothing is shipped.
- No voice line imitates a real person. NPCs have no voice.

### Music identity

- **Instrumentation**: sustained electronic tones (sine and triangle drones, one detuned
  analogue-style pad), filtered noise beds, soft sub-bass pulses, processed struck and bowed
  metal (pipe, plate, rod resonances), electrical hum and relay clicks used as percussion.
  **Never**: drum kit, electric guitar, orchestral strings, choir, piano melody, brass, any
  acoustic folk instrument, any vocal.
- **Tempo**: pulseless by default; where a pulse exists, 50–70 bpm, even, no swing, no
  accelerando. Combat is the only state with a continuous pulse.
- **Tonality**: one static tonal centre per cue, minor-modal (Aeolian or Dorian), built from
  open fifths, octaves and minor seconds against the drone; at most one chord change per
  minute; no melody longer than four notes; no cadences except in the victory stinger.
- **Texture**: layered thin: two to four layers, each simple, so layers can be added or removed
  per state (vertical layering) without a seam.
- **Production**: electronic, dry and close for the tones, with one long, quiet, metallic
  reverb ("the hall") on the struck-metal layer only; mono-compatible; no stereo widening
  tricks; low end controlled below 40 Hz.
- **Family resemblance test for tracks**: *a steady low drone, one slow filtered motion,
  a metallic resonance somewhere, no beat unless it is combat, no melody you could hum.* Two
  Silent Orbit cues next to one from another game are recognised by this sentence; it is the
  acceptance check for A14.

### Music state map

| State | Cue | Enters | Leaves | Notes |
| --- | --- | --- | --- | --- |
| menu | `music-menu` | fade in 2 s after first gesture | crossfade 3 s | drone + slow filter, 120 s loop, the only cue with the pad in front |
| exploration | `music-exploration` | crossfade 3 s | layer change | drone and noise bed only, 150 s loop with two built-in silence gaps of 20–30 s; sits under ambience at `default_volume.music` 0.5 |
| tension | `music-exploration` + `layer-tension` | layer added, 4 s | layer removed, 4 s | a sub-bass pulse at 60 bpm, one per second, like a suit clock; entered when the deadline falls under 60 min (the `air-warning` timed event at minute 120) or when a `blocksProgress` clue fails |
| deadline low | `music-exploration` + `layer-tension` + `layer-deadline` | layer added at 30 min left | until the ending | a second metallic tick every 10 s; at 10 min left the pulse rises one minor second; the clock turns `health.critical` colour at the same thresholds (visual twin) |
| combat | `music-combat` | crossfade 2 s | hard cut to stinger | 70 bpm pulse, struck-metal hits on the beat, 90 s loop; the drone keeps the exploration tonal centre so the cut back is not a key change |
| victory | `stinger-victory` | hard cut | 4 s, then exploration resumes | the only cadence: the drone rises through the harmonic series to an open fifth; the scenario ending *signal sent* uses a longer 8 s version followed by the ventilation ambience starting |
| defeat | `stinger-defeat` | hard cut | silence | the pulse stops mid-beat, a single low metallic resonance decays for 5 s, then nothing; the *out of air* ending adds the suit's air-warning tone slowing and stopping |
| safe place, boss, cutscene | n/a | | | the universe has none; act intros use the narrator over exploration |

Transitions are vertical layering within exploration and crossfades between unrelated cues
(`audio.music.transition: layered`, `crossfade_ms: 3000`). Stingers always cut in.

### Loops and repetition

Loop lengths 90–150 s. Every loop resolves to its own start on a sustained drone, so the seam
is a continuation, not a return. A loop may run six minutes (`loop_max_min: 6`) because the
exploration cue contains silence gaps; after six minutes the player hears an alternate take
(`music-exploration-b`, same layers, different filter motion). Combat loops are short and rarely
run more than three rounds. Variation strategy: layers and silence, not new material.

### Ambience per location type

The station has no running ventilation until the end, so ambience is mostly the suit and the
structure. One bed per location type of 01:

| Location type | Bed | Content |
| --- | --- | --- |
| suit interior (always present, every location) | `ambience-suit` | own breathing, suit fan at a steady pitch, faint radio hiss, occasional servo of a joint; the only bed that never stops |
| pressurised module (airlock, command deck) | `ambience-module` | ticks of cooling metal, frost cracking, a dripping sound where coolant dried, a dead screen's faint electrical whine; no air movement |
| outer ring (docking ring) | `ambience-ring` | long hull creaks, clamp stress groans transmitted through the deck, the docked ship's distant pumps through the port |
| zero-g machinery hall (reactor section) | `ambience-reactor` | deep reactor idle hum (a low fifth), breaker buzz, distant cold-gas thruster hisses of the drones moving along the ceiling |
| map screen | `ambience-suit` only | |
| after power restored | `ambience-module-live` | ventilation running, pumps, relay clicks: the reward is a sound bed |

Ambience sits above music (`default_volume.ambience` 0.7 against `music` 0.5) and ducks 4 dB
under the narrator. Beds are 90–120 s, no melody, no rhythm, slow variation.

### Sound effects

Families and their material palette; realism over stylisation, but every sound is dry and
short, and nothing outside the suit has high frequencies:

- **suit**: helmet seal, breath change on damage, joint servo, air-warning tone (a single
  mid tone, twice, every threshold), suit-breach hiss and its alarm, power cell click, medkit
  injector hiss.
- **movement**: glove on handrail, boot magnets on grating (clack, short alloy ring), push-off
  in zero-g (fabric and a thud), pressure door grind and bolts, locker latch.
- **tools**: wrench on alloy (bright short ring, no cartoon clang), toolkit zips and clips,
  breaker clack and the relay chatter after it, panel key presses (soft, no beep melody),
  hacking as a run of relay clicks.
- **weapons**: pulse pistol: a short capacitor whine then a flat snap, no gunpowder bang, no
  echo; stun baton: a dry crackle and a thump; wrench and brawling: dull impacts on suit
  fabric and plate.
- **machinery and drones**: cold-gas thruster hiss, manipulator servo, welding arm sizzle with
  a small electrical pop, hull impact of a ram (conducted thud), drone disabled: servo winding
  down and a last relay click.
- **damage and conditions**: damage to the party is heard as the suit (breath catch, alarm
  tone), never as a flesh sound; a scar has no sound; overclock is a rising capacitor tone.

Materials: alloy = short bright ring with fast decay; polymer = dull tap; grating = clack with
a brief metallic shimmer; frost = brittle crackle; fabric = soft rustle; glass never breaks.
Vacuum rule: everything on the other side of a hull or a visor is low-passed to a thud or
silent. Three variants per repeated action (`sfx_variants_per_action: 3`), rotated.

### UI sounds

The audio twin of the engine's feedback hierarchy ([engine 07](../../07-ux-behavior.md)) and of
the semantic colours of [02](02-color.md). One family: short sine or triangle tones with a
relay-click attack, under 0.4 s, dry. Pitch rises for positive, falls for negative.

| Meaning | Sound | Direction | Visual twin |
| --- | --- | --- | --- |
| info | silent | | log line |
| success / positive | two tones, up a fifth | rising | `semantic.success` tag |
| warning | one mid tone, twice | flat | `semantic.warning` tag, triangle icon |
| error / negative | two tones, down a minor second | falling | `semantic.error` tag, cross icon |
| destructive confirm | one low tone | flat, low | confirm dialog |
| check critical | success plus a short high harmonic | rising | `check.critical` tag |
| check partial | success with the second tone a tone lower | rising, less | `check.partial` tag |
| check failure | = error | falling | `check.failure` tag |
| check fumble | error plus a low thud | falling, low | `check.fumble` tag |
| button press | soft relay click | | pressed state |
| panel open / close | short slide, and the same reversed | | panel motion |
| hover | never | | |
| clock thresholds (60, 30, 10, 5 min) | the suit's air-warning tone (SFX family, not UI) | | clock colour change and the narrator line |

No meaning is carried by sound alone; every row has its visual twin in the UI.

### Voice

| Speaker | Role | Identity | Source | Canon sample |
| --- | --- | --- | --- | --- |
| station system (`narrator` in `universe.yaml`) | narrates act intros, location narration, clue outcomes, timed events, endings | calm, synthetic, androgynous; precise diction; polite like a flight computer, never menacing; status reports in numbers and units, no metaphors; even pace, flat intonation with a slight terminal fall, no breathiness, no smile, no vocoder effect | TTS, ElevenLabs `eleven_v3` (`stability 0.8`, `similarity_boost 0.7`, `style 0.1`, `speed 1.0`, per `universe.yaml → narrator.tts`); voice id **to be chosen by the author** | `canon/audio/voice-station-system.ogg`, deferred until the voice id is chosen |
| crew (player characters) | none | | text only | |
| scavenger, other NPCs | none | | text only | |

What to look for when choosing the voice id (Voice Library, multilingual, since the default
language is Czech and English is the second): a voice in the ambiguous low-alto to light-tenor
range so it reads as neither clearly male nor female; neutral, placeless accent in both
languages; clean sibilants and plosives (the lines are full of numbers and units); naturally
flat delivery at `style 0.1` without sounding bored; no built-in breathiness, warmth or
character "smile"; a sample that survives `stability 0.8` without becoming monotone. Avoid
voices marketed as "robotic", "whisper", "narrator" or "announcer". Test with the act intro
and the *out of air* ending in both languages before pinning the id; default voices expire
2026-12-31 per the research note, so pin a Voice Library id.

Delivery rules: the voice ships clean (no music, no effects baked in, minimal room tone). The
intercom colour (gentle band-pass 200 Hz to 7 kHz, a touch of early reflection) is applied at
playback by the mix so the canon sample stays reusable. Numbers are read as numbers with
units; the line text is the caption (`captions: true`, engine). The existing narration files
under `content/campaigns/cold-start/scenarios/dead-signal/audio/` were generated with Piper
(`cs_CZ-jirka-medium`, a male voice) on 2026-12-05 as a keyless placeholder; they are not canon
and are regenerated when the voice id is chosen.

### Mix, platform, accessibility

Targets, ducking, channel list, start-after-gesture, formats and budget are the engine's
(A10–A12). This universe sets the defaults the engine allows a skin to set
(`tokens.yaml → audio.mix.default_volume`): music 0.5, ambience 0.7, effects 0.8, voice 1.0;
music ducks 10 dB and ambience 4 dB under the narrator. Reduced-audio play loses nothing: every
informative cue above has a visual twin, and the clock is the real deadline.

### Production and the deferred calibration round (A14)

- Audio asset types used (A13): `music_track`, `stinger`, `ambience`, `sfx`, `ui_sound`,
  `voice_line`; defaults from the framework, listed in `tokens.yaml → asset_types`. Folders per
  the engine's production chapter; voice lines already live next to the scenario as
  `audio/<lang>/<line-id>.mp3` with a `manifest.json` written by `tools/narrator-tts`.
- Generator: none chosen for music, ambience and SFX; voice is ElevenLabs once the id is
  pinned. The TTS research note (side-session notes, 2026-12-04) lists the voice candidates.
- Prompt block: `audio-style-block.md` (dated hypothesis).
- **A14 deferred.** Trigger: an audio generator for music and SFX is chosen *and* the author
  pins the narrator voice id. Then run the audio round of `framework/process/calibration.md`
  with this test set: `music-exploration` and `music-combat` (same game?), `stinger-victory`,
  `ambience-suit`, three variants of the wrench-on-alloy hit, the UI set (success, warning,
  error), and the narrator's act intro with two candidate voices in Czech and English. Winners
  go to `canon/audio/` with records; this chapter is then rewritten from the winners and
  `audio-style-block.md` is re-dated.

## Machine block

`tokens.yaml` → `audio` (mood words, music identity fields, state map, mix levels, channels,
formats) and `asset_types` for the audio types; `audio-style-block.md` for the prompt block;
`canon/audio/` for reference tracks and voice samples.
