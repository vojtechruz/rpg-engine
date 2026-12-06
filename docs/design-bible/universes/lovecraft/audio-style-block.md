# Audio style block

The text between the markers is prepended to every music, ambience or sound-effect
generation prompt (by hand or by a project script; the framework has no audio generator yet).
Everything outside the markers is for humans. Derived from chapter 11; change it only when it
changes. Voice prompts use the *voice identity* lines of the cast table in 11 instead.

| Date | Change |
| --- | --- |
| 2026-12-06 | draft hypothesis written with chapter 11; not yet tested (A14 deferred until an audio tool is chosen) |

<!-- AUDIO-STYLE-START -->
Shadows over Kingsport soundtrack. Felt upright piano slightly out of tune, bowed cello and double bass in long tones, low-register clarinet, harmonium, a bowed vibraphone or glass harmonica for colour, tape hiss and room tone as texture; never a drum kit or steady percussion, never electric guitar, synthesiser leads or pads, brass fanfares, choir or any sung voice, never sound effects inside the music. Tempo 50 to 72 bpm, felt rather than counted; minor modal harmony, slow and suspended, rarely resolving, with one element slightly detuned in every cue. Chamber texture of two to four voices, acoustic, close-miked, dry small-room reverb, a little tape hiss and wow, narrow stereo. Mood: muffled, patient, off-key. Instrumental, no vocals, no lyrics, no spoken words. No quotation of existing compositions or recognisable motifs. Seamless loop unless stated otherwise.
<!-- AUDIO-STYLE-END -->

## Per asset type additions

Appended to the subject prompt according to `11-audio.md`:

- music_track: `<state> cue, <length> seconds, loopable, ends on the sustained chord it starts with` (exploration-night and tension cues add `with silence gaps of 10 to 20 seconds`)
- stinger: `<event> stinger, <2–6> seconds, resolves clearly to a minor chord, no triumph, no loop`
- ambience: `<location type> ambience bed, <length> seconds, no melody, no rhythm, slow variation, loopable, heard through fog or a closed door`
- sfx: `single <action> sound, <material palette words: wet wood dull, brass small dry click, paper dry and close, slate hard with a wet slap, wool absorbing>, period 1920s, dry, short tail, no music, no cinematic sweetening`
- ui_sound: `short <feedback level> interface sound made from desk materials (paper, brass, wood) or two felt-piano notes, <0.5 s, pitch rising for positive and falling for negative, same family as the other UI sounds`
- voice_line: `<speaker identity sentence from the cast table in 11>, <emotion>, pace 0.9, plain delivery, no music, no effects`
