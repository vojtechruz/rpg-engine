# Audio style block

The text between the markers is prepended to every music, ambience or sound-effect
generation prompt (by hand or by a project script; the framework has no audio generator yet).
Everything outside the markers is for humans. Derived from chapter 11; change it only when it
changes. Voice prompts use the *voice identity* lines of the cast table in 11 instead.

| Date | Change |
| --- | --- |
| YYYY-MM-DD | first version after audio calibration round N |

<!-- AUDIO-STYLE-START -->
<game name> soundtrack. <Instrumentation sentence: what plays, what never plays.>
<Tempo and tonality sentence.> <Texture and production sentence: ensemble size, acoustic or
electronic, space and reverb.> Mood: <three words>. Instrumental, no vocals, no lyrics, no
spoken words. No quotation of existing compositions or recognisable motifs. Seamless loop
unless stated otherwise.
<!-- AUDIO-STYLE-END -->

## Per asset type additions

Appended to the subject prompt according to `11-audio.md`:

- music_track: `<state> cue, <length> seconds, loopable, <transition behaviour: ends on a sustained chord | ends on the beat>`
- stinger: `<event> stinger, <2–6> seconds, resolves clearly, no loop`
- ambience: `<location type> ambience bed, <length> seconds, no melody, no rhythm, loopable`
- sfx: `single <action> sound, <material palette words>, dry, short tail, no music`
- ui_sound: `short <feedback level> interface sound, <0.5 s, pitch rising for positive and falling for negative, same family as the other UI sounds`
- voice_line: `<speaker identity sentence from the cast table>, <emotion>, <pace>, plain delivery, no music, no effects`
