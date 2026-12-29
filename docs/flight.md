# Flight of the Bumblebee

The classical station plays a new 62-second piano adaptation of Nikolai Rimsky-Korsakov’s *Flight of the Bumblebee*, from *The Tale of Tsar Saltan*, Act III, scene 1.

## Score and editorial choices

The [IMSLP catalog entry for vocal score 29126](https://imslp.org/wiki/Flight_of_the_Bumblebee#IMSLP29126) identifies this public-domain piano-vocal edition as **Bessel, St. Petersburg, circa 1901, plate 4849**. The imprint is undated. The full score listing for this piano-vocal edition also records a 1900 censor’s date and a 1910 copyright claim. The source is the [four-page scan by Lyle Neff](https://s9.imslp.org/files/imglnks/usimg/f/f0/IMSLP29126-PMLP03170-Rimsky_Saltan_vs_Act3_Tableau1_FlightOfBb.pdf). It preserves the printed pagination. The 2009 scan date describes the digitization.

| Printed page | Passage used |
| --- | --- |
| 159 | Rehearsal 156, the opening descent and first statements of the theme up to the entrance at 157 |
| 161 | Rehearsal 159, the higher return of the theme |
| 162 | The written repeat, alternate endings, rehearsal 160 and the closing ascent |

The radio edit skips the intervening vocal passage, brings the high return forward and leaves out the singer. The arrangement simplifies chords, redistributes registers and draws on the clarinet and flute cues in the closing passage. The performance varies the tempo, accents, note lengths and release. All notes were entered from the historical score.

## Reproduce the performance

[The score script](../tools/classical-flight.mjs) turns the two beats of each bar into eight sixteenth-note positions. [The renderer](../tools/classical-piano.mjs) schedules each key, adds room reflections and calls FFmpeg to encode the stereo [radio track](../public/art/radio-flight.mp3) at 44.1 kHz and 128 kb/s. The loudness targets are −16 LUFS integrated and −1.5 dB true peak before encoding.

On macOS, install Node.js, the Xcode command line tools and FFmpeg with the libmp3lame encoder. From the repository root, run this command to regenerate the MP3.

```sh
APPLE_PIANO=1 node tools/classical-flight.mjs
```

The [offline Swift renderer](../tools/classical-piano.swift) uses General MIDI piano program 0 in the local macOS sound bank. The game ships the performance alone. On systems without that instrument, omit `APPLE_PIANO=1` for a different timbre synthesized from vibrating string modes. Set `FFMPEG` to the executable path if it is outside the shell search path. Regenerating either version replaces the same MP3.
