# Revline 0.12 • Workshop to starting grid

[Vehicle guide](lineup12.md) · [Academy](academy.md) · [Garage](garage.md) · [Engineering lab](engineering/README.md)

## Follow the build requirements

Try the M3 in **Workshop → Engine**. Choose the Competition engine. Select the matching transmission right in **Build requirements**. Each button shows the price change including necessary tools. The workshop recalculates the draft after each click. You can also fit several required support parts in one step. The bill stays unpaid until you review and install it.

![Add the GT-R cooling and driveline upgrades from the bill](previews/revline12-nos.jpg)

## Wet nitrous injection

On the GT-R, select **Workshop → Parts → NOS**. Fit the required upgrades and compare the build before paying. Hold **X** while accelerating in second gear or above. On a wheel, bind **Nitrous** to a free button. Touch controls add **NOS** when equipped. Read the bottle and activation state above the tachometer. The [interactive bench](engineering/README.md) lets you try the controller without spending any credits.

| Kit | Game price | Minimum speed of engine | Supporting parts |
| --- | ---: | ---: | --- |
| 50 hp | $1,099 | 3,200 rpm | Matched additional fuel delivery and cooling |
| 100 hp | $1,499 | 3,600 rpm | As above, plus six or more cylinders and reinforced driveline |

The workshop checks each engine calibration and the gearbox's torque limit. An eligible car still needs enough transmission capacity. A 10 lb charge is included on first purchase. A refill costs $9 per lb, rounded up to the next dollar. A kit change preserves the remaining charge. The comparison and test drives use a separate simulation.

The wet system sends additional fuel with the nitrous oxide. In-game delivery needs at least 95% throttle, the correct gear and an engine speed at least 300 rpm below redline. Braking, clutch release from full engagement, shifting and significant damage cut delivery. Flow ramps up over 0.55 seconds. The controller caps a burst at 12 seconds. Release the button to reset. Cooling reduces bottle pressure during discharge. The pressure recovers at rest and low fill reduces output.

[Holley's NOS FAQ](https://www.holley.com/support/nitrous_oxide_systems/) describes throttle use and typical charges. The [wet system example](https://www.holley.com/products/nitrous/efi_systems/wet_kits/universal_kits/parts/05130NOS) illustrates paired fuel and nitrous delivery. Revline uses simplified values for game balance. It assumes 1,000 horsepower-seconds per pound, or 80 seconds at a constant 125 hp from a full 10 lb bottle. Actual pressure, fuel delivery, engine strength, temperature and knock require separate modeling. Kit prices, compatibility and limits apply only to the game.

![The GT-R in third with 98 hp of assist and 9.77 lb remaining](previews/revline12-drive.jpg)

## Radio

Click the radio icon above the garage, **Radio** on Race day or **Radio** while paused. Choose a channel or a song. Music starts off by default. While driving, **M** toggles playback and **]** skips to the next track. Volume is independent of engine audio. The station, song, on/off setting and level stay in this browser. If you leave music enabled, the next session starts after a click. Hiding the tab pauses playback.

| Station | Rotation |
| --- | --- |
| Synthwave | Midnight Signal • Afterglow |
| Drum & bass | Apex Vector • Slipstream |
| Rock | Heat Cycle • Last Exit |
| Classical | Flight of the Bumblebee • Hungarian Rhapsody No. 2 |
| Mix | All eight selections, alternating genres |

The six new original instrumentals were generated with OpenAI Sound for Revline. The classical channel features newly rendered piano excerpts. The player uses a single audio element and advances at the end of each track. There are no streams or music service logins.

![Classical selected in Revline Radio](previews/revline12-music.jpg)

## Starting a race

The animated grid shows the chosen track and car while the game loads media and builds the scene. Its route comes from the same geometry as the course map. A browser paint opportunity precedes major preparation work. The overlay leaves after the first track frame, with no minimum wait. The browser's reduced-motion setting disables decorative motion.

![Quarter-mile race staging](previews/revline12-grid.jpg)

## Music sources and reproducibility

The Classical station uses two new piano performances. See [Flight of the Bumblebee](flight.md) for the Bessel score and its arrangement. Franz Liszt's *Hungarian Rhapsody No. 2* uses the [Senff first edition](https://imslp.org/wiki/Hungarian_Rhapsody_No.2%2C_S.244/2_%28Liszt%2C_Franz%29) published in Leipzig in 1851, plate 26. The [Ruth Dana scan, IMSLP #67715](https://s9.imslp.org/files/imglnks/usimg/a/a7/IMSLP67715-PMLP136737-s244.02.pdf) shows the passage on printed pages 10 through 12. The radio arrangement condenses the Vivace, changes registers and accompaniment, and adds a short F-sharp major ending. It runs for about 69 seconds.

To rebuild this performance on macOS with Node, Swift and FFmpeg, run `APPLE_PIANO=1 node tools/classical-liszt.mjs`. It uses the system's piano instrument. The repository includes the performance instructions and final mix. Running the script without the flag uses its portable synthesized piano instead.
