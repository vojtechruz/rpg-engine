# Audio style block

The text between the markers is prepended to every music, ambience or sound-effect
generation prompt (by hand or by a project script; the framework has no audio generator yet).
Everything outside the markers is for humans. Derived from chapter 11; change it only when it
changes. Voice prompts use the *voice identity* lines of the cast table in 11 instead.

| Date | Change |
| --- | --- |
| 2026-12-07 | draft hypothesis written with chapter 11; not yet tested (A14 deferred until an audio tool is chosen) |

<!-- AUDIO-STYLE-START -->
Under the Gaslight soundtrack. Solo cello and viola in long bowed tones, a harmonium or reed organ, a parlour upright piano played dry and close with few notes, bass clarinet, a musical box heard through a wall, a tubular bell or distant church clock, a barrel organ far down the street as texture only; never a drum kit or steady percussion, never electric guitar, synthesiser leads or pads, brass fanfares, choir or any sung voice, never sound effects inside the music. Tempo 54 to 76 bpm carried by a slow repeating bass ground of four to eight notes; minor chromatic parlour harmony with suspensions and a falling bass, rarely resolving; one element in every cue heard from too far away, the next street or the floor below. Chamber texture of two to four voices, acoustic, the near instrument close-miked and dry, the far ones behind a wall, narrow stereo. Mood: hushed, ticking, deep. Instrumental, no vocals, no lyrics, no spoken words. No quotation of existing compositions or recognisable motifs. Seamless loop unless stated otherwise.
<!-- AUDIO-STYLE-END -->

## Per asset type additions

Appended to the subject prompt according to `11-audio.md`:

- music_track: `<state> cue, <length> seconds, loopable, ends on the bass note of the ground it starts with` (exploration-night and tension cues add `with silence gaps of 10 to 20 seconds`)
- stinger: `<event> stinger, <2–6> seconds, the ground stops on a held minor chord, no triumph, no loop`
- ambience: `<location type> ambience bed, <length> seconds, no melody, no rhythm, slow variation, loopable, heard through fog, a wall or a closed door, with one clock or one far sound in it`
- sfx: `single <action> sound, <material palette words: wet stone hard with a long roll, brass small dry click, oak deep and dead, paper dry and close, wool and fog absorbing, gas hissing>, period 1888, dry, short tail, no music, no cinematic sweetening`
- ui_sound: `short <feedback level> interface sound made from desk materials (brass, oak, paper, glass) or two dry piano notes, <0.5 s, pitch rising for positive and falling for negative, same family as the other UI sounds`
- voice_line: `<speaker identity sentence from the cast table in 11>, <emotion>, pace 0.95, plain delivery, no music, no effects`
