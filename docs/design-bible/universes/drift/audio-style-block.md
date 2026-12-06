# Audio style block

The text between the markers is prepended to every music, ambience or sound-effect
generation prompt (by hand or by a project script; the framework has no audio generator yet).
Everything outside the markers is for humans. Derived from chapter 11; change it only when it
changes. Voice prompts use the *voice identity* line of the cast table in 11 instead.

| Date | Change |
| --- | --- |
| 2026-12-06 | draft hypothesis written with chapter 11; no audio calibration round yet (A14 deferred) |

<!-- AUDIO-STYLE-START -->
Silent Orbit soundtrack. Sustained electronic tones (sine and triangle drones, one detuned analogue-style pad), filtered noise beds, soft sub-bass pulses, and processed struck and bowed metal (pipe, plate and rod resonances), with electrical hum and relay clicks as the only percussion. Never: drum kit, electric guitar, orchestral strings, choir, piano melody, brass, acoustic folk instruments, vocals. Pulseless by default; where a pulse exists it is 50 to 70 bpm, even, no swing. One static minor-modal tonal centre per cue built from open fifths, octaves and minor seconds against the drone; at most one chord change per minute; no melody longer than four notes; no cadence unless stated. Texture layered thin, two to four simple layers. Production electronic, dry and close, with one long quiet metallic reverb on the struck-metal layer only; mono-compatible; controlled low end. Mood: sparse, metallic, steady. Instrumental, no vocals, no lyrics, no spoken words. No quotation of existing compositions or recognisable motifs. Seamless loop unless stated otherwise.
<!-- AUDIO-STYLE-END -->

## Per asset type additions

Appended to the subject prompt according to `11-audio.md`:

- music_track: `<state> cue, <90–150> seconds, loopable, ends on the sustained drone it started on` (exploration adds `two silence gaps of 20 to 30 seconds where only the noise bed remains`; combat adds `continuous 70 bpm pulse with struck-metal hits on the beat`)
- layer (tension, deadline): `single added layer for vertical layering over the exploration cue, same tonal centre, <content: sub-bass pulse at 60 bpm | metallic tick every 10 seconds>, loopable at the same length`
- stinger: `<event> stinger, <4–8> seconds, <victory: drone rises through the harmonic series to an open fifth | defeat: pulse stops mid-beat, one low metallic resonance decays to silence>, no loop`
- ambience: `<location type> ambience bed, <90–120> seconds, no melody, no rhythm, loopable; <content from the ambience table of 11>; nothing outside the suit has high frequencies`
- sfx: `single <action> sound, <alloy ring | polymer tap | grating clack | frost crackle | fabric rustle>, dry, short tail, no music; if it happens outside the suit: low-passed to a conducted thud`
- ui_sound: `short <feedback level> interface sound under 0.4 seconds, sine or triangle tone with a relay-click attack, dry, pitch rising for positive and falling for negative, same family as the other UI sounds`
- voice_line: `calm synthetic androgynous station system voice, precise diction, polite like a flight computer, never menacing, even pace, flat intonation with a slight terminal fall, no breathiness, plain delivery, no music, no effects`
