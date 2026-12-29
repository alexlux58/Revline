# Revline vehicle audio

The engine tracks the installed engine, RPM and throttle. Short field recordings supply texture. The combustion rhythm, resonances, intake, boost, shifts, tire noise, passing traffic and impacts are modeled. The portfolio edition omits 18 recordings that had pending license reviews. The GT-R, Skyline, inline-four and flat-four models use the procedural engine alone. The V12 blends an Audi R8 and a Supra dynamometer excerpt. The flat-six uses V6 and Supra clips. These sounds approximate each vehicle. Other engines mix that synthesis with the credited sounds below. Exact trim, year, microphone location and exhaust system vary.

## Revline Radio

Open **Revline Radio** and select a station or **Mix**. Set a low music level first so the shift and tire cues remain easy to hear. During a race, **M** toggles music and **]** selects the next track. Changing the station leaves the installed engine and personal recordings untouched.

The [radio module](../src/radio.js) stores the station, track, level and playback preference in the current browser. It pauses playback when the tab is hidden. After reloading, click inside the game to allow audio to resume. The [track list and credits](race12.md) are separate from the engine recording credits below.

## Recordings and attribution

The 11 local loops in `public/art` each use a short excerpt of a recording below, converted to mono, resampled to 24 kHz, adjusted for level and pitch drift and crossfaded at the loop seam. The game further changes pitch, filtering and level during playback. Keep the attribution, changes and license links with any redistribution.

### Freesound public previews

- `engine-v6.wav` uses [Sports Car Idling - Exhaust](https://freesound.org/people/EvanBoyerman/sounds/754777/) by [EvanBoyerman](https://freesound.org/people/EvanBoyerman/) under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). This 3.2 L V6 exhaust recording supplies the six-cylinder idle. Keep this attribution, the changes above and the license link with redistributions.
- `engine-v8.wav` uses [Starting and revving a 74 Corvette.mp3](https://freesound.org/people/DigPro120/sounds/432638/) by DigPro120, credited to Mark J and Chad C., under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- `engine-amg.wav` uses [S63 AMG V8 Engine Revs](https://freesound.org/people/marcelweiss/sounds/505321/) by marcelweiss under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- `engine-ram.wav` uses [V8 Dodge RAM 1500 Engine Starting & Idling](https://freesound.org/people/sketchy.dog/sounds/760152/) by sketchy.dog under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). This supplies low-RPM texture for Ram and Dodge V8s. The recorder does not identify a specific engine code.
- `engine-mustang.wav` uses [Muscle Car Revving](https://freesound.org/people/FlaxGod/sounds/653226/) by FlaxGod under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Recorded on a 1969 Mustang 302.
- `engine-ford.wav` uses [Acceleration sounds of Ford V8 5 Liter engine](https://freesound.org/people/noiseloop/sounds/455926/) by noiseloop under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). The cabin recording supplies high-RPM texture on V8s.
- `engine-m6.wav` uses [Car, BMW M6, Start, Idle, Accelerate](https://freesound.org/people/Kinoton/sounds/478597/) by Kinoton under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The model year and exact engine are unspecified.
- `engine-r8-mid.wav` uses [Audi R8 Idling Reving Backfire.wav](https://freesound.org/people/Jonas_Jocys/sounds/457733/) by Jonas_Jocys under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The recording's engine variant is unspecified. It supplies texture at speed behind the modeled 10-cylinder pulse sequence on the Viper.
- `engine-dyno.wav`, `engine-boost.wav` and `engine-pull.wav` use [Import car revs on Chassis Dyno with Turbo.wav](https://freesound.org/people/editboy23/sounds/496171/) by editboy23 under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Three sections of a Toyota Supra run supply the rising load layers. The uploader reports distortion near maximum revs.

The recorded bands are shared between engine families. Their RPM anchors are estimates derived from prominent frequencies in each excerpt. Other cars use simplified voices with distance attenuation, stereo positioning and Doppler shift.

## Your own loop

For a closer match, use a clean steady-speed recording you own or have permission to use. Prefer a few seconds of steady RPM with a smooth loop point and no speech, music or gear changes. Set the source RPM to the speed held during the recording. A recording near 3,000 RPM is a useful starting point. One loop has a limited realistic pitch range. For exact matching across the rev range, a full set of recordings under load and on overrun would be needed.

During a race the mixer adjusts the clip's playback gain and blends the last 35 milliseconds into the beginning. The original file is unchanged. The clip replaces the built-in recordings, with the modeled engine rhythm still faintly audible underneath.

## Verification

Run `node --test tests/audio.test.mjs` to check the catalog profiles, local WAV files and muted mode. Run `node tests/audio-browser.mjs` to render the profiles and a custom loop in headless Chrome. This checks decoding, signal level, clipping and muting without playing sound through the speakers. It cannot establish how closely a profile matches the real vehicle.

## Render a launch

Run `node tools/engine-preview.mjs gtr hellcat supra` after installing dependencies and Chrome to render seven-second previews with the current mixer. The engine idles for one second, accelerates under full throttle and lifts off. The clips inherit the source licenses above.

The cockpit attenuates high frequencies. Street driving adds two short, quiet reflections from the surrounding buildings. Passing traffic uses separate simplified engine sounds based on engine layout. The sound of the road changes on wet pavement. To regenerate the previews, run `node tools/engine-preview.mjs gtr hellcat supra`.

